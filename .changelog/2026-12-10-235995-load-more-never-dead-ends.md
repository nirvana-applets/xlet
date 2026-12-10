# Load more never dead-ends

Problem ID: `applet-revamp` · Problem: Revamp every applet with the native-feel guidance

- Goal: a list that has more never ends in blank space, and the rows a load more brings appear below the reader.
- Changes: rows a load more brought go at the end of the list, below the rows kept from before the page dropped them; before, after X put newer posts on top they joined above the reader, so Home seemed to stop after about 30 rows. The list end shows a spinner whenever more may come, waits a moment between loads that brought nothing, and after three offers Couldn't load more with Try again; the spinner no longer blinks off between loads. Loads start 4000 px before the end. The end reads the latest IntersectionObserver entry, not the oldest, so a fling that crossed the edge twice is no longer taken as away from the end (Home, Explore, Library).
- Decisions: none.
- Verification: `npm run check`, `npm test` and `npm run build` pass. On the phone: after 90 flings on For you, idle at the end for 30 s, the end moved from in view to 4985 px below as loads landed, with the spinner shown throughout.
