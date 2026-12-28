import React, { useEffect, useRef } from 'react';
import confetti from 'canvas-confetti';
import OuphePicture from '@/components/mtg/OuphePicture';
import { t } from '@/lib/i18n';
import { still } from '@/lib/mascot';
import { outfitOf, useOutfit } from '@/lib/wardrobe';
import Face from '~/components/Face';
import { standings } from '~/lib/engine';
import { faceIn } from '~/lib/faces';

const celebrated = new Set();
const COLORS = ['#E3A93B', '#6FD3C2', '#F4702C', '#F0E6CF', '#6B5786'];

/** Falls once for each tournament. */
function Confetti({ id }) {
  const ref = useRef(null);
  useEffect(() => {
    if (still() || celebrated.has(id)) return undefined;
    const fire = confetti.create(ref.current, { resize: true, useWorker: false });
    const timers = [0, 350, 800, 1400].map((ms, i) => setTimeout(() => { celebrated.add(id); fire({ particleCount: 70, spread: 75, startVelocity: 48, angle: i % 2 ? 120 : 60, origin: { x: i % 2 ? 1 : 0, y: 0.75 }, colors: COLORS }); }, 600 + ms));
    return () => { timers.forEach(clearTimeout); fire.reset(); };
  }, [id]);
  return <canvas ref={ref} aria-hidden="true" className="fixed inset-0 w-full h-full z-40 pointer-events-none" />;
}

/** The Ouphe as he is, with the crown of the wardrobe. */
export function Crowned({ className = '' }) {
  const { face, neck, hands } = useOutfit();
  const outfit = outfitOf({ face: face?.key, neck: neck?.key, hands: hands?.key, head: 'crown' });
  return <OuphePicture outfit={outfit} className={`winner block ${className}`} />;
}

const STEPS = [['order-2', 'h-28', 'bg-action text-action-on'], ['order-1', 'h-20', 'bg-secondary'], ['order-3', 'h-14', 'bg-card']];

/** The end: the first three, and the Ouphe with a crown on the highest step. */
export default function Podium({ state, id }) {
  const best = standings(state).slice(0, 3);
  if (!best.length) return null;
  return (
    <section className="pt-8 pb-6" aria-label={t('Podium')}>
      <Confetti id={id} />
      <div className="flex items-end justify-center gap-1.5 max-w-md mx-auto">
        {best.map((r, i) => (
          <div key={r.id} className={`flex-1 min-w-0 max-w-[9.5rem] text-center ${STEPS[i][0]}`}>
            {i === 0 && <Crowned className="w-28 mx-auto" />}
            <Face face={faceIn(state)(r.id)} name={r.player.name} className={i === 0 ? 'w-16 h-16 text-2xl mt-1 ring-4 ring-action' : 'w-12 h-12 text-lg'} />
            <p className={`leading-tight mb-2 mt-1 line-clamp-2 break-words ${i === 0 ? 'text-lg font-bold' : 'text-[15px] font-medium'}`}>{r.player.name}</p>
            <div className={`rounded-t-xl grid place-items-center title ${STEPS[i][1]} ${STEPS[i][2]}`}>{i + 1}</div>
          </div>
        ))}
      </div>
    </section>
  );
}
