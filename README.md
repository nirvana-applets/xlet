# X applet

This branch rebuilds `x-bookmarks` as an X client with a native shell. See the [current specification](.specs/current.md), [decisions](.specs/decisions.md) and [PRD](PRD.md) for scope and evidence. The released applet has a different feature set.

## Build

Run these commands from the applet directory with Node 24.15.0.

```sh
npm ci
export HACKLET_SERVELETS_DIR=<folder that contains the bookmarks checkout>
npm run check
npm run typecheck
npm run build
npx hacklet applet dev install . --device <serial> --application computer.nirvana.moksha.dev
```

`dev install` sends the last build; run `build` first. This applet is installed for development and is not bundled into the APK.

## Operator setup

This applet has not been ported to the Moksha SDK yet. Its build uses the retired `hacklet` package from npm. New work follows [MStack](mstack/START.md). The manifest still declares the local [bookmarks servelet](https://github.com/nirvana-applets/bookmark-servelet). No computer-side service is needed.

- Check out the bookmarks servelet at the revision pinned as `servelets-ref` in [the check workflow](.github/workflows/hacklet-check.yml). Later revisions use the Moksha Go library, which the old CLI cannot build. Set `HACKLET_SERVELETS_DIR` to the folder that contains `bookmarks`. The chats servelet is found in this repository.
- The build compiles it to WebAssembly and needs Go 1.24 or later on PATH.

## Limits

Private screens require verified X identity. Unbuilt routes show a native unavailable state. Sign-in and protected steps require the reader to continue on X. See the requirements table for gaps and verification levels.

## Optional AI features

In Chat, open Set up a provider. Enter a model and use Moksha’s native key sheet. To change a custom origin, remove the provider first. The development host permits outbound calls for verification. Other builds require the outbound capability. Review each request before sending. A retry may incur a second charge.

Conversations stay in the [local chats database](servelets/chats/README.md). Deleting a provider retains history. AI and integrations offers account-scoped erasure. Chat exports include the selected conversations and attached copies. Keep exported files private.
