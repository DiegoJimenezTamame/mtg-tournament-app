import React, { useMemo } from 'react';
import { t } from '@/lib/i18n';
import Face from '~/components/Face';
import { isPods, standings } from '~/lib/engine';
import { faceIn } from '~/lib/faces';
import { percent, recordText } from '~/lib/words';

/** Everything that decides the order, as a table. Place and name stay where they are when the rest is moved sideways. */
export default function Standings({ state, me }) {
  const face = faceIn(state);
  const list = useMemo(() => standings(state), [state]);
  const pods = isPods(state);
  const byes = list.some((r) => r.byes);
  const columns = [
    [t('Points'), (r) => <b className="text-base">{r.points}</b>],
    [t('Record'), recordText],
    ['OMW', (r) => percent(r.omw)],
    ...(pods ? [] : [['GW', (r) => percent(r.gw)], ['OGW', (r) => percent(r.ogw)]]),
    ...(byes ? [[t('Byes'), (r) => r.byes || '–']] : []),
  ];
  const line = 'border-b border-border/60';
  return (
    <>
      <div className="overflow-x-auto overscroll-x-contain" tabIndex={0} role="region" aria-label={t('Standings')}>
        <table className="min-w-full border-separate border-spacing-0 text-sm tabular-nums whitespace-nowrap">
          <thead>
            <tr className="text-xs text-muted-foreground">
              <th scope="col" className={`sticky left-0 z-10 bg-background pr-2 py-2 text-left font-medium ${line}`}><span className="inline-block w-7 mr-2 text-center">#</span>{t('Player')}</th>
              {columns.map(([title]) => <th key={title} scope="col" className={`px-2.5 py-2 text-right font-medium ${line}`}>{title}</th>)}
            </tr>
          </thead>
          <tbody>
            {list.map((r) => {
              const small = [state.status === 'done' && r.player.deck, r.player.out != null && t('Dropped')].filter(Boolean).join(' · ');
              const away = r.player.out != null && state.status !== 'done';
              return (
                <tr key={r.id} className={r.id === me ? 'text-action' : ''}>
                  <th scope="row" className={`sticky left-0 z-10 bg-background pr-2 h-12 py-1.5 text-left font-medium ${line}`}>
                    <span className={`flex items-center gap-2 ${away ? 'opacity-60' : ''}`}>
                      <span className="w-7 text-center text-base font-bold flex-shrink-0">{r.place}</span>
                      <Face face={face(r.id)} name={r.player.name} className="w-8 h-8 text-sm" />
                      <span className="min-w-0 max-w-[30vw] sm:max-w-xs"><span className="block text-[15px] truncate">{r.player.name}</span>{small && <span className="block text-[11px] font-normal text-muted-foreground truncate">{small}</span>}</span>
                    </span>
                  </th>
                  {columns.map(([title, value]) => <td key={title} className={`px-2.5 text-right ${line} ${away ? 'opacity-60' : ''}`}>{value(r)}</td>)}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <p className="mt-4 text-xs text-muted-foreground">{pods ? t('After points: OMW, how well your opponents did (%).') : t('After points: OMW, how well your opponents did; GW, games you won; OGW, games your opponents won (%).')}</p>
    </>
  );
}
