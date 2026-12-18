# G-APP component library

All components use DESIGN_TOKENS.json through generated design-tokens.css. Names below correspond to actual renderer classes/helpers; keep variants shared across screens.

| Component | Placement and variants | State/behavior |
|---|---|---|
| App header `.app-header` | Centered page title; optional global Back; active routine dropdown and outlined Finish | Title is one h1; Back differs from Previous exercise; local action errors only |
| Navigation `.bottom-navigation` | Routines / Workouts / History / Profile | `aria-current=page`, selected weight plus cyan; safe-area position; hidden only with the reduced keyboard viewport |
| Button `.button` | `outline` primary, `subtle` secondary, `cyan-text` compact action, `danger` destructive text | Native disabled; pressed/focus/hover; 48 px target; `aria-busy` for a pending action; completed-set confirmation only; no toast |
| Icon button `.icon-button` | Back, Previous/Next, rest Reset/Skip, close, arrange | 24 px optical glyph inside 48 px region; accessible label; no overlapping hit areas |
| Routine row `.routine-card` | Routines list; name opens details | `Start workout`, `Resume workout`, options; never edit/record through the same ambiguous action |
| Routine details `.routine-detail` | Read-only plan before starting | Ordered movement rows and targets; Start primary, Edit secondary |
| Exercise heading `.exercise-heading` | One active exercise | Previous, movement SVG, clickable name/working load, Next; bound buttons disabled; long names wrap |
| Movement `.movement-icon` | Routine/detail/picker/active rows | Squat, lunge, step-up, calf raise, hinge, single-leg press, crunch; consistent 24-unit viewBox/stroke; neutral fallback for other movements |
| Set row `.set-row` | SET / WEIGHT / REPS / DONE / DELETE | Current row surface plus stronger index; completed check and `aria-checked`; weight unknown is “—”, not fake zero |
| Editing sheet `sheet()` | Weight/reps, targets, rest, search and user-opened detail | Field-first content, named heading, close, local error; constrained to visual viewport; reachable Save; preserve unsaved input on resize |
| Exercise picker `.exercise-picker` | Routine add or active replacement | Sticky top search; movement rows; current check; custom action; replacement suggestions independent of the replaced exercise |
| Borg `.borg-scale` | After Done or explicit rating edit | 15 choices, 6–20; selected value/text; keyboard controls; no initial selection unless restoring saved input; Save/Skip; 48 px choices |
| Rest `.rest-panel` | First of the three active panels | Editable value, Reset and Skip; one persisted rest deadline follows navigation; no Start/Stop set controls |
| Progression `.progression-panel` | Planned clickable, current simple | Neutral signed kg/reps or “—”; calculations explained in opened detail, never a training banner |
| History controls `.history-filters` | Below History title with 24 px separation | Exercise selector, Weight/Repetitions/Volume controls; no cyan header separator |
| Chart `.history-chart` | History results | Data lines only; visible completed/plan labels and dates, separated 48 px targets; horizontal scrolling for dense series; exact selected values; missing differs from zero |
| Account/preferences `.profile-section` | Profile | Labeled inputs, account/reauth state, discreet sync/recovery and JSON/CSV actions; never privileged credentials |
| Local error `.control-error` | Beside the relevant form/control | Concise actionable text, alert semantics; no global warning/success banner |

## Concrete usage

- **Routines:** named row → details → Start workout; Edit routine opens a separate form with Save routine. The list can become two columns on desktop, while details remain readable in one column.
- **Active Workout:** Back / routine / Finish; one movement heading with Previous/Next; set rows; Add new set; the three approved panels. Narrow screens wrap names and can scroll; rest continues across pages.
- **History:** title, clear gap, selector, metric controls, chart/list; an opened point shows exact plan/actual/RPE and retained legacy timing. A correction form starts no live workflow.
- **Profile:** account, preferences, sync and backup in that order. Reauthentication is available when a token expires. A failed operation stays pending and its concise message stays in this screen.

Do not create a new button/input treatment for each feature. New variants must name their role, define all interaction states and update this file. Component geometry/contrast is checked by the browser suite and token tests, not by screenshot resemblance alone.

- **Programs:** Programs list → ordered details → Start program / Continue workout; Edit program changes future runs. The execution header shows a persisted workout counter.
- **Completed deletion:** Delete set → Delete completed set? → Keep set / Delete completed set; no generic warning banner or browser confirm dialog.
