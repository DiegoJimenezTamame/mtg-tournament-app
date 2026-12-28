import React, { useEffect, useRef, useState } from 'react';
import { FEET } from '@/components/mtg/OupheAct';
import { OupheWear, UnderHat } from '@/components/mtg/OupheWear';
import { still } from '@/lib/mascot';
import { EYES as IRIS, useOupheSkin } from '@/lib/oupheSkins';
import { useOutfit } from '@/lib/wardrobe';
import { drawBack, drawFront, END, layout, pose } from './magic';

const SEEN = 'ouphe_last_used';
const BREAK = 6 * 60 * 60 * 1000;
const lastUsed = () => { try { return Number(localStorage.getItem(SEEN)) || 0; } catch { return Date.now(); } };
const inUse = () => { try { localStorage.setItem(SEEN, Date.now()); } catch { /* then it isn't known */ } };
/**
 * Only when the app opens after a real break, and only at its front door: whoever scans a code goes
 * straight in. Android closes apps in the background whenever it needs room and starts them anew when
 * the user comes back, so a new start alone says nothing. What counts is when the app was last used.
 */
const wanted = () => Date.now() - lastUsed() > BREAK && /\/(index\.html)?$/.test(window.location.pathname) && /^#?\/?$/.test(window.location.hash) && !still();

