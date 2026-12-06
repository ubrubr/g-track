# Rest-only correction release

Executed 6 December 2026 in the existing HTML/CSS/JavaScript app. This supersedes the November automatic-timing workflow. No account or personal records were reset.

## Root causes

**Progression:** the released calculation subtracted the entire previous exercise volume from a partially completed current exercise. The error was reproduced with the current calculation code and real stored rows in an ignored private diagnostic. The new engine matches completed set positions during training, then compares full completed totals at finish. Stable identity, variation, repetition convention and completion timestamps determine the baseline; deleted rows, drafts and the current workout are excluded. The synthetic 3,200 → 3,300 kg example gives +100 planned, +25 after one set, +100 after four. Unknown loads/baselines and unmatched added positions remain missing, not fabricated zeroes. Bodyweight uses repetitions where volume is uninformative.

**Synchronization:** hosted Auth and API-version requests succeeded, but 39 recent document writes returned HTTP 403 / SQLSTATE 42501 at the finished-workout ownership guard. The grants and owner policies were correct. Finishing queued history before its draft closure; editing that history offline replaced its queue timestamp, allowing the older closure to run first. It referenced a workout that had not reached the server, and the FIFO failure blocked the remainder. Dependency ordering now uploads the workout first, retains failed operations and allows independent operations/downloads to proceed. The backend still enforces the real owner reference and now tests non-null optional finished references. A dedicated two-cache regression reproduces finish → offline history edit → closure → second-cache download without duplication or resurrection.

Private exports, actual-user diagnostics and screenshots stay under ignored backups/ and test-results/. Public evidence uses synthetic data only.

## Implementation

- Separate routine list, read-only details and editor; explicit Start/Resume workout; immutable start snapshot.
- Rest/RPE-only current engine. Legacy validators, stored timing and versioned backups remain compatible.
- Search-first replacement with movement SVGs, selected check, custom choices and history → routine → library suggestions. Completed original segments retain identity and are hidden from active navigation.
- Previous/Next and guarded horizontal swipe use the same bounded transition. Rest follows one persisted deadline across navigation.
- Nullable unknown external loads; independent per-set suggestions, no copied Borg or automatic load increase.
- History uses a 24 px header gap and no header border. Historical timing is read-only. Corrections do not enter a live training workflow.
- Shared semantic tokens and reusable components; practical 48 px targets, selected/completed semantic states, keyboard-aware sheets, visible focus, safe areas and reduced motion.
- Profile contains sign-in/reauthentication and concise synchronization/recovery information. Active training has no technical banners, confirmations or success toasts.

## Checks actually executed

- 158/158 Node model, native-IDB adapter, repository, backup, HTTP, sync, semantic-contrast and PostgreSQL/WASM checks passed on Node 24.22.3 after the final changes. Source checks passed and the production build includes 53 runtime assets; cache hash `0cd45da4cf868eb1`.
- 20/20 retained native browser storage/sync regressions passed, including offline queue persistence, receipt retry, in-flight edit rebasing, tombstones, owner cache isolation and explicit conflicts.
- 20/20 current browser workflow groups passed, including the final narrow weight-field regression. They cover routine CRUD/details, snapshot independence, Done/Borg/reload/rest, replacement suggestions/identity, unknown loads, bounded navigation/swipe guards, historical correction, units and keyboard resizing.
- Rendered screens reviewed at 320×700, 375×812, 390×844, 844×390 and 1280×900. Current active controls had no horizontal overflow or enabled targets below 48 px in the geometry audit. Narrow content scrolls clear of the fixed navigation.
- History selector starts 24 px below the header; the header border is 0 px. Search remained at y=92–141 in a 375×420 reduced viewport, with its action at y=238–286. Values/cursor survived resize/rotation in the browser fixture. At 320×380 the actual-weight input is 136 px wide and Save is y=312–360; fields stack to keep values legible.
- Production subdirectory build tested with its local HTTP server stopped: the installed worker reloaded the app, set completion/Borg Skip and Finish worked, and History survived another offline reload. Synthetic device-only data; no live account write.
- Before screenshot uses the previous main release with synthetic fixtures; after screenshots use current source and synthetic fixtures. Screenshots are local ignored review artifacts, not personal cloud data or production seeds.
- Actual four-migration SQL chain tested with preserved v1/v3 JSON, revisions, timestamps and receipts; v4 nullable loads/snapshot/replacement, stopped-clock rejection, validation rollback, retry/CAS/tombstone behavior, cross-owner reads/writes/baselines/closures and invoker/private privilege restrictions.
- Hosted API is now **4**. All existing stored workouts/documents validate. Before/after fingerprints for workouts, training documents, both receipt tables and Auth identity/update metadata match exactly. Owner RLS remains enabled. The migration only changes G-Track functions/constraints; unrelated shared-project applications are outside its scope.

## Design study and permanent references

[DESIGN_SYSTEM.md](DESIGN_SYSTEM.md) records the actual reviewed Material 3 layout/states/tokens, Android mobile UI/accessibility, Expressive research, Now in Android public Figma preview, all 55 PDF pages/contact sheet with enlarged component examples, and source components/theme/adaptive app structure. The editable Figma canvas was not used. Google informs usability; G-APP keeps its black/charcoal/white/cyan identity and supplied navigation icons. Seven missing movement pictograms plus a neutral fallback were created as matching SVGs and visually reviewed together at mobile size.

The permanent design files, component guidelines, JSON tokens and AGENTS instructions are tracked in this repo and linked from C:\G APP. Reference downloads stay ignored. Generated CSS is checked against the one canonical JSON source.

## Limits and remaining acceptance

The browser checks emulate viewport reduction and orientation. They do not prove physical iPhone keyboard, lock-screen, vibration or installation behavior. SQL role-claim tests and fault-injected HTTP/sync tests are not a real owner-password/PostgREST/two-device acceptance trace. The live browser is signed out; that final trace requires the owner to sign in privately, after publication. No credentials were requested in chat, no privileged frontend key was added, and no fabricated Auth session is used.

Supabase security review shows only the existing optional leaked-password-protection warning; it was not changed by this migration. [Supabase guidance](https://supabase.com/docs/guides/auth/password-security#password-strength-and-leaked-password-protection).
