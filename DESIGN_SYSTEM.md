# G-APP design system

This is the canonical design reference for G-Track in this repository. The files visible in `C:\G APP` link to this same source. The approved local `icons/mobile UI.pdf` and the numbered product requirements take precedence over generic reference patterns.

## Identity and foundations

Keep the black background, filled charcoal surfaces, white text, cyan primary actions, system/iPhone typeface and compact workout table. Retain the supplied navigation/rest icons. No fake phone frame, status bar, gradients, decorative separators, warnings, success popups, unnecessary confirmation screens or extra dashboard statistics.

`DESIGN_TOKENS.json` is the single source for semantic design values. `node scripts/tokens.mjs` generates `design-tokens.css`; do not edit the generated file. Source checks detect drift. Application styles consume the generated CSS properties. The spacing scale is 4, 8, 12, 16, 24 and 32 px at the default root size; content widths and control geometry use rem so browser text settings still work.

| Role | Token / use |
|---|---|
| Canvas / filled surface / current set | `color.background` / `color.surface` / `color.surfaceActive` |
| Primary / secondary text | `color.text` / `color.textSecondary` |
| Action, selected navigation, completed check | `color.primary`; also use labels, weight, checkmarks and semantic state |
| Meaningful control boundary / decorative division | `color.border` / `color.divider`; a faint divider is never the only control boundary |
| Local invalid entry | `color.error`, a nearby sentence and `aria-invalid` |
| Page / section / exercise / body / label | `text.page` / `text.section` / `text.exercise` / `text.body` / `text.label` |
| Normal number / progression / Borg choice | `text.number` / `text.largeNumber` / `text.rating` |

Use normal text contrast >=4.5:1 and meaningful control/icon contrast >=3:1, including on the highlighted set. Disabled controls remain explicitly disabled. Prefer 48 CSS px touch regions; a decorative 24–36 px pictogram can sit inside a larger region. Never overlap adjacent hit regions to manufacture target size. Focus uses a visible cyan outline; selected state also changes weight/shape or includes a check.

## Screen-specific decisions

### Routines

Page title → named reusable plans → `Start workout`; tapping a plan opens read-only routine details. Details list ordered exercises/targets and offer `Start workout` as primary and `Edit routine` as secondary. Editing uses a separately titled editor with `Save routine`. A draft offers `Resume workout`, never an ambiguous `Start`/`Resume`. Routine edits apply to future snapshots only.

### Active Workout

Global Back, routine dropdown and explicit Finish form the header. One exercise card shows Previous exercise, its movement pictogram, clickable replacement name, working load and Next exercise. Previous/Next disable at the bounds; Next never finishes. The set table highlights the current unfinished set, retains numeric alignment and uses a checked glyph for completed sets. Below Working weight, show the previous comparable finished date and completed set loads/repetitions, or “No previous workout”. Each set has an accessible Delete action; deleting completed work opens a compact, deliberate confirmation. Add exercise uses the same searchable picker and affects this workout only. Program-linked workouts show their persisted workout position (for example 1 of 6) under the routine name. Independent workouts have no invented program denominator.

Exactly three lower panels remain: rest, planned progression and current progression. No exercise clock runs. Existing historical timing remains in stored records.

Weight and repetitions editors put their fields first and keep Save reachable when the keyboard reduces the viewport. The exercise name opens replacement, not routine editing or exercise-page navigation. Completed original results remain under their original identity when replacement changes the unfinished portion. Button and horizontal swipe navigation share one transition and preserve rest.

### History

Page title → at least 24 px content separation → exercise selector → metric controls → results. Remove the cyan horizontal separator. Keep the chart line only inside the chart; it represents data, not a header decoration. Every point shows completed and planned values directly. Dense histories scroll horizontally with separated value/date columns; selected values still open exact records. Bodyweight-only charts use repetitions. Progression detail explains matched-set comparison, unmatched sets and the final full-volume comparison. Historical corrections cannot start rest or RPE. Recorded legacy duration is read-only historical information, not a current tracking control.

### Profile

Page title → account → preferences → synchronization/recovery → backup. Keep sign-in and reauthentication next to the account controls. Errors and pending-operation details stay by Sync now/Review changes. Prefer plain sections and spacing over extra summary cards. Never show privileged keys. Units are a display preference; kg remains the canonical stored unit.

## Adaptive layout, safe areas and keyboard

Keep a single content column on phones and a centered readable column on desktop. Routine lists may become two columns at the wide breakpoint. Keep all four navigation labels on every size. Use actual safe-area insets, dynamic viewport dimensions and generous bottom scroll clearance. Long exercise names wrap; they must not force horizontal overflow. Short landscape screens can scroll vertically.

With a text/number field focused, use visualViewport resize/scroll and layout-viewport fallback to keep it in the upper visible area. Hide bottom navigation only when the keyboard actually reduces available height. Editing sheets move into the visible viewport; their primary action remains reachable. Scroll only when the field is obscured, avoid replacing focused DOM nodes, and preserve the cursor and typed values through resize/rotation. A physical iPhone check is distinct from an emulated viewport check.

## References reviewed and application

- [Material 3 layout](https://m3.material.io/foundations/layout/understanding-layout/overview), [states](https://m3.material.io/foundations/interaction/states/overview) and [tokens](https://m3.material.io/foundations/design-tokens/overview), reviewed in the browser: semantic tokens, consistent states and adaptive hierarchy inform this implementation.
- [Android mobile UI](https://developer.android.com/design/ui/mobile) and [accessibility](https://developer.android.com/design/ui/mobile/guides/foundations/accessibility): touch regions, contrast, semantics and alternate button navigation.
- [Expressive research](https://design.google/library/expressive-material-design-google-research): clear primary actions and context-sensitive restraint; G-APP keeps its existing calm palette and typeface.
- [Now in Android community case study](https://www.figma.com/community/file/1164313362327941158/now-in-android-case-study): public description/visual preview reviewed; the editable Figma canvas was not used. The short link failed in the web reader but worked in the browser.
- [Now in Android PDF](https://github.com/android/nowinandroid/blob/main/docs/Now-In-Android-Design-File.pdf): all 55 pages reviewed as a contact sheet, with enlarged dark buttons, search and navigation examples (PDF pages 27, 41 and 48).
- [Now in Android implementation](https://github.com/android/nowinandroid): NiaApp, Button, IconButton, TopAppBar, Navigation, Theme and Type demonstrate a shared theme, reusable component wrappers and adaptive safe-area handling. No Kotlin/Compose migration or Google visual branding is introduced here.

Reviewed on 6 December 2026. Reference downloads/renders are study artifacts under ignored `tmp/design-study`, not production assets.

Section 13 reviewed on 18 December 2026: explicit ordered programs, completed-set confirmation, active additions/previous summaries and always-visible chart values extend the approved layout. Material states and Android accessibility were rechecked; the previously reviewed Now in Android material remains the component/adaptive-layout reference.
