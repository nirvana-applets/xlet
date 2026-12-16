# X providers and local tools

Problem ID x-applet-rebuild · 🦉 Owl

- Goal. Restore provider setup and earlier local features in the rebuilt applet.
- Changes. Add offline Demo, regional Bedrock, provider setup and recovery, earlier Keep library copying, single-item import and PNG export. Restore display palettes, opt-in Android activity alerts, preference transfer and self-tests.
- Decisions. Keep credentials in native storage. Use JSON Converse on the text-only channel. Keep requests pending through setup and require explicit consent before sending. Transfer only allowlisted settings.
- Verification. Typecheck, check and build passed. Synthetic checks covered adapters, migration and backup. Phone revisions 287–291 exercised Demo, no-key setup, Keep, PNG preparation, settings restore, self-tests and media saving. Android accepted the test request. See the current spec for gaps. Real calls not verified: needs the owner's key.
