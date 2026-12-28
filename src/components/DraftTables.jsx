import React from 'react';
import { t } from '@/lib/i18n';
import Face from '~/components/Face';
import { faceIn } from '~/lib/faces';
import { nameIn } from '~/lib/words';

/**
 * Where seat i of n is at a long table: half of the people on each side, clockwise, and the odd one at the end.
 * As a share of the length and of the width. Upright on a phone, lying on a TV.
 */
function placeOf(i, n, lying) {
  const side = Math.max(1, Math.floor(n / 2));
  const odd = n % 2 && n > 1;
  const rows = side + (odd ? 0.8 : 0);
  if (odd && i === side) return lying ? [(side + 0.4) / rows, 0.5] : [0.5, (side + 0.4) / rows];
  const first = i < side;
  const along = ((first ? i : n - 1 - i) + 0.5) / rows;
  return lying ? [along, first ? 0.13 : 0.87] : [first ? 0.85 : 0.15, along];
}

/** The tables of a draft from above. Seats go clockwise, like the first pack. */
export default function DraftTables({ state, me, chosen, onSeat, only, width = 'min(92vw, 23rem)', height, big = false }) {
  const name = nameIn(state);
  const face = faceIn(state);
  const Seat = onSeat ? 'button' : 'div';
  return (
    <div className="flex flex-wrap justify-center gap-x-8 gap-y-6">
      {state.draft.map((ids, table) => {
        if (only && only !== table + 1) return null;
        const side = Math.max(1, Math.floor(ids.length / 2));
        const odd = ids.length % 2 && ids.length > 1;
        const rows = side + (odd ? 0.8 : 0);
        const end = odd ? `${(0.9 / rows) * 100}%` : '3%';
        return (
          <section key={table} aria-label={t('Table {0}', table + 1)} className="relative" style={{ width, height: height || `${rows * 78 + 8}px` }}>
            <div className={`absolute rounded-xl bg-card border-2 border-border grid place-items-center text-center ${big ? 'inset-y-[31%]' : 'inset-x-[31%]'}`} style={big ? { left: '3%', right: end } : { top: '3%', bottom: end }}><span><span className={`block text-muted-foreground ${big ? 'text-lg' : 'text-xs'}`}>{t('Table')}</span><b className={`title ${big ? '!text-6xl' : '!text-4xl'}`}>{table + 1}</b></span></div>
            {ids.map((id, i) => {
              const [x, y] = placeOf(i, ids.length, big);
              const lit = id === me || id === chosen;
              return (
                <Seat key={id} data-seat={`${table + 1}-${i + 1}`} aria-pressed={onSeat ? id === chosen : undefined} onClick={onSeat && (() => onSeat(id))} className={`absolute -translate-x-1/2 -translate-y-1/2 flex flex-col items-center leading-tight ${big ? 'w-36 text-lg' : 'w-[104px] text-xs'}`} style={{ left: `${x * 100}%`, top: `${y * 100}%` }}>
                  <span className="relative"><Face face={face(id)} name={name(id)} className={`${big ? 'w-14 h-14 text-2xl' : 'w-10 h-10 text-base'} ${lit ? 'ring-[3px] ring-action' : ''}`} /><b className={`absolute -left-2 -top-1 rounded-md grid place-items-center ${big ? 'w-8 h-8 text-lg' : 'w-[22px] h-[22px] text-xs'} ${lit ? 'bg-action text-action-on' : 'bg-pick text-foreground'}`}>{i + 1}</b></span>
                  <span className={`mt-1 max-w-full line-clamp-2 break-words text-center ${lit ? 'text-action font-bold' : 'font-medium'}`}>{name(id)}</span>
                </Seat>
              );
            })}
          </section>
        );
      })}
    </div>
  );
}
