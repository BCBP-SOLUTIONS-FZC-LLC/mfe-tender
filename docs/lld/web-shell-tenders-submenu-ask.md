# Ask for web-shell: "All tenders" and "Intake inbox" as submenus under Tenders

From: mfe-tender. To: web-shell. Date: 2026-12-02. Status: **done in web-shell `v0.6.0` (checked 2026-12-15)**. mfe-tender has already removed its own "All tenders / Intake inbox" switch, so until web-shell ships this the intake inbox is reachable only by URL (`/t/<slug>/tenders/intake`).

## What we want

The shell's sidebar shows **Tenders** with two sub-items, drawn exactly as it draws **Admin** and its five sections today:

| Sub-item | Path | Label key (new) | Shown when |
|---|---|---|---|
| All tenders | `/tenders` | `app.frame.tenders.all` | `read:tender` |
| Intake inbox | `/tenders/intake` | `app.frame.tenders.intake` | `read:tender` |

mfe-tender no longer draws any frame (LLD §15 item 17, 2026-12-02), including the in-page "All tenders / Intake inbox" switch it briefly had.

## Why this is a web-shell change

The sidebar belongs to the shell, and a remote cannot add items to it (web-shell §15 #24, the manifest-driven nav registry, is still open). The pieces are already there:

- `FrameLink` (`src/presentation/widgets/AppSidebar.tsx:21`) has `children`, and the `item` renderer (line ~150) draws `l.children` for any link.
- Only `Frame` in `src/app/routes/App.tsx` passes children, and only for `adminLink()` (line ~350).
- Icons are chosen by link id (`admin.users` …, `AppSidebar.tsx:60`).

## Proposed change (small)

In `src/app/routes/App.tsx`:

1. A `useTenderSections()` next to `useAdminSections()`: `[{ id: 'all', to: '', label: 'app.frame.tenders.all' }, { id: 'intake', to: '/intake', label: 'app.frame.tenders.intake' }]`, filtered by `useHasPermission('read', 'tender')`.
2. In `Frame`, build the Tenders link with `children` the way `adminLink()` does: `{ ...link(s.remote, s.to, s.label), children: ... }` for the section whose remote is `TENDERS_REMOTE`; each child `current` is `pathname === item.to` for "All tenders" (exact, so it does not stay lit inside a tender) and `pathname === item.to || startsWith(item.to + '/')` for "Intake inbox".
3. `src/shared/i18n/en.json`: `app.frame.tenders.all` "All tenders", `app.frame.tenders.intake` "Intake inbox".
4. `AppSidebar.tsx`: icons for `tenders.all` (list) and `tenders.intake` (inbox) in the id → icon map.
5. A test beside the admin sub-menu's: the two children render for a user with `read:tender`, are absent without it, and "All tenders" is not current on `/tenders/tnd-1001`.

Not asked: any change to the remote's routes. The paths above already exist.

## What mfe-tender did

Removed the section switch from `src/app/layouts/TenderLayout.tsx`, its `nav.*` keys and the assertions that looked for it. Nothing else to do here once web-shell ships.

## Open

- Whether "All tenders" should also be the Tenders link itself (clicking Tenders opens the list), as Admin's link opens its first section.
- The permission: `read:tender` is what mfe-tender checks; web-shell's role map decides who has it.

## Resolved (2026-12-15)

web-shell `v0.6.0` draws it (`tendersLink` in `src/app/routes/App.tsx`; tests in `test/integration/app.test.tsx`). How it differs from the proposal above:

- The Tenders link itself opens `/tenders` (the list), so the open question is answered: yes.
- Both sub-items show for everyone who sees the Tenders section; there is no `read:tender` filter on them.
- "All tenders" is current on `/tenders` and on every tender page, and not on `/tenders/intake` (it is "not Intake", not an exact match); "Intake inbox" is current on `/tenders/intake` and below it.
- Labels `app.frame.tenders.all` / `app.frame.tenders.intake`, icons `tenders.all` / `tenders.intake`, as proposed.

Nothing is left to do in this remote. Deploy with web-shell `v0.6.0` or later, or the intake inbox is reachable only by URL.
