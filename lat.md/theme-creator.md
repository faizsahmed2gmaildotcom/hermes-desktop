# Theme creator

The Theme Creator is a nested modal that edits 34 theme tokens through three colour pickers; it keeps a session draft and applies it live as inline theme variables, without saving or naming a theme.

[[src/renderer/src/components/settings/theme-creator/ThemeCreator.tsx#ThemeCreator]] opens above the Settings modal through the shared [[src/renderer/src/components/modal/AppModal.tsx#AppModal]] shell. [[src/renderer/src/components/settings/AppearancePane.tsx]] owns only the `creatorOpen` state and the trailing "+" tile, so closing and reopening the creator preserves its draft for the life of the pane.

## Live application

Editing the creator applies its draft palette at once, and every later edit rewrites it: the document runs on `data-theme="custom"` with all 34 tokens set as inline custom properties.

[[src/renderer/src/components/ThemeProvider.tsx#ThemeProvider]] owns that write and marks the selection with [[src/renderer/src/components/ThemeProvider.tsx#CUSTOM_THEME_ID]], a memory-only id that never reaches `localStorage`; the stored id stays on the last built-in theme. Draft mutations commit the token map and apply its resolved palette synchronously in the same event, while an opening effect reapplies the stored draft when the creator opens. Selecting a built-in card removes all 34 properties and restores that theme, while the creator keeps its draft for the next open. Native window chrome, chat beams and thinking orbs read the context's `resolvedAppearance`, derived from `--bg-primary` through [[src/renderer/src/theme/color.ts#isLightColor]], so a light custom palette stays light wherever the tokens do not reach. The provider memoises its context value so palette-only updates do not rerender `useTheme` consumers unless the theme selection or resolved appearance changes. `data-theme="custom"` has no CSS block, so rules keyed to a light theme id — the brand mark, for one — do not follow a light custom palette; that gap is accepted for this proof of concept. The "+" tile carries the same active ring and check as a theme card, with its check using the secondary accent text, without previewing the palette. The Theme Creator title uses the modal's secondary `--surface-text` context.

## Simple mode

Simple mode binds the three pickers to Appearance (`--bg-primary`), Background (`--bg-secondary`), and Accent (`--accent`), and locks their style dropdowns.

Simple mode starts on. Turning it off enables the dropdowns and leaves the slots where they are; turning it back on rebinds all three slots to the seed tokens without discarding advanced-token memory. The seed values are fixed dark defaults (`#212121`, `#171717`, `#003F7A`); reading the active theme is deferred until the edit/save flow exists. Theme test coverage lives in [[src/renderer/src/components/settings/theme-creator/ThemeCreator.test.tsx]].

## Style assignment

Each picker's style menu lists the editable tokens from [[src/renderer/src/assets/main.css]] while hiding all three current targets and [[src/renderer/src/theme/tokens.ts#THEME_CREATOR_HIDDEN_TOKENS]].

The five hidden tokens are `primary-accent-text`, `secondary-accent-text`, `success-bg`, `error-bg`, and `warning-bg`. The three status backgrounds remain in the palette and derive from the resolved status colour, but cannot be assigned to a picker. The two paired hover labels are **Primary hover background** and **Secondary hover background**.

The trigger always names the current selection: the simple-mode alias while simple mode is on, the human token label in advanced mode. Labels come from [[src/renderer/src/theme/tokens.ts#TOKEN_LABELS]] with the raw token as fallback, and every list is sorted Z→A by label. The menu reuses the extracted [[src/renderer/src/components/common/SelectMenu.tsx#SelectMenu]] and its `.settings-language-*` styling, which the language pane now shares.

## Auto-set

Auto-set resolves formula tokens from their parent tokens, while manual overrides flow to every derived child immediately. `primary-hover` and `secondary-hover` derive from their own surface and text pair at 10% and stay opaque.

Seeds are manual roots and never show the toggle. Formula tokens start with Auto-set on; `--success`, `--error`, and `--warning` start off with their canonical colours because they have no formula. Turning Auto-set on derives the value and overwrites the manual one; turning it off snapshots the currently displayed value. Each token keeps `{ auto, manual }` by token, so pointing a slot away and back restores both. When Auto-set is on for a no-formula token, the status colour becomes `mix(default, accent, 35%)`; `--primary-yellow` always follows `--warning`. All resolution and derivation live in [[src/renderer/src/theme/tokens.ts#resolvePalette]].

## Controls

Every picker renders a wheel, a vertical brightness slider (255 at the top), R/G/B sliders, an alpha slider, a hex field, and the Auto-set toggle.

The wheel is CSS-only (`conic-gradient` plus a radial white overlay) at HSV V=255. Sliders support click-to-jump, drag, arrow keys, and non-passive wheel adjustment without scrolling the modal body. Unfocused numeric and hex fields render the current formatted value directly; they hold a draft only while focused and commit, clamp, or revert it on blur. Numeric fields commit valid in-range values live, show a red outline while invalid, and clamp or revert on blur; hex is uppercase with the `#` outside the input. Alpha is always present but disabled and pinned at `1.00` for tokens outside the seven tint tokens. Every new non-circular surface uses the `--radius-*` tokens so the rounded-corners preference applies. The pure colour maths and wheel geometry are in [[src/renderer/src/theme/color.ts]].
