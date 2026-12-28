import React, { useEffect, useRef } from 'react';
import Ouphe from '@/components/mtg/Ouphe';
import { t } from '@/lib/i18n';
import { still } from '@/lib/mascot';
import { orbit, orbsOf } from '@/lib/orbs';
import { useOupheSkin } from '@/lib/oupheSkins';
import { useOutfit } from '@/lib/wardrobe';

const WIDTH = 176;
const TURN = 3600;   // ms

/** The orbs that are in front of him, or those behind him. */
function Orbs({ front }) {
  const ref = useRef(null);
  const skin = useOupheSkin();
  const orbs = orbsOf(skin);
  const { up } = useOutfit();
  useEffect(() => {
    // The browser moves them by itself, so they don't stutter while the page is busy loading.
    const moves = [...ref.current.children].map((orb, i) => {
      const move = orb.animate(orbit(i, ref.current.children.length, WIDTH, front), { duration: TURN, iterations: Infinity });
      if (still()) move.pause();
      return move;
    });
    return () => moves.forEach((move) => move.cancel());
  }, [front, skin]);
  return (
    <span ref={ref} className="absolute inset-0" style={{ top: (up * WIDTH) / 400 }}>
      {orbs.map((art, i) => <span key={`${skin.key}${i}`} className="absolute left-0 top-0 w-[27px] h-[27px]" dangerouslySetInnerHTML={{ __html: art }} />)}
    </span>
  );
}

/** Fills a screen while its data arrives: the Ouphe with the orbs of his palette. Only appears when that takes a moment. */
export default function LoadingOuphe({ text = t('Loading...') }) {
  return (
    <div role="status" className="loading flex flex-col items-center justify-center min-h-[60vh] px-6 text-center">
      <span aria-hidden="true" className="loading-ouphe relative block" style={{ width: WIDTH }}>
        <Orbs front={false} />
        <Ouphe className="relative block w-full" listen={false} idle={false} />
        <Orbs front />
      </span>
      <p className="mt-7 text-sm text-muted-foreground">{text}</p>
    </div>
  );
}
