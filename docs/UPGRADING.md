# Releasing the program and active-workout upgrade

The existing main-only GitHub Actions workflow publishes [G-Track](https://ubrubr.github.io/g-track/). Retain this repository, account, Pages source and Supabase project. Do not initialize a new site or reset storage.

## Installed schema

The configured project has the original `form_atomic_workouts`, `gtrack_v2_training`, `automatic_routine_workouts` and the 6 December `rest_only_workouts_and_sync_dependencies` migration. It also hosts an unrelated application; do not modify that application's tables or functions.

Source and hosted migration timestamps differ because the connector records application time. Match migrations by name/content before CLI deployment. Do not blindly push the directory or rerun the initial schema.

`20261206192248_rest_only_workouts_and_sync_dependencies.sql` is additive and transactional: API4, stopped current exercise clocks, nullable unknown weights, immutable routine snapshots, archived replacement segments, comparison positions and optional-reference correction. It keeps v1/v2/v3 validation, owner-read RLS, private owner-checked RPC transactions, public invoker entry points, optimistic revisions and operation receipts. It does not rewrite user data.

Before application, a private app-data/receipt backup and fingerprints were captured under ignored backups/. After application, workouts, training documents, receipts and Auth metadata fingerprints matched; all stored app rows validate and API4 responds. See [verification](../VERIFICATION.md).

## Ordered-program migration

Apply only `20261218191440_ordered_workout_programs.sql` after the reviewed private backup. It adds API5, separate owner-read program_documents/program_receipts tables and authenticated owner-checked RPCs. Existing training_documents kinds remain unchanged so API4 clients can still read their data. Updated clients wait on writes against API4; after migration, older API4 clients wait until refreshed. No cache reset is required.

A program execution stores the ordered routine snapshots and a fixed UUID for each workout. Workout/session programContext must match the owned execution, step, position, total and routine. Saved context cannot be erased by older clients. Executions allow deletion but cannot be reordered or renamed after starting. Deleted finished history still advances the program, preventing accidental recreation. Dependencies upload routine → program → execution → workout/session → finished closure. Program conflicts block dependent work while preserving the queue.

Test the complete migration chain with old rows, receipts and Auth metadata before applying. Compare fingerprints and validate old rows after applying; leave shared-project applications unchanged. Hosted preservation results belong in VERIFICATION.md after verification, not inferred from local tests.

## Checks and deployment

1. Read AGENTS and the four design sources. Generate tokens if needed with `node scripts/tokens.mjs`.
2. Install pinned development dependencies; run source checks, full Node/SQL tests, browser regressions/current workflows and responsive/keyboard review. Build excludes tests, SQL, development packages and private exports.
3. For any future schema change, inspect hosted migrations/schema/logs, back up app records, test the actual SQL chain with legacy fixtures and two owner claims, run advisors, and apply only the missing reviewed migration. Never weaken ownership to repair ordering failures.
4. Publish reviewed changes to main through the existing workflow. Preserve path `./` for repository Pages. The service worker uses a content-hashed cache and preloads every runtime module/token/movement SVG.
5. Close/reopen old app tabs or the PWA after deployment so the waiting worker can activate. No cache/data clear is needed. Existing offline operations stay pending until confirmed; older clients can read compatible rows but cannot downgrade new records.
6. Sign in privately in Profile. Trace a reversible real change from local storage/queue through authenticated PostgREST and database confirmation to another independent session. Verify updates, offline reconnection, receipt retry, conflicts and tombstones. Keep synthetic acceptance data clearly separate and recoverable; never modify real historical results merely to test.

## Recovery and compatibility

IndexedDB remains `form-fitness-v1`, structure version4. This additive upgrade creates programs/programRuns stores without rebuilding or clearing existing stores. Workouts and routines retain document version4. Resuming old drafts freezes exercise clocks and retains previously recorded timing. JSON1–5 imports and CSV preserve missing values, old timing, snapshots and identity; no Auth tokens are exported. Deliberate device/account import stays in Profile.

Failed uploads retain operations. Their concise error remains in Profile. Expired authentication opens reauthentication without changing the owner namespace or dropping work. Conflict choices remain explicit. Receipt UUIDs and tombstones must be kept while offline devices can return.

After API5 writes, fix forward with the compatible schema/client. Do not drop validators/tables/stores, clear pending queues or restore a stale database snapshot over later records.
