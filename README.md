# Xlet

X.com as a native-feeling Android app, running in [Genesis](https://github.com/nirvanacp/genesis). Xlet draws its own screens for Home (For you and Following), posts and conversations, Explore and search, Notifications, profiles, the composer and the media viewer. Each screen runs over the person's own signed-in x.com session. Messages, settings, sign-in and every page Xlet doesn't customize show as x.com itself, in the same session.

Lens, Xlet's fact checker, puts a Verify button on every post. A check finds the post's claims, searches the web for sources and gives a verdict with the sources it used. Lens also shows verdict chips on posts, pauses before a flagged repost, can check drafts before posting, answers follow-up questions, and sends an alert when a followed post's verdict changes; Lens settings are on the Lens tab. Lens runs as a small backend service that calls the Claude API; the rest of Xlet keeps no data of its own beyond the screens Genesis caches on the phone.

## Setup

Xlet uses the Let applet tools and SDK at `0.1.0-alpha.1`. In a Genesis workspace checkout, install the workspace once with `npm ci` at the Genesis root, which links the tools. Then run these commands from this directory:

```sh
node ../node_modules/.bin/genesis-applet check .
node ../node_modules/.bin/genesis-applet build .
node ../node_modules/.bin/tsc -p tsconfig.json
node ../node_modules/.bin/genesis-applet dev install . --device <serial>
```

Sign in to X inside Genesis the first time Xlet opens.

### Lens

Lens needs a Claude API key in the environment of the computer that runs its service. Never put the key in a file in this repository.

```sh
npm install                # once, for @anthropic-ai/sdk
export ANTHROPIC_API_KEY=...   # in your shell, not in a file
node ../node_modules/.bin/genesis-applet service start . --device <serial>
```

Then open the Genesis menu, choose Service connections and connect Lens if Genesis asks. Without a key, Lens says it isn't set up and the rest of Xlet works as before.

## Records

- [Current specification](.specs/current.md): scope, routes, page module, verification
- [Decisions](.specs/decisions.md)
- [Changes](.changelog/)

## Known limits

- No `package-lock.json` yet. The Let packages are not on npm, so the repository has no GitHub workflows and cannot be published until they are.
- Messages and replies use X's own pages.
- Lens has not run a check with a real API key yet. Each check calls Claude twice and searches the web up to 12 times, which costs money on the key's account.
- On a device, only the signed-out launch is checked; X's Google sign-in failed on the test emulator. The current spec lists what has been checked.
