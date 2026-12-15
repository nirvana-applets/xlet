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

- `build` and `check` look for the servelet in `--servelets`, then `HACKLET_SERVELETS_DIR`, then the nearest ancestor directory named `servelets/`. In a workspace, clone the servelet repository as `applets/servelets`; elsewhere set `HACKLET_SERVELETS_DIR` to its checkout.
- The build compiles it to WebAssembly and needs Go 1.24 or later on PATH.

## Limits

Home and unbuilt routes show native unavailable screens. Appearance and the navigation shell work without an account. Private views require a fresh viewer id from X. The Home census did not establish that id. Writes remain disabled. Sign-in and security checks require the reader to continue on X. Provider keys and AI requests are unavailable in this build.

Chats use the local Go module in servelets/chats. Keep the bookmarks checkout at ../servelets/bookmarks for the relative source links. Use a filesystem with symlink support.
