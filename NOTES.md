# Notes for whoever continues

## How it works
- `@` is `shared` (files from Ouphe Collector), `~` is `src`. A few shared files are replaced by the ones in `src/stand`, `src/lib/i18n.js` and `src/components/ManaSymbol.jsx`; see `vite.config.js`.
- No live connections: phones ask `tour_get` every few seconds (organizer 4 s, players and TV 8 s, never while hidden), so Supabase's limit of 200 doesn't apply.
- No accounts. The organizer has a random key on the phone, each player one in the browser; the server keeps fingerprints. Tables can't be reached, only functions.
- The app handles no money: entry fees are only a "paid" mark.
- The same page does everything, so an organizer with an iPhone can use the browser.
- **Decklists**: table `tournament_lists`, functions `tour_list_save` and `tour_list_get`. `phones` and `lists` in a tournament are added by the server and never saved.
- **Draft seats** are `seats` in the tournament; `engine.js` has `seatDraft`, `swapSeats`, `seatRest`.
- **Wizards' locator** has no official interface. `src/lib/near.js` asks the same addresses its web page asks. Browsers are most likely refused, so the page offers a link.
- **Unity League** (Europe) is only a link: its terms ask for written permission before showing its events elsewhere (info@unityleague.gg). With a yes, its events could join the list in `near.js`.
- `OupheAct` can write an error to the console when its page closes in the middle of a move. It is harmless.

## How to change it
- **Texts**: `t('English text')` in the code and the same key in the ten files of `src/locales`. `node test/translations.mjs` finds what is missing.
- **Page**: every push to `master` publishes it on `gh-pages`.
- **App**: raise `versionName` in `android/app/build.gradle`. The signed APK is built where the key is, which is a private place, and goes on the branch `apk` as `OupheTournaments.apk`. The key must never come here, not even in a commit that is removed later.
- **Server changes** have to keep the version before working: phones update at different times.
- **Icons and manifest**: `python3 android/tools/make.py`.
- Every text in 10 languages plus English, English by default. Everything free.

## Ideas
- Several tournaments of one shop as a league; push notifications for a new round; scanning cards on the rules page, as Ouphe Collector does.

## Look
Slanted teal header with the Ouphe standing on it, plum background, gold for the main action. Calm; no rounded box around everything, lists with thin lines, one big action at the bottom.
