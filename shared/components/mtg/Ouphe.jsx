import React, { useCallback, useEffect, useRef, useState } from 'react';
import OupheAct, { FEET } from '@/components/mtg/OupheAct';
import OupheRage from '@/components/mtg/OupheRage';
import { OupheBody, OupheWear } from '@/components/mtg/OupheWear';
import { MOVES, PATIENCE, PAUSE, still } from '@/lib/mascot';
import { EYES as IRIS, useOupheSkin } from '@/lib/oupheSkins';
import { useOutfit } from '@/lib/wardrobe';

const IDLE = ['blink', 'blink', 'blink', 'look', 'twitch', 'blink'];
const EYES = [157.4, 237.7];

/**
 * The mascot, in parts that move. He blinks and looks around on his own, joins in
 * with ouphe(move), and hops when tapped. first: a move to start with; listen:
 * whether he reacts to the rest of the app; temper: whether poking him has consequences.
 * section: what he does in this part of the app, when it opens and when he is tapped.
 */
export default function Ouphe({ className = '', first, listen = true, idle = true, temper = false, section, ...props }) {
  const skin = useOupheSkin();
  const outfit = useOutfit();
  const [move, setMove] = useState({ name: '', n: 0 });
  const [act, setAct] = useState('');
  const timer = useRef(null);
  const make = useCallback((name) => {
    if (still() || !MOVES[name]) return;
    clearTimeout(timer.current);
    setAct('');
    setMove((old) => ({ name, n: old.n + 1 }));
    timer.current = setTimeout(() => setMove((old) => ({ name: '', n: old.n })), MOVES[name]);
  }, []);
  useEffect(() => { if (first) make(first); return () => clearTimeout(timer.current); }, [first, make]);
  const perform = useCallback(() => { if (section && !still()) { clearTimeout(timer.current); setMove((old) => ({ name: '', n: old.n })); setAct(section); } }, [section]);
  useEffect(perform, [perform]);
  useEffect(() => {
    if (!listen) return undefined;
    const react = (e) => make(e.detail);
    window.addEventListener('ouphe:move', react);
    return () => window.removeEventListener('ouphe:move', react);
  }, [listen, make]);
  const busy = useRef(false);
  busy.current = Boolean(move.name || act);
  useEffect(() => {
    if (!idle) return undefined;
    let next;
    const wait = () => { next = setTimeout(() => { if (!busy.current && !document.hidden) make(IDLE[Math.floor(Math.random() * IDLE.length)]); wait(); }, 2500 + Math.random() * 4500); };
    wait();
    return () => clearTimeout(next);
  }, [idle, make]);

  const [rage, setRage] = useState(false);
  const pokes = useRef({ n: 0, at: 0, sulks: 0 });
  const calm = useCallback(() => { pokes.current = { n: 0, at: 0, sulks: Date.now() + 8000 }; setRage(false); }, []);
  const poke = () => {
    if (act) return undefined;
    if (section) return perform();
    if (!temper || still()) return make('hop');
    const now = Date.now();
    if (now < pokes.current.sulks) return make('shake');   // not in the mood
    pokes.current.n = now - pokes.current.at < PAUSE ? pokes.current.n + 1 : 1;
    pokes.current.at = now;
    if (pokes.current.n > PATIENCE) return setRage(true);
    return make(pokes.current.n > PATIENCE - 10 ? 'shake' : 'hop');   // the last ten are a warning
  };

  const part = (name, group) => <g className={group}><image href={`${skin.path}/${name}.png`} width="400" height="355" /></g>;
  return (
    <>
    <svg viewBox={`0 ${-outfit.up} 400 ${386 + outfit.up}`} preserveAspectRatio="xMidYMax meet" aria-hidden="true" className={`ouphe ${move.name && `ouphe-${move.name}`} ${className}`} onClick={poke} {...props}>
      {/* A new key restarts the same move. */}
      <g key={move.n} className="ouphe-all" visibility={act ? 'hidden' : undefined}>
        <path d={FEET} fill="#101735" />
        {part('sparks', 'ouphe-sparks')}
        {part('ear1', 'ouphe-ear1')}
        {part('ear2', 'ouphe-ear2')}
        <OupheBody outfit={outfit} path={skin.path} />
        {EYES.map((x) => (
          <g key={x} className="ouphe-eye" style={{ transformOrigin: `${x}px 149.4px` }}>
            <circle cx={x} cy="149.4" r="24" fill="#101735" />
            <g className="ouphe-iris"><circle cx={x} cy="149.4" r="15.4" fill={IRIS} /></g>
            <g className="ouphe-coin" style={{ transformOrigin: `${x}px 149.4px` }}><circle cx={x} cy="149.4" r="18" fill="#F2B632" /><circle cx={x} cy="149.4" r="13" fill="#FBE08A" /><rect x={x - 2.5} y="141" width="5" height="17" rx="2.5" fill="#B97B12" /></g>
          </g>
        ))}
        <OupheWear outfit={outfit} />
      </g>
      {act && <OupheAct name={act} palette={skin} outfit={outfit} onDone={() => setAct('')} />}
    </svg>
    {rage && <OupheRage onDone={calm} />}
    </>
  );
}
