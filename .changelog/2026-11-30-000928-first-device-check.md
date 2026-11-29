# First device check

- Goal: check Xlet on an emulator with the X test account.
- Changes: records only. The spec and README now say what the device check reached.
- Verification: on an Android 17 emulator with the Genesis debug build, `genesis-applet dev install` installed Xlet, and launching it while signed out showed X's sign-in page as the website, under Xlet's website bar with the "Done takes you back to Xlet" notice. Signing in was blocked: the accounts file names X's "Continue with Google" button with Google account 0. Google accepted that account and returned to X, and X then showed "An unexpected error occurred. Please try again." The retry from Google's account chooser failed the same way. The signed-in screens (Home and its feeds, post detail, Explore, Notifications, Messages, Profile, composer, media viewer) are not checked on a device yet.
- Next: find out whether X refuses Google sign-in from this emulator's WebView or the Genesis sign-in popup loses X's result, then repeat the signed-in checks.
