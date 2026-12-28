# The opening of the Ouphe apps

The Ouphe wakes a circle of runes, five orbs rise and spin around him, his eyes light up, he floats, the orbs melt together above his hands and burst, and the name of the app appears. 5.3 seconds, a tap skips it. He wears the user's own palette and wardrobe.

**To use it in another Ouphe app** (Ouphe Collector, for instance), copy this whole folder into `src/` and put this at the end of `App`, outside the router's pages:

```jsx
import Opening from '@/opening/Opening';

<Opening words={['Ouphe', 'Collector']} />
```

| File | What it is |
|---|---|
| `Opening.jsx` | The screen: the Ouphe himself (SVG), two canvases for the light behind and in front of him, and the title |
| `magic.js` | Everything that moves, as a function of the time in seconds. No dependencies |

- There are no picture files here. The Ouphe comes from `public/ouphe/skins`, as everywhere else; circle, runes, orbs and light are drawn by the code.
- It needs only files that Ouphe Collector has: `@/components/mtg/OupheAct` (`FEET`), `@/components/mtg/OupheWear`, `@/lib/mascot` (`still`), `@/lib/oupheSkins`, `@/lib/wardrobe`, and the CSS class `title`.
- It shows when the app is opened after a break of 6 hours (`BREAK`), never when somebody comes back to it from the background, also if Android had closed it meanwhile. Only at the front door (`/` or `#/`), and never when animations are off in the settings or in the phone. This is decided in `wanted()`.
- To change it: the times are in `pose()` and `orb()`, the moment of the burst is `BURST`, the length is `END`.
