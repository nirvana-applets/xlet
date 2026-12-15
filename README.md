# X applet

This branch rebuilds `x-bookmarks` as an X client with a native shell. See the [current specification](.specs/current.md), [decisions](.specs/decisions.md) and [PRD](PRD.md) for scope and evidence. The released applet has a different feature set.

## Build

Run these commands from the applet directory with Node 24.15.0.

```sh
npm ci
node ../../hacklet/scripts/link-framework.mjs . --ensure
npm run check
npm run typecheck
npm run build
npx hacklet applet dev install . --device <serial> --application hacklet.nirvana.computer.dev
```

`dev install` sends the last build; run `build` first. This applet is installed for development and is not bundled into the APK.

## Operator setup

Use the rebuild checkout of the framework. The manifest still declares the local [bookmarks servelet](https://github.com/nirvana-applets/bookmark-servelet). No computer-side service is needed.

- Keep the bookmarks checkout at `../servelets/bookmarks`. The local `servelets/bookmarks` source links let the CLI build both services under one root. Leave `HACKLET_SERVELETS_DIR` unset and enable symlink support.
- The build compiles it to WebAssembly and needs Go 1.24 or later on PATH.

## Limits

Private screens require verified X identity. Unbuilt routes show a native unavailable state. Sign-in and protected steps require the reader to continue on X. See the requirements table for gaps and verification levels.

## Optional AI features

In Chat, open Set up a provider. Enter a model and use Hacklet’s native key sheet. To change a custom origin, remove the provider first. The development host permits outbound calls for verification. Other builds require the outbound capability. Review each request before sending. A retry may incur a second charge.

Conversations stay in the [local chats database](servelets/chats/README.md). Deleting a provider retains history. AI and integrations offers account-scoped erasure. Chat exports include the selected conversations and attached copies. Keep exported files private.
