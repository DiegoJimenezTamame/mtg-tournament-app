import React, { useEffect } from 'react';
import { createPortal } from 'react-dom';
import { FEET } from '@/components/mtg/OupheAct';
import { OupheHeld, OupheThing, UnderHat } from '@/components/mtg/OupheWear';
import { feedback } from '@/lib/device';
import { RAGE, rageSound } from '@/lib/mascot';
import { PICTURES } from '@/lib/pictures';
import { EYES as IRIS, useOupheSkin } from '@/lib/oupheSkins';
import { getSettings } from '@/lib/settings';
import { useOutfit } from '@/lib/wardrobe';

const EYES = [[157.4, 1], [237.7, -1]];
// Where the five cards fly: across, up, turns.
const CARDS = [[-330, -420, -700], [340, -380, 620], [-420, -60, 540], [430, -120, -580], [30, -560, 900]];
const PUFFS = [0, 1, 2, 3];

/** What happens to people who don't stop poking the Ouphe. */
export default function OupheRage({ onDone }) {
  const skin = useOupheSkin();
  const outfit = useOutfit();
  useEffect(() => {
    const { sound, vibrate } = getSettings();
    if (sound) rageSound();
    const buzz = (ms) => (vibrate ? [setTimeout(() => feedback({ sound: false, vibrate: true }), ms)] : []);
    const timers = [...buzz(1500), ...[2300, 2420, 2540, 2660, 2780, 2900].flatMap(buzz), setTimeout(onDone, RAGE)];
    return () => timers.forEach(clearTimeout);
  }, [onDone]);
  const part = (name, group) => <g className={group}><image href={`${skin.path}/${name}.png`} width="400" height="355" /></g>;
  return createPortal(
    <div aria-hidden="true" className="rage fixed inset-0 z-[130] overflow-hidden flex items-end justify-center">
      <span className="rage-red absolute -inset-6" />
      <svg viewBox="0 0 400 386" className="rage-ouphe ouphe relative w-[92vw] max-w-[460px] mb-[16vh]">
        <g className="rage-shiver">
          <g className="rage-color">
            {part('ear1', 'rage-ear1')}
            {part('ear2', 'rage-ear2')}
            <path d={FEET} fill="#101735" />
            <UnderHat outfit={outfit}>{part('body-free')}</UnderHat>{!outfit.hands && <>{part('hand1')}{part('hand2')}</>}
            {EYES.map(([x, side]) => (
              <g key={x}>
                <circle cx={x} cy="149.4" r="24" fill="#101735" />
                <g className="rage-iris" style={{ transformOrigin: `${x}px 149.4px` }}><circle cx={x} cy="149.4" r="15.4" fill={IRIS} /></g>
              </g>
            ))}
            <OupheThing thing={outfit.face} />
            <OupheThing thing={outfit.neck} />
            {EYES.map(([x, side]) => (
              <g key={x}>
                <g className="rage-iris" style={{ transformOrigin: `${x}px 149.4px` }}><circle className="rage-glare" cx={x} cy="149.4" r="15.4" fill="#FF2A1A" /></g>
                {/* The brow comes down towards the nose. */}
                <g className="rage-brow"><path d={side > 0 ? 'M112 84 L208 128 L204 146 L112 116 Z' : 'M284 84 L188 128 L192 146 L284 116 Z'} fill={skin.key === 'classic' ? '#E8501B' : skin.hair} stroke="#101735" strokeWidth="7" strokeLinejoin="round" /></g>
              </g>
            ))}
            <OupheThing thing={outfit.head} />
            <g className="rage-mouth"><path d="M158 236 Q198 212 238 236 L232 268 Q198 252 164 268 Z" fill="#101735" stroke="#101735" strokeWidth="7" strokeLinejoin="round" /><path d="M166 238 L174 254 L183 233 L191 250 L198 230 L205 250 L213 233 L222 254 L230 238 Q198 218 166 238 Z" fill="#FFF3D0" /></g>
          </g>
          {/* What he holds, until he throws it. */}
          <g className="rage-fan"><OupheHeld outfit={outfit} /></g>
          {outfit.hands && <g className="rage-color">{part('hand1')}{part('hand2')}</g>}
          {/* The vein that every angry cartoon has. */}
          <g className="rage-vein" style={{ transformOrigin: '296px 62px' }}><path d="M288 40 Q290 54 274 56 M304 40 Q302 54 318 56 M288 84 Q290 70 274 68 M304 84 Q302 70 318 68" fill="none" stroke="#D7141A" strokeWidth="8" strokeLinecap="round" /></g>
          {[[70, -1], [326, 1]].map(([x, side]) => PUFFS.map((n) => (
            <circle key={`${side}${n}`} className="rage-steam" cx={x} cy="96" r="17" fill="#FFFFFF" style={{ '--x': `${side * (70 + n * 16)}px`, '--y': `${-40 - n * 14}px`, animationDelay: `${0.9 + n * 0.32}s`, transformOrigin: `${x}px 96px` }} />
          )))}
        </g>
        {CARDS.map(([x, y, turn]) => (
          <g key={x} className="rage-card" style={{ '--x': `${x}px`, '--y': `${y}px`, '--turn': `${turn}deg` }}>{outfit.hands ? <g transform="translate(198 282) scale(0.55) translate(-199 -284)"><OupheThing thing={outfit.hands} /></g> : <image href={`${PICTURES}/back.svg`} x="168.5" y="242.5" width="59" height="79" />}</g>
        ))}
      </svg>
      <svg viewBox="0 0 300 170" className="rage-words absolute top-[9vh] w-[78vw] max-w-[380px]">
        <path d="M22 60 L6 30 L48 38 L58 8 L98 30 L136 2 L162 28 L212 6 L220 36 L268 24 L258 58 L296 78 L258 96 L270 130 L216 118 L190 164 L172 122 L112 138 L100 116 L46 130 L52 98 L8 92 Z" fill="#FFFFFF" stroke="#101735" strokeWidth="7" strokeLinejoin="round" />
        <g fill="none" stroke="#101735" strokeWidth="7" strokeLinecap="round" strokeLinejoin="round">
          <path d="M82 76 a8 8 0 1 1 -8 -8 a16 16 0 1 1 -16 16" />
          <path d="M112 54 L104 78 L122 74 L110 100" stroke="#D7141A" />
          <path d="M146 54 L140 98 M164 54 L158 98 M134 68 L170 68 M131 84 L167 84" />
          <path d="M190 58 L212 94 M212 58 L190 94 M186 76 L216 76" stroke="#D7141A" />
          <path d="M238 54 L236 80 M235 97 L235 98" />
        </g>
      </svg>
    </div>,
    document.body,
  );
}
