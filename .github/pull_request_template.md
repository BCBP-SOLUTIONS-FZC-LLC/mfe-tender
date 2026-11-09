## Description
Provide a clear description of the changes.

---

## Type of Change
- [ ] Bug fix
- [ ] New feature
- [ ] Refactor
- [ ] Documentation
- [ ] Test
- [ ] Breaking change
- [ ] Dependency update

---

## Testing
- [ ] `npm run test:ci` passes (unit and e2e, coverage ≥ 95%)
- [ ] `npm run build` passes (typecheck and production bundle)
- [ ] Manual testing performed (tender list, intake, tender workspace, theme, logout), standalone and inside web-shell

---

## Checklist

### Code Quality
- [ ] No debug logs or commented-out code
- [ ] No secrets, tokens, or `.env` values committed
- [ ] `CHANGELOG.md` updated under `Unreleased` (a dated subsection) when this PR changes `src/`, `package.json`, `package-lock.json`, `Dockerfile`, `nginx/`, `rsbuild.config.ts`, `config/`, `public/config/`, or `index.html`

### Remote contract
- [ ] Container `tenders`, expose `./App`, and the preset version still load in the shell (`rsbuild.config.ts`; preset not newer than web-shell's SDK)
- [ ] New `PUBLIC_*` variables documented and given a Dockerfile `ARG` default when the image build needs them

### Security
- [ ] Browser storage goes through the SDK's `storage('tenders')` only (no raw `localStorage` / `sessionStorage`)
- [ ] New metrics are Tier 3 in `src/infrastructure/telemetry/metrics.ts` and listed in `docs/observability.md`
- [ ] `PUBLIC_APP1_URL` is not taken from the page URL

---

## Related Issue
Closes #<issue-id>

---

## Deployment Notes
Mention anything operators need when upgrading (new `PUBLIC_*` build args, remote URL changes, nginx path changes).
