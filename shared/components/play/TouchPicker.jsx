import React, { useEffect, useRef, useState } from 'react';
import { roll } from '@/lib/random';
import { t } from '@/lib/i18n';

const WAIT = 2000;

/** Everyone holds a finger on their own panel; one of them is chosen. */
export default function TouchPicker({ onPick, onClose }) {
  const [fingers, setFingers] = useState([]);   // { id, x, y }
  const [chosen, setChosen] = useState(null);
  const done = useRef(false);

  const change = (f) => { if (!done.current) setFingers(f); };
  const put = (e) => { const { pointerId: id, clientX: x, clientY: y } = e; change((all) => [...all.filter((f) => f.id !== id), { id, x, y }]); };
  const lift = (e) => { const { pointerId: id } = e; change((all) => all.filter((f) => f.id !== id)); };

  const ids = fingers.map((f) => f.id).join();
  useEffect(() => {
    if (fingers.length < 2 || done.current) return undefined;
    const timer = setTimeout(() => {
      done.current = true;
      setChosen(fingers[roll(fingers.length) - 1]);
    }, WAIT);
    return () => clearTimeout(timer);
    // Starts again whenever a finger arrives or leaves, not when one moves.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ids]);
  useEffect(() => {
    if (!chosen) return undefined;
    navigator.vibrate?.(60);
    const timer = setTimeout(() => onPick(chosen.x, chosen.y), 1200);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [chosen]);

  return (
    <div role="dialog" data-state="open" aria-label={t('Choose who starts by touch')} className="fixed inset-0 z-50 bg-black/70 touch-none select-none text-white" onPointerDown={put} onPointerMove={(e) => fingers.some((f) => f.id === e.pointerId) && put(e)} onPointerUp={lift} onPointerCancel={lift} onContextMenu={(e) => e.preventDefault()}>
      <div className="absolute inset-0 flex flex-col items-center justify-center gap-4 text-center px-8 pointer-events-none">
        <p className="text-lg font-semibold">{fingers.length < 2 ? t('Everyone, hold a finger on your own panel') : chosen ? '' : t('Keep holding')}</p>
        {fingers.length === 0 && <button onClick={onClose} onPointerDown={(e) => e.stopPropagation()} className="pointer-events-auto h-11 px-5 rounded-xl bg-white/20 font-medium">{t('Cancel')}</button>}
      </div>
      {fingers.map((f) => (
        <span key={f.id} className={`absolute w-28 h-28 -ml-14 -mt-14 rounded-full border-[6px] transition-[transform,opacity] duration-300 ${chosen ? (chosen.id === f.id ? 'border-action bg-action/50 scale-125' : 'border-white opacity-0') : 'border-white bg-white/20 animate-pulse'}`} style={{ left: f.x, top: f.y }} />
      ))}
    </div>
  );
}
