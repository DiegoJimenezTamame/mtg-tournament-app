import React, { useEffect, useRef } from 'react';
import { OupheHeld, OupheWear, UnderHat } from '@/components/mtg/OupheWear';
import { poseAt, SECTION_MOVES } from '@/lib/oupheMoves';
import { EYES as IRIS } from '@/lib/oupheSkins';

export const FEET = 'M124 340H272V356C292 358 294 384 270 384H214C206 384 202 378 199 372C196 378 192 384 184 384H128C104 384 106 358 124 356Z';
const INK = '#101735';
const STAR = 'M0 -27 L8 -9 L27 -7 L13 6 L17 25 L0 15 L-17 25 L-13 6 L-27 -7 L-8 -9Z';

function eyes({ eyes: kind, look, big, on }) {
  return [157.4, 237.7].map((x, i) => {
    const lid = `<circle cx="${x}" cy="149.4" r="27" fill="#FBF3CF"/>`;
    if (kind === 'star') return `${lid}<path transform="translate(${x} 149) scale(.95)" d="${STAR}" fill="#F2B632" stroke="${INK}" stroke-width="7" stroke-linejoin="round"/>`;
    if (kind === 'wink' && i) return `${lid}<path d="M${x - 20} 154 Q${x} 134 ${x + 20} 154" fill="none" stroke="${INK}" stroke-width="9" stroke-linecap="round"/>`;
    const size = big === undefined ? 1 : 1 + 0.75 * Math.max(0, 1 - Math.abs(big - x) / 40) * on;
    return `<circle cx="${x}" cy="149.4" r="${24 * size}" fill="${INK}"/><circle cx="${x + look[0]}" cy="${149.4 + look[1]}" r="${15.4 * size}" fill="${IRIS}"/>`;
  }).join('');
}

/** Puts drawings in a group. What is there already is only moved, so that pictures don't flicker. */
function place(group, items, on) {
  group.setAttribute('opacity', Math.min(1, on * 1.6));
  while (group.childNodes.length < items.length) group.appendChild(document.createElementNS('http://www.w3.org/2000/svg', 'g'));
  [...group.childNodes].forEach((node, i) => {
    const item = items[i];
    node.setAttribute('opacity', item ? item.opacity : 0);
    if (!item) return;
    if (node.art !== item.art) { node.innerHTML = item.art; node.art = item.art; }
    node.setAttribute('transform', item.transform);
  });
}

/** The Ouphe doing something with his hands, once: a move from src/lib/oupheMoves.js. palette: one of src/lib/oupheSkins.js. outfit: from src/lib/wardrobe.js. */
export default function OupheAct({ name, onDone, palette, outfit }) {
  const parts = useRef({});
  const done = useRef(onDone);
  done.current = onDone;
  const ref = (key) => (node) => { parts.current[key] = node; };
  useEffect(() => {
    const p = parts.current;
    const turn = (key, value) => p[key].setAttribute('transform', value);
    const draw = (k) => {
      const now = poseAt(name, k);
      turn('all', `translate(0 ${-now.hop}) rotate(${now.lean} 200 384)`);
      turn('ear1', `rotate(${now.ear1} 117 143)`);
      turn('ear2', `rotate(${now.ear2} 279 143)`);
      turn('fan', `translate(199 300) scale(${Math.max(0.001, 1 - now.on)}) translate(-199 -300)`);
      p.eyes.innerHTML = eyes(now);
      [['1', 141, 157, -14], ['2', 257, 241, now.bend]].forEach(([n, from, home, bend]) => {
        const [x, y, angle] = now[`hand${n}`];
        turn(`hand${n}`, `translate(${x - home} ${y - 314}) rotate(${angle} ${home} 314)`);
        p[`arm${n}`].setAttribute('opacity', Math.min(1, now.on * 3));
        p[`arm${n}`].childNodes.forEach((path) => path.setAttribute('d', `M${from} 262 Q${(from + x) / 2 + bend} ${(262 + y) / 2 + 18} ${x} ${y}`));
      });
      place(p.behind, now.behind, now.on);
      place(p.front, now.front, now.on);
    };
    let frame;
    let start;
    const step = (time) => {
      start ??= time;
      const k = (time - start) / SECTION_MOVES[name].ms;
      if (k >= 1) { done.current(); return; }
      draw(k);
      frame = requestAnimationFrame(step);
    };
    draw(0);
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [name]);
  const image = (file, key) => <g ref={ref(key)}><image href={`${palette.path}/${file}.png`} width="400" height="355" /></g>;
  const arm = (key, color) => <g ref={ref(key)} fill="none" strokeLinecap="round"><path stroke={INK} strokeWidth="29" /><path stroke={color} strokeWidth="13" /></g>;
  return (
    <g ref={ref('all')}>
      <path d={FEET} fill={INK} />
      {image('ear1', 'ear1')}{image('ear2', 'ear2')}<g ref={ref('body')}><UnderHat outfit={outfit}><image href={`${palette.path}/body-free.png`} width="400" height="355" /></UnderHat></g>
      <g ref={ref('eyes')} />
      <OupheWear outfit={outfit} />
      <g ref={ref('fan')}><OupheHeld outfit={outfit} /></g>{arm('arm1', palette.arms[0])}{arm('arm2', palette.arms[1])}
      <g ref={ref('behind')} />
      {image('hand1', 'hand1')}{image('hand2', 'hand2')}
      <g ref={ref('front')} />
    </g>
  );
}
