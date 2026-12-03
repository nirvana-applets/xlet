# Round-3 review fixes: one-off provider, File it note, only provider

Problem ID: `review-fixes` · Problem: The code review of the X applet found defects in the library, the assistant, settings and sheets · Spirit animal: 🦉 Owl

- Goal: fix three minors from the round-3 review, keeping the rules: no automated writes to X, a file save first in its tap, keys only to their own provider and never logged.
- Changes: "Use another provider this time" on the Key refused sheet asks the other provider for that one answer (`daa1b8b`); the chat keeps its own provider and model, and the answer records the provider it went to so a resumed retry uses it too. File it writes a changed note when the sheet closes by Back, the backdrop or a drag, after the folder writes, and says whether it was saved (`bbb4899`). The only provider shows "Always" for Ask and chat with the reason instead of a switch that snapped back on, in its detail and its form (`5a8e80a`).
- Decisions: the only provider stays in use rather than being switchable off, because Ask and Chat fall back to the first provider when none is chosen; turning it off would need a "no provider" state for Ask.
- Verification: `tsc --noEmit` and `genesis-applet build` pass with no warnings. Not run on a device.
