# X applet

The `x-bookmarks` applet: a native X app with five icon tabs (Home, Explore, Chat, Notifications and Bookmarks), a side menu with Profile, Bookmarks and Settings, post detail with its conversation, profiles with Posts, Replies and Media, a photo viewer and a composer for posts with up to four photos. Its private Library keeps bookmarks in folders with notes, search and export; an opened post has a private row to ask an AI model about it with the user's own key, and to download its photos and GIFs. Its UI follows the factory's native-feel guide and UI kit. The current state is in [.specs/current.md](.specs/current.md), and the history of choices is in [.specs/decisions.md](.specs/decisions.md). Follow [AGENTS.md](AGENTS.md) when changing it.

## Build

From this directory, after installing the dependencies. Until the `hacklet` package is on npm, install it from a Hacklet checkout instead of the registry: in a workspace, `node hacklet/scripts/link-framework.mjs applets/<repository>` from the workspace folder.

```sh
npm run check
npm run typecheck
npm run build
npx hacklet applet dev install . --device <serial>
```

`dev install` sends the last build; run `build` first. This applet is installed for development and is not bundled into the APK.

## Operator setup

Bookmarks, folders and notes live in the `library` service: the shared `bookmarks` servelet from [nirvana-applets/bookmark-servelet](https://github.com/nirvana-applets/bookmark-servelet), run on the phone under one namespace per X account, `x:<handle in lower case>`. This repository has no servelet code and must have no `servelets/` directory.

- `build` and `check` look for the servelet in `--servelets`, then `HACKLET_SERVELETS_DIR`, then the nearest ancestor directory named `servelets/`. In a workspace, clone the servelet repository as `applets/servelets`; elsewhere set `HACKLET_SERVELETS_DIR` to its checkout.
- The build compiles it to WebAssembly and needs Go 1.24 or later on PATH.
- CI is not ready for it yet: the servelet repository is private and has no default branch. The workflows name it at a pinned full commit in a commented `with:` block; uncomment it once the repository is public or CI has a token with read access.

Its data stays in Hacklet's private storage on the phone and is deleted when the applet is removed or its data is cleared. Bookmarks kept by the earlier `x-bookmarks` servelet are not imported. Settings, AI providers with their keys, and chats are kept in the applet's own storage on the phone. There is no port, token or tunnel. The earlier Node backend is under [legacy/](legacy/README.md), kept for history only.

## Limits

The Library and X's bookmarks are separate: saving a post also bookmarks it on X while "Also bookmark on X" is on, and On X adds the posts it has loaded, but nothing pages through X's bookmarks automatically. A new post with up to four photos is written in the applet; replying, messages, settings and sign-in open X's own pages as the website, with the website bar's Done to return. The service keeps one phone's data; it is not shared between devices.

What the platform does not offer yet, so this applet cannot:

- Save videos: X streams them to its own player, and an applet has no way to save that stream.
- Keep API keys in secure storage: they sit in the applet's storage, masked on screen and left out of every export.
- Copy to the clipboard through the SDK: Copy uses the page's clipboard and falls back to Share.
- Check text with Pangram: its service refuses requests from the app page, and applets have no network call that skips that check.
- Share files: image cards are saved to Downloads; Share carries text and links.
