# Theme follows the system by default

Problem ID: `ui-review-fixes` · Problem: Fix the broken and unfinished elements the UI review found on the phone

- Goal: the applet's theme matches the phone's light or dark mode, the shell's splash and status bar, as the review's X-1 asked.
- Changes: `followSystem` is on by default. A stored settings document counts as a choice only when the Theme page set it (`themeChosen`) or its theme is not the default, so installs that stored `followSystem: false` without choosing it now follow the system. The early theme copy in browser storage moved to a new key and follows the system when nothing is stored, so the first frame already has the right scheme. The version is unchanged.
- Decisions: decision-0085.
- Verification: `npm run check` and `npm run build` pass. On the phone, system light shows Mist with the light status bar and system dark shows Dusk with the dark one, from a cold start.
