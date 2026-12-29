<div align="center">

<img src="public/icon.png" alt="Ouphe Tournaments logo: the Ouphe with a crown" width="180" />

# Ouphe Tournaments

**Run a Magic tournament from your phone. Players scan a code and install nothing.**

![Android 7+](https://img.shields.io/badge/Android-7.0%2B-0d9488?logo=android&logoColor=white)
![Any browser](https://img.shields.io/badge/players-any%20browser-0d9488)
![React 18](https://img.shields.io/badge/React-18-0d9488?logo=react&logoColor=white)
![Languages](https://img.shields.io/badge/languages-60-7c3aed)
![Price](https://img.shields.io/badge/price-free-f59e0b)
![Accounts](https://img.shields.io/badge/account-optional-f59e0b)

[Features](#features) · [Install](#install) · [An evening at the shop](#an-evening-at-the-shop) · [Development](#development) · [Project layout](#project-layout)

<br />

<img src="docs/home.webp" alt="Home, with the events near you" width="24%" />
<img src="docs/signup.webp" alt="Sign-up with a QR code" width="24%" />
<img src="docs/draft.webp" alt="The seats of a draft table" width="24%" />
<img src="docs/standings.webp" alt="Standings with all tiebreakers" width="24%" />

</div>

---

Ouphe Tournaments is an Android app and a web page for Magic: The Gathering tournaments, at a shop or at home. The organizer pairs the rounds, and everybody sees their table, the clock and the standings on their own phone. It is the sibling of Ouphe Collector and shares its look and its Ouphe.

> [!NOTE]
> The players' page is live at **[diegojimeneztamame.github.io/mtg-tournament-app](https://diegojimeneztamame.github.io/mtg-tournament-app/)**. The app is not on Google Play; see [Install](#install).

## Features

### ✨ Play or organize

<table>
<tr>
<td width="34%"><img src="docs/opening.webp" alt="The opening: the Ouphe calls up his orbs" /></td>
<td valign="top">

- **Play**: join a tournament, your matches, events and shops near you, and your history.
- **Organize**: make tournaments, pair the rounds, and keep the clock and the standings.
- The app opens with the side you used last, and you switch with a tap. Rules and the life counter are in both.
- An opening with the Ouphe and his orbs. It plays when you open the app after a break, not when you come back to it. A tap skips it, and whoever scans a code goes straight in. Other Ouphe apps can use it too: [src/opening](src/opening/README.md).

</td>
</tr>
</table>

### 👤 One account for every Ouphe app

<table>
<tr>
<td valign="top">

Optional, and the same login as in Ouphe Collector. With it:

- Your tournaments open on every phone.
- Your places, results and decklists stay in your history, also after the tournament is gone.
- You hand in a deck from Ouphe Collector with two taps.

The person at the top of every main screen opens your **profile**: your name, your picture, your results, logging in and out, a new password, and deleting the account.

Your **picture** can be any Magic artwork, or a photo or logo of your own. It stands next to your name in pairings, standings, draft tables, leagues and on the TV, and it is on your side of the life counter. A shop puts in its logo, and players see who organizes: on the join page, the invitation, the TV, the league and the poster.

Without an account, everything else works the same; only uploading a picture needs one.

</td>
<td width="34%"><img src="docs/profile.webp" alt="The profile" /></td>
<td width="34%"><img src="docs/played.webp" alt="The history of a player" /></td>
</tr>
</table>

### 🏆 Tournaments

<table>
<tr>
<td width="34%"><img src="docs/new.webp" alt="Making a new tournament" /></td>
<td valign="top">

- **Constructed** in the format you choose, **draft or cube**, **sealed**, **Two-Headed Giant**, and **Commander tables** of four or three.
- **Swiss**, **Swiss and playoffs**, or **knockout**.
- Automatic number of rounds, or the one you choose. One game, best of three or best of five.
- **Magic's tiebreakers** (OMW, GW, OGW), all in one table with points and records. No rematches while there is another way.
- An uneven number? One person a round gets the **bye**, a 2–0 win, and never the same person twice while there is another way.
- Late arrivals, drops, and people who come back.
- Up to 500 players.
- Note the entry fee and mark who has paid. The app itself handles no money.

</td>
</tr>
</table>

### 🥇 Leagues

<table>
<tr>
<td width="34%"><img src="docs/league-table.webp" alt="The table of a league" /></td>
<td valign="top">

Several events, one table. Players, results and decklists stay from one event to the next.

- A season of a month, three months, half a year, a year, your own dates, or no end. At the end, start the next one with the same people.
- **Calendar**: plan every week, every two weeks or every month in one go. Move a date, move the later ones with it, or call it off.
- **Points** for taking part, wins, draws and the first places, as you like. Count every event, or only the best few of each player.
- A **final** with the best of the table, seeded.
- Everybody sees the table and the results of each event with a link or a code.

</td>
</tr>
</table>

<table>
<tr>
<td valign="top">

- **Statistics**: best players, decks, decklists and cards, and the records of the league. The organizer can keep them private.
- Players are **asked** when they join. Whoever says no plays like everybody else and only stands in the table. Everybody can change their mind later.
- **Poster** of the best eight on an A4 page, with their stats, and photos from the camera or the phone. Print it or send it.
- **Files**: save a league or a tournament as a copy that anybody can open, also without a connection, or as a backup that brings it back on another phone or after deleting it.

</td>
<td width="34%"><img src="docs/league-cards.webp" alt="The best cards of a league" /></td>
<td width="34%"><img src="docs/poster.webp" alt="The poster of the best" /></td>
</tr>
</table>

### 📈 My results

<table>
<tr>
<td width="34%"><img src="docs/results.webp" alt="The results of a player" /></td>
<td valign="top">

With an account, your profile opens everything you have played:

- By year and by format: record, matches won, top 8 finishes, and how each of your decks does.
- Every event with your place, your rounds and your decklist.
- Add tournaments you played somewhere else.
- The leagues you play in.

</td>
</tr>
</table>

### 💌 Invitations

<table>
<tr>
<td valign="top">

- Send a tournament by WhatsApp or any other app: a **picture** with the name, the date, the QR code and the letters, and the link beside it.
- The link opens the tournament and asks right away: **Join tournament**.
- **Invite a friend** in Settings: a link and QR code to a page with the download, the browser version and the way to an account, in 11 languages.

</td>
<td width="34%"><img src="docs/invitation.webp" alt="An invitation" /></td>
</tr>
</table>

### 🔔 Notifications

Everybody hears only what concerns them, and can switch off each kind in the settings.

| Players | Organizers |
|---|---|
| Table and opponent of a new round, a bye, a changed table | Somebody joined or dropped out |
| Draft seat, missing decklist | A table calls, or doesn't agree on a result |
| The clock starts, stops, five minutes left, time out and extra turns, extra time for their table | Five minutes left, time out, and how many still play |
| A result to confirm, a disagreement, what the organizer decided, the organizer saw the call | Decklists handed in, and when all are in |
| Final standings | All results are in: pair the next round |
| A date of the league moved or called off | |

In the Android app they also arrive with the screen off, while a tournament is going on. In a browser they arrive while the page is open. News about the dates of a league also reaches the Android app while it is closed, within a few hours.

### 🪑 Draft seats

<table>
<tr>
<td valign="top">

- Draws the draft tables before round 1, and **shuffles the seats** as often as you like. Everybody sees their seat and their neighbors on their own phone, and the TV shows the tables.
- Tap two people to change their places, choose the number of tables, or seat the ones who arrive late.
- In the first round you play the person farthest from you.

</td>
<td width="34%"><img src="docs/player-draft.webp" alt="A player's seat in the draft" /></td>
</tr>
</table>

### 📜 Decklists

<table>
<tr>
<td width="34%"><img src="docs/decklist.webp" alt="A decklist that was handed in" /></td>
<td valign="top">

- One switch, and **Decklist required** stands next to the code, on the link and on the TV.
- Players search the cards one by one, or paste a list from Arena, MTGO, Moxfield or Ouphe Collector. The cards come from Scryfall.
- The list is checked against the format: number of cards, copies, banned cards.
- Only the organizer and the player can read it. After the first round starts, only the organizer can change it.
- The organizer sees who is missing, and can write a list for somebody.

</td>
</tr>
</table>

### 📍 Events and shops near you

<table>
<tr>
<td valign="top">

- Home shows the Magic events around you, by day, with filters for the type of event and the format. Another tab shows the shops, nearest first.
- In Europe there is also a link to the event calendar of [Unity League](https://unityleague.gg/events/).
- Allow the location or write your ZIP or postcode, and choose how far: 5 to 160 km.

</td>
<td width="34%"><img src="docs/near-shops.webp" alt="Shops near you" /></td>
</tr>
</table>

> [!IMPORTANT]
> This comes from Wizards' Store & Event Locator. Wizards offers no official way for other apps to read it, so it can stop working one day. In a browser there is a link to the locator instead.

### ⚖️ Rules and life counter

<table>
<tr>
<td width="34%"><img src="docs/life.webp" alt="The life counter" /></td>
<td valign="top">

- **Rules**, as in Ouphe Collector: what a card does in plain words, its official rulings, the complete rules, and the tournament rules and penalties for judges.
- **Life counter**, as in Ouphe Collector: for one against one, teams and Commander, with commander damage. From a match it opens with the right names and life.
- **Coin and dice** thrown in 3D: a coin with the Ouphe on it and any die, also to see who goes first ([pictures](docs/throws.webp), [src/throws](src/throws/README.md)).

</td>
</tr>
</table>

### 📱 For the players

<table>
<tr>
<td valign="top">

- Scan the QR code with the camera, write a name, done. **No app and no account.**
- The table and the opponent in big, with a sound when a new round starts.
- **Results with one tap.** The opponent confirms, or says no and the organizer decides.
- **Call the organizer** to the table.
- Pairings, standings and the clock at any moment.
- Whoever is already on the organizer's list just taps their name.

</td>
<td width="34%"><img src="docs/player-confirm.webp" alt="A player confirms a result" /></td>
</tr>
</table>

### 🧑‍⚖️ For the organizer

<table>
<tr>
<td width="34%"><img src="docs/dispute.webp" alt="Two players don't agree on a result" /></td>
<td valign="top">

- **One big button** that always does the next step.
- **Table numbers** on every pairing, and a search by name or table when there are many.
- Calls and disagreements come first in the list.
- **Clock** with pause and more minutes, and extra time for a single table.
- Swap two players, pair a round again, or undo it.
- **A second organizer** can help from another phone, both at the same time.
- **Works without signal.** The phone keeps everything and sends it when the connection is back.
- Share pairings and standings as text.

</td>
</tr>
</table>

### 📺 On a TV

Type `diegojimeneztamame.github.io/mtg-tournament-app/tv` in the browser of the TV or computer, then the code of the tournament. Or open the link under **More → Show it on a TV**. It shows the code to join, then clock and pairings by name, then standings. Long lists turn their pages alone. If the browser of your TV is too old and stays white, mirror the phone or connect a computer.

<img src="docs/tv.webp" alt="Pairings and clock on a TV" width="100%" />

### ⚔️ Commander

<table>
<tr>
<td valign="top">

- Tables of four, or three when it doesn't add up.
- Mixes people who haven't played together yet, and shares out who goes first.
- You choose the points for a win and for a draw.
- Optional final for the best four or sixteen.

</td>
<td width="34%"><img src="docs/pods-1.webp" alt="Commander tables in the teal look" /></td>
</tr>
</table>

### 👺 The Ouphe

He stands on every page, does something different in each one and wears a crown on the podium. His 40 palettes and his wardrobe come from Ouphe Collector. In the app, the palette also changes the icon.

### 🎨 Looks and 🌍 languages

<img src="docs/offline.webp" alt="Plum and gold" width="24%" /> <img src="docs/pod-match.webp" alt="Teal workbench" width="24%" /> <img src="docs/knockout.webp" alt="Old card frame with the font of old Magic cards" width="24%" /> <img src="docs/ouphe.webp" alt="The wardrobe of the Ouphe" width="24%" />

Four looks and three fonts in any combination. English by default, and also Spanish, French, German, Italian, Portuguese, Japanese, Korean, Russian, and Simplified and Traditional Chinese. The Android app has 49 more, translated on the phone itself by Google, as in Ouphe Collector.

### 🔒 Privacy

- The server holds only the name, deck, decklist and results that people write for a tournament.
- The statistics of a league only use the decks, cards and records of players who agreed. The organizer's phone gets the answers, nobody else. Photos for the poster never leave the organizer's phone.
- **Who sees what** is the organizer's choice for each league: player statistics, decks, decklists, card statistics and the poster, each for everybody, the players of the league or only organizers, right away or later, with or without names. What somebody may not see never reaches his phone. Once a player agreed, the rules can only become stricter.
- An account keeps your name, the picture you chose, your email address, a scrambled password, which tournaments are yours and what you played, without the names of the others. Deleting it, here or in Ouphe Collector, removes everything in both apps.
- Your location never reaches that server. Only OpenStreetMap (for the postcode) and Wizards' locator are asked about the area, and the place you choose stays on your phone.
- Players never see who has paid, and see the names of the others' decks only at the end, and never their decklists.
- Everything goes when the organizer deletes the tournament. Tournaments without changes for 120 days are cleaned up too.

## Install

**Organizers with Android**

1. Download **[OupheTournaments.apk](https://github.com/DiegoJimenezTamame/mtg-tournament-app/raw/apk/OupheTournaments.apk)**, always the newest version.
2. Open it on the phone and allow the installation when Android asks.

Updates install over the old version and keep your tournaments, so don't uninstall it first. Android 7.0 or newer is required.

**Organizers with an iPhone or a computer**: the [web page](https://diegojimeneztamame.github.io/mtg-tournament-app/) does the same.

**Players**: nothing to install.

## An evening at the shop

1. Make a tournament, say whether a decklist is required, and show the QR code, on the phone or on the TV.
2. People scan it. Add by hand whoever has no phone.
3. For a draft, **seat the draft** first.
4. **Pair the first round**, let them sit down, **start the clock**.
5. Results arrive by themselves. When the last one is in, the button offers the next round.
6. Finish: podium, crown and confetti on every phone.

## Development

### Built with

| Part | Technology |
|---|---|
| Interface | React 18, Vite, Tailwind CSS, Lucide icons, shared with Ouphe Collector |
| Android shell | Capacitor 8 |
| Pairings | Maximum weight matching ([edmonds-blossom](https://www.npmjs.com/package/edmonds-blossom-fixed)) |
| Server | Supabase (Postgres functions; nobody reaches the tables directly) |
| Players' page | GitHub Pages |
| Cards and rulings | [Scryfall](https://scryfall.com/docs/api) |
| Events and shops | Wizards' Store & Event Locator (unofficial) |
| Postcodes | [Nominatim](https://nominatim.org), OpenStreetMap |

Phones ask for news every few seconds instead of keeping a line open, so the limit on live connections doesn't apply.

### Run it in a browser

```bash
git clone https://github.com/DiegoJimenezTamame/mtg-tournament-app.git
cd mtg-tournament-app
npm install
npm run dev
```

### Build the Android app

You need Node 22, JDK 21 and the Android SDK:

```bash
npm run android
cd android && ./gradlew assembleRelease
```

> [!NOTE]
> The key that signs the real app is not in this repository. An app you build yourself is signed with a test key, so remove the real one before installing it.

### Your own server

Run `server/tournaments.sql` and then `-1.1.sql`, `-1.2.sql`, `-1.3.sql` and `-1.4.sql`, in this order, in a Supabase project, and put its address and publishable key in `shared/lib/cloudConfig.js`.

### Tests

GitHub Actions runs the first line on every push, builds the page and the app, and publishes the page.

```bash
npm test                                             # translations, who hears what, and 930 whole tournaments with random results
sh test/database.sh && node test/database.mjs        # the server, on a local copy
node test/server.mjs 5555 & python3 test/phones.py   # an evening with many phones at once
```

## Project layout

```text
src/pages/        One file per screen
src/pages/run/    The organizer's four tabs
src/components/   Clock, matches, standings, draft tables, QR code
src/locales/      Translations
src/opening/      The opening, ready to copy into other Ouphe apps
src/throws/       Coin and dice in 3D, the same folder as in Ouphe Collector
src/stand/        Small stand-ins for parts of Ouphe Collector this app doesn't need
shared/           Look, panels, rules, life counter and the Ouphe, from Ouphe Collector
server/           Tables and functions of the server
android/          The Android app; tools/make.py makes icons and manifest
test/             Tests
```

<details>
<summary><b>What is in <code>src/lib</code></b></summary>

| File | Job |
|---|---|
| `engine.js` | The rules: pairings, standings, tiebreakers, playoffs, tables of four, clock, and joining the changes of two phones |
| `store.js` | The organizer's tournaments on the phone, and the exchange with the server |
| `live.js` | A tournament as players and the TV see it; the signal when time is up |
| `api.js` | Calls to the server, codes and links |
| `decks.js` | Decklists: Scryfall, pasted lists, checks for the format |
| `account.js` | The Ouphe account: linking tournaments, opening them on other phones, leaving |
| `history.js` | What a player keeps of a tournament |
| `league.js` | Leagues: points, table, statistics, consent, seasons and the calendar |
| `leagues.js` | Puts the events of this phone into their league, and keeps a player's answer |
| `leagueNews.js` | Tells players about changed dates; with the app closed `LeagueJob.java` does |
| `faces.js` | Pictures of players and organizers: what travels, what is fetched, making an uploaded one small |
| `invite.js`, `poster.js` | Draw the invitation and the poster |
| `cloudDecks.js` | Reads the decks of Ouphe Collector |
| `side.js` | Play or organize |
| `news.js` | Who has to hear what: the difference between a tournament before and now |
| `watch.js` | Follows what is going on, words the news, and shows them |
| `near.js` | Places, events and shops |
| `life.js` | Opens the Collector's life counter for a match |
| `words.js` | How rounds, results and records are written |
| `send.js` | Sharing |
| `i18n.js` | The app's language |

</details>

Notes for whoever continues: [NOTES.md](NOTES.md). The first version of this project, from 2025, is on the branch [`old-version`](../../tree/old-version).

## Credits

Card data and rulings: [Scryfall](https://scryfall.com). Postcodes: © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright). Events and shops: Wizards' Store & Event Locator.

Made by **[Diego Jimenez Tamame](https://github.com/DiegoJimenezTamame)**.

<sub>Ouphe Tournaments is unofficial Fan Content permitted under the Fan Content Policy. Not approved/endorsed by Wizards. Portions of the materials used are property of Wizards of the Coast. ©Wizards of the Coast LLC.</sub>
