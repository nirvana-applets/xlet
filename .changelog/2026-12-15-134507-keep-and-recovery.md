# 🦉 x-applet-rebuild · keep-and-recovery

- Goal. Keep loaded rows and prepared exports usable across edits and cancellations.
- Changes. Reconcile selected copies and folder metadata in place. Keep import reachable and preserve tab choice. Name folder colours, use an icon and cap selection explicitly. Encode Markdown destinations, bound text shares and reduce encoding argument counts.
- Decision. The host consumes a cancelled save transfer. Re-stage its original bytes without starting another delivery. Release Recovery and Erase controls on failures.
- Verification. Revision 187 passed check, typecheck and build. Opened Keep, prepared export, cancelled Android Save with Back and saw Save file again. Entered selection. No file delivered.
