# Notes for whoever continues

## How it works
- `@` is `shared` (files from Ouphe Collector), `~` is `src`. A few shared files are replaced by the ones in `src/stand`, `src/lib/i18n.js` and `src/components/ManaSymbol.jsx`; see `vite.config.js`.
- No live connections: phones ask `tour_get` every few seconds (organizer 4 s, players and TV 8 s, never while hidden), so Supabase's limit of 200 doesn't apply.
- Accounts are optional. The organizer has a random key on the phone, each player one in the browser; the server keeps fingerprints. Tables can't be reached, only functions.
- The app handles no money: entry fees are only a "paid" mark.
- The same page does everything, so an organizer with an iPhone can use the browser.
- **Decklists**: table `tournament_lists`, functions `tour_list_save` and `tour_list_get`. `phones` and `lists` in a tournament are added by the server and never saved.
- **Accounts** are the ones of Ouphe Collector (the same Supabase project; `shared/lib/cloud.js` is its file). `tour_link` puts a tournament into an account, `tour_open` gives another phone of that account a secret of its own, `tour_mine` lists them. After that every phone works as before, with its secret and without the login, also offline. The login is only loaded when somebody has an account.
- (On the server since 28 December 2026, checked.) `server/tournaments-1.2.sql` has to be on the server for tournaments in accounts and the history. Check with `select to_regclass('public.tournament_members')`; until then the app works, and these two stay empty.
- **History** (`tournament_history`) is written by the player's own phone when a tournament is over, straight into the table; row-level security keeps it private. The names of the others are left out on purpose. A removed entry stays as `{deleted: true}`, or the next look would bring it back.
- Logging out takes the account's tournaments off the phone, unless something isn't on the server yet.
- Sign-up emails, their templates and Google are settings of the Supabase project. "Continue with Google" appears once `googleClientId` in `shared/lib/cloudConfig.js` is filled in, and needs `googleSignIn` from the Collector's DevicePlugin.
- **No `viewport-fit=cover`** in `index.html`: with it, recent Android draws its bars over the page.
- **Notifications** need nothing on the server. `news.js` compares a tournament before and after (tested in `test/news.mjs`), `watch.js` puts it into words. On Android `WatchService.java`, a foreground service, calls `window.oupheTick` every 15 seconds with the screen off; it runs only while a tournament that was opened in the last 12 hours is going on. In a browser they come while the page lives. For a locked phone with a browser it would take Web Push: a table of subscriptions, a trigger and an Edge Function.
- **Draft seats** are `seats` in the tournament; `engine.js` has `seatDraft`, `swapSeats`, `seatRest`.
- **Wizards' locator** has no official interface. `src/lib/near.js` asks the same addresses its web page asks. Browsers are most likely refused, so the page offers a link.
- **Unity League** (Europe) is only a link: its terms ask for written permission before showing its events elsewhere (info@unityleague.gg). With a yes, its events could join the list in `near.js`.
- `OupheAct` can write an error to the console when its page closes in the middle of a move. It is harmless.

