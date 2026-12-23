# Replace the Hacklet kit with MStack

Problem ID: repository-layout
Problem: Keep the workspace organized and free of retired framework guidance
Spirit animal: 🦝 Raccoon

Hacklet is retired. MStack is the current applet guidance and is now a submodule at d85a6b8. The copied `hacklet/` kit is gone from this repository. The same guides ship inside the installed npm package at node_modules/hacklet/kit.

AGENTS.md, the README and the current specification now point to MStack and say plainly that the applet still builds with the retired package until it is ported to the Moksha SDK. No app code, dependency, workflow or published file changed.

Checks: applet check, type check and build passed with the bookmarks servelet at its pinned revision. The README now explains that later servelet revisions need the Moksha CLI.
