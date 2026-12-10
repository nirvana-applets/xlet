// The theme part of the stored settings: who never chose a theme lands on Solarized Auto, every
// explicit choice is kept (the settings' merge takes these fields from `storedThemeChoice`).
import assert from "node:assert/strict";
import { test } from "node:test";
import { isSolarized, ownPair, solarizedMode, storedThemeChoice } from "../src/ui/themes.ts";

const AUTO = { theme: "solarized-dark", followSystem: true, lightTheme: "solarized-light", darkTheme: "solarized-dark", themeChosen: false };

test("an untouched document with the old default resolves to Solarized Auto", () => {
  for (const followSystem of [true, false]) {
    assert.deepEqual(storedThemeChoice({ theme: "dusk", followSystem, lightTheme: "mist", darkTheme: "dusk" }), AUTO);
  }
  assert.deepEqual(storedThemeChoice({}), AUTO);
  assert.deepEqual(storedThemeChoice({ theme: "solarized-dark", followSystem: true, lightTheme: "solarized-light", darkTheme: "solarized-dark", themeChosen: false }), AUTO);
});

test("a theme other than the old default stays as it is", () => {
  assert.deepEqual(storedThemeChoice({ theme: "harbor", followSystem: false }),
    { theme: "harbor", followSystem: false, lightTheme: "solarized-light", darkTheme: "solarized-dark", themeChosen: true });
});

test("a pair chosen on the Theme page stays", () => {
  const choice = storedThemeChoice({ themeChosen: true, followSystem: true, lightTheme: "porcelain", darkTheme: "moss" });
  assert.equal(choice.followSystem, true);
  assert.equal(choice.lightTheme, "porcelain");
  assert.equal(choice.darkTheme, "moss");
  assert.equal(ownPair(choice), true);
  assert.equal(isSolarized(choice), false);
});

test("Dusk chosen on the Theme page stays Dusk", () => {
  const choice = storedThemeChoice({ themeChosen: true, followSystem: false, theme: "dusk" });
  assert.equal(choice.theme, "dusk");
  assert.equal(choice.followSystem, false);
  assert.equal(isSolarized(choice), false);
});

test("Solarized Auto, Light and Dark read back as Solarized in their mode", () => {
  assert.equal(isSolarized(AUTO), true);
  assert.equal(solarizedMode(AUTO), "auto");
  assert.equal(ownPair(AUTO), false);
  const light = storedThemeChoice({ themeChosen: true, followSystem: false, theme: "solarized-light", lightTheme: "mist", darkTheme: "dusk" });
  assert.equal(isSolarized(light), true);
  assert.equal(solarizedMode(light), "light");
  const dark = storedThemeChoice({ themeChosen: true, followSystem: false, theme: "solarized-dark" });
  assert.equal(solarizedMode(dark), "dark");
  assert.equal(isSolarized(storedThemeChoice({ themeChosen: true, followSystem: false, theme: "white" })), false);
});
