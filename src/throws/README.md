# Coin and dice

A coin with the Ouphe on it and seven dice, thrown in 3D on a canvas. This folder needs nothing from the app except React, and comes from Ouphe Collector, which has the same one: change both together. All drawings are our own. [How it looks](../../docs/throws.webp).

| File | What it is |
|---|---|
| `Throw.jsx` | The component: throws, bounces, lands |
| `dice.js` | The dice: d4, d6, d8, d10, d12 and d20, worked out from their sides and drawn at any angle. No pictures |
| `coin-heads.webp`, `coin-tails.webp` | The two sides, 384 × 384, transparent: the Ouphe, and the sign on the back of his cards |
| `coin.py` | Draws those two again: `python3 src/throws/coin.py` |

```jsx
import Throw, { hundred } from '@/throws/Throw';

const [things, setThings] = useState(null);
// Chance is decided by you, before the throw. Use crypto.getRandomValues, see shared/lib/random.js.
setThings([{ kind: 'coin', heads: true, words: [t('Heads'), t('Tails')] }]);
setThings([{ sides: 20, value: 17 }, { sides: 6, value: 3 }]);
setThings(hundred(54));                                   // d100: tens and ones

{things && <Throw things={things} animate={!still()} onLand={showResult} className="w-full h-52" />}
```

- A new list is a new throw. Keep the list in state or `useMemo`: a list made anew on every render never lands.
- `words` go on a ribbon on the coin, in any language, and turn with it. Without them the coin is bare.
- `label: (value) => '…'` puts something else on the sides, like the planar die in `CardPile.jsx`.
- Other numbers of sides borrow the next bigger body. A 20 on a d20 turns gold.
- `room` (0 to 1): how much of the height, from the top, is for landing, when text stands below. `most`: the biggest radius in pixels. `wait`: ms between one and the next. `animate={false}` shows the result at once.
- The canvas is hidden from screen readers, so say the result in text, in `onLand`.

Used in `DicePanel.jsx`, `Seat.jsx` (who goes first) and `CardPile.jsx` in `shared/components/play`.
