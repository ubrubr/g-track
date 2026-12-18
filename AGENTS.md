# Repository instructions

Before modifying UI, read DESIGN_SYSTEM.md, UI_UX_GUIDELINES.md, COMPONENT_LIBRARY.md and DESIGN_TOKENS.json. They implement the approved G-APP interface; the user's numbered functional requirements override generic Material patterns. Preserve unrelated instructions if extending this file.

- Keep HTML/CSS/JavaScript, GitHub Pages paths, existing Supabase configuration and owner data. Never clear IndexedDB, pending operations or Auth metadata to fix a bug.
- DESIGN_TOKENS.json is canonical. Generate design-tokens.css with `node scripts/tokens.mjs`; do not hand-edit the generated values or introduce conflicting color/type/spacing sources.
- Routines are reusable plans; Workouts are independent executions. Preserve start snapshots and completed identity during replacement. Collect rest/RPE, not new exercise timing.
- A completed set may be deleted only after an explicit in-sheet confirmation; this is the user-requested exception to the general no-confirmation rule. Programs are ordered routines; program executions and counters keep immutable start snapshots and stable step/workout identities. Never derive a program total from the exercise count or the routine library.
- Use movement icons, accessible names, practical 48 px targets, local errors, safe areas, keyboard-aware sheets and restrained reduced-motion-aware transitions. No banners, unnecessary confirmations, success toasts, fake phone chrome or sample production data.
- Reproduce calculation/sync failures before fixing them. Use completed comparable history and explicit dependency ordering. Acknowledgements alone clear pending operations; never use a privileged frontend key.
- Run source checks, meaningful model/repository/SQL/sync tests, and native browser workflows for changed interactions. Review 320/375/390 px, landscape, desktop and emulated keyboard resizing. State physical-device and hosted-auth limits honestly.
- Keep private exports, credentials, actual-user screenshots and diagnostic data under ignored backups/, test-results/ or .tools/. Commit only synthetic preview fixtures and public application configuration.
- Before deployment, inspect current migrations, make a private app-data backup, verify preservation and owner policies, then use the existing main-only Pages workflow. Never reset a hosted project or modify unrelated applications sharing its database.
