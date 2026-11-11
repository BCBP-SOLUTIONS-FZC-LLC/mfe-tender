## Description
Provide a clear description of the changes and why.

---

## Type of Change
- [ ] Bug fix
- [ ] New feature
- [ ] Refactor
- [ ] Documentation
- [ ] Test
- [ ] Breaking change (runtime contract, see VERSIONING.md)
- [ ] Dependency update (platform packages: same version as web-shell)

---

## Testing
- [ ] `npm run lint`, `npm run arch-lint` and `npm run typecheck` pass
- [ ] `npm run test:ci` passes (unit, integration, e2e; coverage ≥ 95%, every `src/domain/` file > 95%)
- [ ] `npm run build` passes (both environments) and `npm run budget` stays within the bundle budget
- [ ] `npm run test-browser` passes when the UI, theme, layout, routing or nginx changed (Chromium, Firefox, WebKit; no axe violations)
- [ ] `npm run metrics-check` (and `rules-check` / `dashboards-check`) pass when a metric or `monitoring/` changed
- [ ] Manual check (tender list, intake, a tender workspace, theme, logout; inside web-shell when the contract changed)

---

## Checklist

### Code quality
- [ ] Business rules are `plan*` functions in `src/domain/rules`, tested both ways in `test/unit/domain`; pages get adapters from `TenderServicesProvider`, not mocked modules
- [ ] Every new UI string is a catalogue key with its screen prefix; stored codes shown through a key; unused keys removed
- [ ] No debug logs, `console` calls or commented-out code
- [ ] `CHANGELOG.md` `[Unreleased]` has a dated entry when this PR changes `src/`, `package.json`, `package-lock.json`, the Dockerfile, `nginx/`, `rsbuild.config.ts`, `config/`, `public/config/` or `index.html`
- [ ] Docs updated per CONTRIBUTING.md's documentation checklist (README, ARCHITECTURE, `.claude/`, diagrams)

### Remote contract
- [ ] Container `tenders` and `./App` (optional props) unchanged, or the break is in VERSIONING.md and the CHANGELOG
- [ ] Platform packages equal to web-shell's; the SDK is not bundled into the remote
- [ ] Access by permission, never by role name; approver actions behind `useStepUp()`
- [ ] New metric label values in `src/domain/events/tender-events.ts` and `docs/observability.md`

### Security
- [ ] No secrets, tokens or `.env` values committed
- [ ] Browser storage only through the SDK's `storage('tenders')`
- [ ] No environment-specific value compiled in: it comes from `/config/runtime.json` (`environment`, `auth.signInUrl`), never a build arg or the page URL

---

## Related Issue
Closes #<issue-id>

---

## Deployment Notes
Anything operators or web-shell need when upgrading: manifest key or shell version, platform packages, permissions, `runtime.json` keys, nginx paths.
