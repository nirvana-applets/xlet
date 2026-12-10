# Reload and account change fixes

Problem ID: `applet-revamp` · Problem: Revamp every applet with the native-feel guidance

- Goal: fix two engineering findings: X's Reload control does nothing during a full-screen video, and the list accumulators keep one account's rows after an account change.
- Changes: the full-screen player's tap listener ignores clicks that are not trusted, so the retry's own `reload.click()` reaches X, and lets a control whose text is Reload through, so a person's tap on it reaches X too (`src/adapter/video.ts`). `createAccumulator` has `reset()`; the data layer creates every list's accumulator through `deps.accumulator`, and where the post table is cleared on an account change it resets them all and forgets Home's New posts anchors (`src/data/`). The version is unchanged.
- Decisions: none.
- Verification: `npm run check`, `npm run build`, `npm run typecheck` and `npm test` pass; `npm test` runs 30 tests, one new: after `reset()`, a first copy from another account shows none of the rows held before. Neither fix was checked on a phone: no full-screen video with a stream error and no account switch was tried.
