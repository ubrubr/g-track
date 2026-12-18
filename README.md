# G-Track

A private HTML/CSS/JavaScript fitness PWA. Production: [G-Track](https://ubrubr.github.io/g-track/) · [repository](https://github.com/ubrubr/g-track).

Routines are reusable plans. Opening a routine shows details; **Edit routine** opens a separate editor and **Start workout** creates an independent workout with its immutable start snapshot. **Resume workout** restores a draft. Navigation remains Routines / Workouts / History / Profile.

During training, check Done to save the set. Borg 6–20 or Skip starts rest automatically; disabling Borg starts rest immediately. Rest remains editable, with Reset and Skip. No new exercise-duration clock runs. Existing historical timing remains readable and exportable.

Click the exercise name to replace its unfinished portion. Suggestions come from finished comparable history, then routine targets, then library defaults. Completed results keep their original exercise identity. Unknown external loads stay blank. Previous/Next and intentional horizontal swipes share bounded navigation and preserve rest. Finish stays explicit.

Planned progression compares the full plan with previous completed volume. Current progression compares completed sets with the corresponding previous sets; finishing uses full totals, including skipped/removed/added work. For 4 × 10 × 80 kg → 82.5 kg, the changes are +100 kg planned, +25 kg after one set and +100 kg after all four. Missing comparisons show “—”; bodyweight exercises can compare repetitions. Details belong in History or the opened progression editor.

Use **Programs** in Routines to arrange saved routines into a finite ordered program, including repeated routines. Starting a program snapshots the complete order and creates stable identities for each workout. The active header shows the actual position, such as **1 of 6**; navigating exercises does not change it. Future program/routine edits leave an existing execution intact. Program details resume the next unfinished workout and allow choosing between multiple starts. Standalone workouts have no fabricated denominator.

Each active set has a direct Delete action. Unfinished deletion is immediate; completed deletion uses a compact Keep/Delete sheet. **Add exercise** uses the existing history-first picker and affects only the workout. The previous comparable date and set loads/reps appear below Working weight. History labels each point directly; dense charts scroll within the chart, and bodyweight-only history uses repetitions.

## Develop and verify

Node 22+; no runtime packages or external CDN:

```sh
npm ci --ignore-scripts --no-audit --no-fund
npm run check
npm test
npm run build
node scripts/serve.mjs --port 4181
```

Open `http://127.0.0.1:4181/?dev=1`. Use a fresh port to avoid a previous development service worker. `/tests/preview.html` creates synthetic, signed-out, isolated previews. `/tests/training-browser.html` runs actual UI/IndexedDB workflows; `/tests/browser.html` retains storage/sync regressions. None of these fixtures ship in production.

Read [DESIGN_SYSTEM.md](DESIGN_SYSTEM.md), [UI_UX_GUIDELINES.md](UI_UX_GUIDELINES.md), [COMPONENT_LIBRARY.md](COMPONENT_LIBRARY.md), [DESIGN_TOKENS.json](DESIGN_TOKENS.json) and [AGENTS.md](AGENTS.md) before UI work. `node scripts/tokens.mjs` generates CSS; source checks reject drift. Workspace-root design files link to the tracked files.

## Data and synchronization

The existing Supabase URL/publishable key and email/password owner account remain. Keep signup disabled; never expose a secret/service-role key. Profile holds preferences, sign-in/reauthentication, concise sync errors, conflicts and backup.

API **5** adds separate owner-isolated program definitions/executions and immutable program references. Version4 workout documents still support rest-only documents, nullable unknown loads, start snapshots and replacement segments. Older document versions remain readable. An older backend remains read-only to this client while pending writes wait. Receipt-based retries and optimistic revisions preserve operations until the server confirms them. Finished-draft closure uploads depend on their finished workout, including after offline history edits. A rejected record stays pending while independent work/downloads continue.

IndexedDB remains `form-fitness-v1`, structure version 4. No cache reset or account namespace change is needed. Old draft clocks freeze on upgrade without inventing elapsed time. The additive database upgrade retains every existing store and adds programs/programRuns. JSON backups support versions 1–5, routines, all drafts, pending Borg/rest state program snapshots/counters and preferences without Auth tokens. CSV includes completed set rows, known targets, retained legacy timing and distinct volume/repetition progression columns. Keep private backups outside Git.

See [verification and root causes](VERIFICATION.md), [release/migration instructions](docs/UPGRADING.md) and [preview gallery](docs/PREVIEW.md).
