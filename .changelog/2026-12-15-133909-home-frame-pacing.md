# 🦉 x-applet-rebuild · home-frame-pacing

- Goal. Reduce the work of opening a post and flinging both timelines for C1–C3 and C25.
- Changes. Keep post event handlers stable, reuse unchanged engagement projections, separate toast state, overlay Home bars, estimate rows from content and adjust anchors after motion. Defer window updates and avoid redundant bar calls.
- Decision. Use the product’s own logs with temporary frame measurements. Treat engine attribution gaps as unknown.
- Verification. Check, typecheck, build and phone checks passed for installation and navigation. Scrolling reached budget once but missed on the normal recheck. Post opens still have long frames. See current for counts and attribution.