/** The Ouphe calls up his orbs. What moves is in magic.js; a tap skips it. */
function Scene({ words, onDone }) {
  const skin = useOupheSkin();
  const outfit = useOutfit();
  const box = useRef(null);
  const parts = useRef({});
  const ref = (key) => (node) => { parts.current[key] = node; };
  useEffect(() => {
    const p = parts.current;
    const size = () => {
      const place = layout(box.current.clientWidth, box.current.clientHeight, outfit.up);
      const ratio = Math.min(2, window.devicePixelRatio || 1);
      for (const c of [p.back, p.front]) { c.width = place.w * ratio; c.height = place.h * ratio; c.getContext('2d').setTransform(ratio, 0, 0, ratio, 0, 0); }
      p.svg.style.cssText = `left:${place.x - 200 * place.s}px;top:${place.y - 384 * place.s}px;width:${400 * place.s}px;height:${384 * place.s}px`;
      p.title.style.top = `${place.y + 88 * place.s + 8}px`;
      return place;
    };
    let place = size();
    const again = () => { place = size(); };
    window.addEventListener('resize', again);
    const [back, front] = [p.back.getContext('2d'), p.front.getContext('2d')];
    const draw = (time) => {
      const now = pose(time);
      const turn = (key, value) => p[key].setAttribute('transform', value);
      turn('all', `translate(${now.shake.toFixed(1)} ${(-now.hop).toFixed(1)}) rotate(${now.lean.toFixed(2)} 200 384)`);
      turn('ear1', `rotate(${now.ear1.toFixed(1)} 117 143)`);
      turn('ear2', `rotate(${now.ear2.toFixed(1)} 279 143)`);
      p.eyes.innerHTML = [157.4, 237.7].map((x) => (now.open <= 0.02
        ? `<circle cx="${x}" cy="149.4" r="27" fill="#FBF3CF"/><path d="M${x - 19} 147 Q${x} 163 ${x + 19} 147" fill="none" stroke="#101735" stroke-width="9" stroke-linecap="round"/>`
        : `<circle cx="${x}" cy="149.4" r="27" fill="#FBF3CF"/><ellipse cx="${x}" cy="149.4" rx="24" ry="${24 * now.open}" fill="#101735"/><ellipse cx="${x}" cy="149.4" rx="${15.4 + 5 * now.glow}" ry="${(15.4 + 5 * now.glow) * now.open}" fill="${now.glow > 0.5 ? '#E9FFFE' : IRIS}"/>`)).join('');
      [['1', 141, 157, -14], ['2', 257, 241, 14]].forEach(([n, from, home, bend]) => {
        const [x, y, angle] = now[`hand${n}`];
        turn(`hand${n}`, `translate(${(x - home).toFixed(1)} ${(y - 314).toFixed(1)}) rotate(${angle.toFixed(1)} ${home} 314)`);
        p[`arm${n}`].childNodes.forEach((path) => path.setAttribute('d', `M${from} 262 Q${(from + x) / 2 + bend} ${(262 + y) / 2 + 18} ${x} ${y}`));
      });
      drawBack(back, place, time);
      drawFront(front, place, time);
      const shown = now.title;
      [...p.title.querySelectorAll('span')].forEach((letter, i, all) => { const k = Math.max(0, Math.min(1, shown * 2 - i / all.length)); letter.style.opacity = k; letter.style.transform = `translateY(${(1 - k) * 16}px) scale(${1.5 - 0.5 * k})`; letter.style.filter = k < 1 ? `blur(${(1 - k) * 7}px)` : ''; });
      box.current.style.opacity = now.fade;
    };
    let frame;
    let start;
    const step = (at) => {
      start ??= at;
      const time = (at - start) / 1000;
      if (time >= END) { onDone(); return; }
      draw(time);
      frame = requestAnimationFrame(step);
    };
    draw(0);
    // It waits for his pictures, but not for long.
    const pictures = [...p.svg.querySelectorAll('image')].map((x) => { const image = new Image(); image.src = x.getAttribute('href'); return image.decode().catch(() => {}); });
    let here = true;
    Promise.race([Promise.all(pictures), new Promise((done) => { setTimeout(done, 900); })]).then(() => { if (here) frame = requestAnimationFrame(step); });
    return () => { here = false; cancelAnimationFrame(frame); window.removeEventListener('resize', again); };
  }, [onDone, outfit]);
  const image = (file, key) => <g ref={ref(key)}><image href={`${skin.path}/${file}.png`} width="400" height="355" /></g>;
  const arm = (key, color) => <g ref={ref(key)} fill="none" strokeLinecap="round"><path stroke="#101735" strokeWidth="29" /><path stroke={color} strokeWidth="13" /></g>;
  return (
    <div ref={box} data-opening role="img" aria-label={words.join(' ')} onPointerDown={onDone} className="fixed inset-0 z-[200] overflow-hidden" style={{ background: '#0E0A18' }}>
      <canvas ref={ref('back')} className="absolute inset-0 w-full h-full" />
      <svg ref={ref('svg')} viewBox="0 0 400 384" className="absolute overflow-visible">
        <g ref={ref('all')}>
          <path d={FEET} fill="#101735" />
          {image('ear1', 'ear1')}{image('ear2', 'ear2')}
          <UnderHat outfit={outfit}><image href={`${skin.path}/body-free.png`} width="400" height="355" /></UnderHat>
          <g ref={ref('eyes')} />
          <OupheWear outfit={outfit} />
          {arm('arm1', skin.arms[0])}{arm('arm2', skin.arms[1])}{image('hand1', 'hand1')}{image('hand2', 'hand2')}
        </g>
      </svg>
      <canvas ref={ref('front')} className="absolute inset-0 w-full h-full pointer-events-none" />
      <p ref={ref('title')} aria-hidden="true" className="title absolute inset-x-0 px-4 text-center !text-[clamp(2.1rem,10.5vw,4.4rem)] !leading-[1.05]" style={{ color: '#FFE9B0', textShadow: '0 0 22px rgba(145,248,243,.75), 0 0 4px rgba(255,255,255,.5)' }}>{words.map((word) => <b key={word} className="block font-[inherit] whitespace-nowrap">{[...word].map((c, i) => <span key={i} className="inline-block opacity-0">{c}</span>)}</b>)}</p>
    </div>
  );
}

/** words: the name of the app, one line for each. */
export default function Opening({ words }) {
  const [on, setOn] = useState(wanted);
  const done = useRef(() => { setOn(false); });
  useEffect(() => {
    inUse();
    const timer = setInterval(() => { if (!document.hidden) inUse(); }, 30000);
    document.addEventListener('visibilitychange', inUse);
    return () => { clearInterval(timer); document.removeEventListener('visibilitychange', inUse); };
  }, []);
  return on ? <Scene words={words} onDone={done.current} /> : null;
}
