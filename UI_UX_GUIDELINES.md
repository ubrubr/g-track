# G-APP UI/UX guidelines

Read DESIGN_SYSTEM.md and COMPONENT_LIBRARY.md before changing screens. The numbered product requirements and approved dark layout govern conflicts with general Material guidance.

## Information architecture

The four destinations are Routines, Workouts, History and Profile. Routines are reusable plans; Workouts are executions. A routine row opens details, `Edit routine` opens the plan editor, and `Start workout` creates a separately persisted snapshot. Only `Resume workout` opens a draft. Workouts never silently writes back to Routines. Keep an immutable start-plan snapshot even after deliberate workout-plan edits or replacement.

Global Back saves/pauses the draft and returns to Routines. Previous/Next stay within the workout, display exactly one non-archived exercise segment, and never invoke Finish. Finish remains explicit in the header, saves unfinished flags and returns directly to Routines.

## Ordered workout programs

Programs are explicitly ordered lists of saved routines and may repeat a routine. Programs are opened from Routines without changing the four main destinations. Program details show ordered workouts; Start program snapshots the complete order/routine targets and gives every step a stable workout UUID. Continue starts or resumes the first unfinished step. Edits change future executions only. The active/header and historical counter is position of the workout in that finite execution, never the active exercise position. A finished tombstone still advances the execution and is not recreated by a refresh. Independent starts have no program denominator.

## Active additions and set deletion

Add exercise is next to Add new set and uses history → routine → library suggestions, custom exercises and movement icons. It changes only the active workout, preserves the start snapshot and existing rest, and moves to the added exercise. Delete is directly accessible for each applicable set and in its options. Keep at least one set. Uncompleted sets delete immediately. Completed sets require the compact “Delete completed set?” sheet with Keep set / Delete completed set; cancelling changes nothing. This explicit destructive action is the exception to the general no-confirmation pattern. Recalculate both progression panels immediately.

## Exercise replacement

The active exercise name opens a searchable picker. Search is first, a check identifies the current choice, and rows use movement icons. Custom exercises remain available. Suggestions use the newest finished comparable result, then an existing routine target, then explicit library defaults. Do not copy the replaced exercise's load. Unknown external load stays blank; zero is meaningful bodyweight only. Copy values as uncompleted suggestions with no historical RPE.

If completed work exists, retain it as an original-identity segment in the workout record; mark the remaining original sets uncompleted/skipped. The replacement becomes the active portion of that same slot, with independent IDs and the suggested editable set count. Archived portions appear in History, not as extra active pages. The immutable routine snapshot stays intact. A replacement does not update the reusable routine; that remains a separate deliberate action.

## Progression

Use stable exercise ID, variation and repetition convention. Ignore deleted rows, drafts and the current workout. Order by completion timestamp, falling back to calendar date for legacy records, with a stable tie break. Renaming or reordering must not break the comparison.

Planned progression compares the entire current plan to the previous completed exercise. During training, compare each completed set to the corresponding previous set only. Stable comparison positions survive removal; an added position with no previous match produces a missing partial comparison rather than invented historical zero. When all sets are completed/skipped, or the workout is finished, compare full completed totals with the full baseline, including removed/added/unfinished work. Bodyweight comparisons use repetitions when external-load volume is uninformative. Explain these rules only in user-opened detail or History.

## Previous summaries and charts

Under Working weight, show the newest finished comparable result with its date, canonical-to-display units and individual completed weights/repetitions. Use “No previous workout” when missing. History chart labels are visible without interaction, pair completed/plan values with their date and retain enough horizontal room per point on crowded graphs. Never shrink task-critical labels into illegibility or replace missing results with zero. Bodyweight-only history defaults to repetitions.

## Keyboard and editing

Put fields at the top of editing sheets. Use native input types, min/max/step and concise labels. Keep Save reachable in a reduced viewport. Do not rebuild an editor while someone is typing, and do not reset text/cursor on resize, background refresh or orientation change. Do not scroll on every keystroke. Scroll the focused field only when visibility requires it. Use visualViewport plus resize/focus fallback; account for offsets, safe areas and short landscape screens. Native select controls must remain operable.

## Gestures and alternatives

A horizontal swipe on non-interactive workout-card space uses the same Previous/Next transition as the buttons. Require a clear horizontal distance/direction, cancel vertical intent and reject slow/ambiguous gestures. Never swipe-navigate from inputs, editable content, buttons, checkboxes, radio controls, ranges, open sheets or while a field is focused. Boundaries are no-ops. Keep 48 px button alternatives and accessible names. Navigation preserves entered values, completed sets, RPE and the existing rest deadline.

## Local feedback and synchronization

A set completion records actuals first; Borg 6–20 or Skip then starts rest. RPE-disabled completion starts rest immediately. Editing existing RPE does not restart rest. No new whole-exercise timing is collected; historical timing is retained.

An operation is synchronized only after a server acknowledgement. Resolve dependencies before sending a finished-draft closure. Preserve operation IDs for retries, retain failed work, merge tombstones and reject stale edits. One invalid record must not block unrelated downloads/operations. Authentication failures offer reauthentication without clearing the account cache. Profile holds concise sync status/error and recovery actions; the active workout has no technical banners.

## Responsive review

Review Routines/details/editor, Active, replacement/search, RPE, History/detail and Profile at 320, 375 and 390 CSS px, phone landscape and desktop. Check 48 px targets where practical, no horizontal overflow, fixed-footer clearance after scroll, actual text/non-text contrast, keyboard focus, reduced motion and long/custom exercise names. Use browser emulation for repeatable geometry tests; explicitly report physical iPhone keyboard/lock-screen checks separately. Keep screenshots synthetic or local/private when real personal data is visible.
