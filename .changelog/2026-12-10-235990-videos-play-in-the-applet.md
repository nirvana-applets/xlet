# Videos play in the applet

Problem ID: `applet-revamp` · Problem: Revamp every applet with the native-feel guidance

- Goal: a video plays where the person taps, at once, instead of waiting on X's player in the hidden page.
- Changes: the play button plays a video in its row, muted, with a sound button and the time left; one video plays at a time, and it stops when scrolled half out, covered, hidden or when the website shows. A tap elsewhere on the video opens a new full-screen player screen (`video`) at the same position, with sound, a scrub bar, the times, Close and Open post; Back returns to the row paused where the player stopped. Media grid tiles open the player. A quoted post with a video shows its poster with a play badge. A video without a file opens its post from a row; X's own player starts only from the post's screen. The version is unchanged.
- Decisions: decision-0095, reversing the play rules of decisions 0021 and 0030 and the finding of decision-0035.
- Verification: `npm run check`, `npm test` and `npm run build` pass. On the phone: the play button starts muted playback in the row within a second with no route change; a tap on the playing video opens the player in 80 ms with sound; Back returns in under 100 ms with the row paused mid-way; scrolling the video half out pauses it.
