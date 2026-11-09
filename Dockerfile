# Pin base images to SHA digests for reproducible, supply-chain-safe builds.
# CI (validate-quality.yml, "Dockerfile base image digest check") fails when a
# FROM line uses a floating tag without @sha256.
FROM node:26-bookworm@sha256:fa52d1669505e29b58c042875b1d65c229e0787a3610fd52869b22b68e480853 AS builder

WORKDIR /app

COPY package.json package-lock.json .npmrc ./
# @bcbp-solutions-fzc-llc/webpack-preset comes from GitHub Packages. The token is a BuildKit secret
# (docker build --secret id=npm_token,env=NODE_AUTH_TOKEN), so it never lands in a layer.
RUN --mount=type=secret,id=npm_token,required=true \
    NODE_AUTH_TOKEN="$(cat /run/secrets/npm_token)" npm ci --no-audit --no-fund

COPY . .

ARG BUILD_VERSION=dev
ARG SOURCE_DATE_EPOCH=0
# Logout target for the standalone page (config/app1Url.ts). Empty means http://localhost:5001.
ARG PUBLIC_APP1_URL=
# The standalone page's identity environment (src/standalone.ts), as web-shell's image.
ARG PLATFORM_ENVIRONMENT=prod

ENV SOURCE_DATE_EPOCH=${SOURCE_DATE_EPOCH} \
    PUBLIC_APP1_URL=${PUBLIC_APP1_URL} \
    PLATFORM_ENVIRONMENT=${PLATFORM_ENVIRONMENT}

# Source maps are not served: they are deleted here (no upload yet).
RUN npm run build && find dist -name '*.map' -delete

FROM nginxinc/nginx-unprivileged:1.31-alpine@sha256:b5047b9b76845eac124358373c6852377c52e4b05834a47647e955dd91cb8f1e

ARG BUILD_VERSION=dev
ENV BUILD_VERSION=${BUILD_VERSION}

LABEL org.opencontainers.image.title="mfe-tender" \
      org.opencontainers.image.source="https://github.com/BCBP-SOLUTIONS-FZC-LLC/mfe-tender" \
      org.opencontainers.image.vendor="BCBP Solutions FZC LLC" \
      org.opencontainers.image.revision="${BUILD_VERSION}"

COPY nginx/default.conf /etc/nginx/conf.d/default.conf
COPY nginx/security-headers.conf nginx/document-headers.conf /etc/nginx/
# 101 is the nginx user in nginxinc/nginx-unprivileged. A name fails Hadolint DL3066.
COPY --from=builder --chown=101:101 /app/dist /usr/share/nginx/html

EXPOSE 8080

USER 101
