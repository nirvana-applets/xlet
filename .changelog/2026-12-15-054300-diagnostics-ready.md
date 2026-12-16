# Show diagnostics after the first layout

- Goal. Check the installed shell on the phone before inspecting the X session.
- Changes. The foreground reports readiness to Hacklet after React has had a frame to draw. This also releases the opening screen for the normal build.
- Decisions. Follow the SDK first-layout sequence. The opening screen belongs to the host and stays until it receives the signal. The diagnostic controls remain limited to debug builds.
- Verification. Revision 21 stayed on Opening X. Applet check, typecheck and both builds passed. Normal foreground and page gzip sizes were 94,044 and 29,089 bytes. Only the debug build contained the marker. Revision 22 opened from the development Library and Check host capabilities listed the enabled flags.
