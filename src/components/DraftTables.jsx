import React from 'react';
import { t } from '@/lib/i18n';
import { nameIn } from '~/lib/words';

/** The tables of a draft from above. Seats go clockwise, like the first pack. */
export default function DraftTables({ state, me, chosen, onSeat, only, size = 'min(92vw, 23rem)', big = false }) {
  const name = nameIn(state);
  const Seat = onSeat ? 'button' : 'div';
  return (
    <div className="flex flex-wrap justify-center gap-x-8 gap-y-4">
      {state.draft.map((ids, table) => (only && only !== table + 1 ? null : (
        <section key={table} aria-label={t('Table {0}', table + 1)} className="relative aspect-square" style={{ width: size }}>
          <div className="absolute inset-[25%] rounded-full bg-card border-2 border-border grid place-items-center text-center"><span><span className={`block text-muted-foreground ${big ? 'text-lg' : 'text-xs'}`}>{t('Table')}</span><b className={`title ${big ? '!text-6xl' : '!text-4xl'}`}>{table + 1}</b></span></div>
          {ids.map((id, i) => {
            const angle = (i / ids.length) * 2 * Math.PI - Math.PI / 2;
            const lit = id === me || id === chosen;
            return (
              <Seat key={id} data-seat={`${table + 1}-${i + 1}`} aria-pressed={onSeat ? id === chosen : undefined} onClick={onSeat && (() => onSeat(id))} className={`absolute -translate-x-1/2 -translate-y-1/2 flex flex-col items-center leading-tight ${big ? 'w-40 text-lg' : 'w-[86px] text-xs'}`} style={{ left: `${50 + Math.cos(angle) * 38}%`, top: `${50 + Math.sin(angle) * 41}%` }}>
                <span className={`rounded-full grid place-items-center font-bold ${big ? 'w-11 h-11 text-xl' : 'w-9 h-9 text-sm'} ${lit ? 'bg-action text-action-on' : 'bg-pick text-foreground'}`}>{i + 1}</span>
                <span className={`mt-0.5 max-w-full line-clamp-2 break-words text-center ${lit ? 'text-action font-bold' : 'font-medium'}`}>{name(id)}</span>
              </Seat>
            );
          })}
        </section>
      )))}
    </div>
  );
}
