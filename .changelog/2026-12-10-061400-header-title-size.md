# One title size for pushed screens

Problem ID: `ui-review-fixes` · Problem: Fix the broken and unfinished elements the UI review found on the phone

- Goal: every pushed screen's header sets its title at one size and baseline (review X-22).
- Changes: `TopBar` draws the large title only on a screen without Back; Settings' first page, which has Back, now uses the common size.
- Decisions: none.
- Verification: On the phone, Settings shows the common title in light and dark; tab roots keep their large title.
