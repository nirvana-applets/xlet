# Applet workspace

Read [.specs/current.md](.specs/current.md) first and keep `.specs` and `.changelog` current. Follow [MStack](mstack/START.md) for product, design and port decisions. Run `git submodule update --init -- mstack` at the repository root if the folder is empty.

This applet has not been ported to the Moksha SDK. It still builds with the retired `hacklet` 0.0.5 package, and the SDK calls in MStack need a Moksha project. Add new features by porting the applet to a Moksha project. For a fix to the existing screens, the guides for the old SDK come with the installed package in `node_modules/hacklet/kit`.