## How to change it
- **Texts**: `t('English text')` in the code and the same key in the ten files of `src/locales`. `node test/translations.mjs` finds what is missing.
- **Page**: every push to `master` publishes it on `gh-pages`.
- **Old browsers** (TVs and phones from about 2018): the page is built twice by `@vitejs/plugin-legacy` (not in the app, `--mode app`), `old-browsers.mjs` writes the styles so that they understand them, `src/lib/old.js` adds what they lack. No top-level `await`, and no `f(...await x)`: the converter fails on it. Tried with Chromium 64, 75, 79 and 88 from the npm package `chrome-aws-lambda`. `/tv` is the short address for a TV.
- **Coin, dice and invitation** come from Ouphe Collector 7.6: `src/throws` (alias `@/throws`) and the life counter files in `shared` that use it are copies. "Invite a friend" shares `public/invite`, whose button opens `ouphetournaments://register` in the app (`NewsPlugin.java`).
- **Languages**: 11 in `src/locales`; the app makes 49 more on the phone with ML Kit (`src/stand/translate.js`, from the Collector) and keeps them in its storage. English stays the default, nothing follows the phone.
- **Who sees what**: `pack()` in `src/lib/league.js` filters a league on the organizer's phone. `hidden` goes only to organizers, `hidden.inner` also to players of its events (server 1.5; before that nobody gets it). `sums` are ready numbers where the details stay closed. Old versions of the app only know `private`, which is true as soon as anything is restricted.
- **Example league**: `/demo`, code DEMO24, made in the browser by `src/lib/demo.js`. Codes with DEMO never go to the server.
- **Files** (`src/lib/files.js`): a copy is `publicView` and has a code that starts with `FILE-`, kept in IndexedDB; `api.js` answers for it without the server. A backup has the key and goes through `adopt`, or makes a new league when the server no longer has it. Everything read from a file is checked first. Android gives files to the app through `NewsPlugin.java`.
- **Shared with the Collector**: changes in `shared` that it should get are listed in `docs/for-ouphe-collector.md`.
- **App**: raise `versionName` in `android/app/build.gradle`, then push the commit to the branch `release`. `release.yml` builds it, signs it with the secret `APP_KEY`, tries it on an emulator (log and pictures on the branch `apk-test`) and only then puts it on the branch `apk` as `OupheTournaments.apk`. The key must never be committed, and GitHub can't show a secret again, so the owner keeps a copy. Without the same key nobody can update the app.
- **Before launch**: ask the owner whether he has his own copy of the key. If it was lost or leaked, make a new one before launch (new secret `APP_KEY`, new `CERTIFICATE` in `release.yml`): then only the testers reinstall. After launch everybody would have to, and what is kept only on the phone would be lost. While the secret exists, a build can hand the key back encrypted.
- **Server changes** have to keep the version before working: phones update at different times.
- **Icons and manifest**: `python3 android/tools/make.py`.
- Every text in 10 languages plus English, English by default. Everything free.

## Ideas
- Several tournaments of one shop as a league; push notifications for a new round; scanning cards on the rules page, as Ouphe Collector does.

## Look
Slanted teal header with the Ouphe standing on it, plum background, gold for the main action. Calm; no rounded box around everything, lists with thin lines, one big action at the bottom.
- The player's name is `playerName` in the settings and `player_name` in the metadata of the login. The profile decides it; joining only fills it in the first time, and logging out clears it. The picture is `playerArt` / `player_art`: { url, card, artist }, only from cards.scryfall.io.
- **Leagues** are kept like tournaments (`type: 'league'`, same table and functions). A tournament of a league has `league: { lid, name, code, private }`, `eid`, maybe `plan` (its date in the calendar) and `final`. Only the organizer's phone puts results into the league (`leagues.js`), from the tournaments it has.
- **Consent**: `server/tournaments-1.3.sql` (`tour_consent`). Without it on the server nobody is asked and the statistics stay empty. No answer is a no. Decks, cards, decklists, streaks and pairings of people without a yes are never written into the league (`scrub`). Private statistics travel in `hidden`, which the server gives to organizers only. Private can't become public once somebody has agreed.
- `players[].paid` of a league holds the answer, because the server has always kept that field from players.
- The poster shows more than the table only for people who agreed, and never with private statistics. Photos: `localStorage`, this phone only.
- SQL for Supabase's editor: no "select … into a variable" (see 1.2).
- **Pictures** (`server/tournaments-1.4.sql`): a tournament only carries a "face" for each player: an artwork's address at Scryfall, or `pic:<id>`. The id belongs to the account and stays when the picture changes; phones keep a picture for 12 hours. Uploading needs an account; only webp, jpeg and png in base64 get in, never an address or SVG. `host: { name, face }` in the state is the organizer. The organizer can hide a face (`tour_face` with 'hide').
