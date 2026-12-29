# Changes to bring into Ouphe Collector

Both apps share the Ouphe, the life counter and the rules page. What changes here in a shared file is written down here until the Collector has it too.

## 1. Names of the Ouphes with four and five colors (Tournaments 1.11)

The Ouphes with four colors had descriptions for names ("Without green"). Now they are called like the four-color groups in Magic, after the five Nephilim of Guildpact. The one with five colors is called WUBRG.

| Key (stays as it is) | Colors | Old name | New name | From |
|---|---|---|---|---|
| `without-green` | W U B R | Without green | **Yore** | Yore-Tiller Nephilim |
| `without-white` | U B R G | Without white | **Glint** | Glint-Eye Nephilim |
| `without-blue` | W B R G | Without blue | **Dune** | Dune-Brood Nephilim |
| `without-black` | W U R G | Without black | **Ink** | Ink-Treader Nephilim |
| `without-red` | W U B G | Without red | **Witch** | Witch-Maw Nephilim |
| `all-five-colors` | W U B R G | All five colors | **WUBRG** | |

- Where: `src/lib/oupheSkins.js` in the Collector, [`shared/lib/oupheSkins.js`](../shared/lib/oupheSkins.js) here. Only `name` changes.
- The names are proper names, like the guilds. They are plain strings without `t()`, the same in every language.
- The keys must stay: they are saved in people's settings, and they name the folders in `public/ouphe/skins` and Android's icons.
- The six old texts are no longer used in the files of `src/locales`.

## 2. The last cards that were looked up in the rules (Tournaments 1.11)

The rules page keeps the last 12 cards, also after the app was closed. Each can be removed, or all at once with "Clear history". In [`shared/pages/Rules.jsx`](../shared/pages/Rules.jsx): `SEEN`, `keepSeen`, `short`, `again` and `clear`, and the section "Last looked up". The Collector doesn't have it.
