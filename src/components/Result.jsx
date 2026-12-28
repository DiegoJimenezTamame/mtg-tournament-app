import React from 'react';
import { t } from '@/lib/i18n';
import { isPod } from '~/lib/engine';

const choice = 'min-h-[52px] rounded-xl text-lg font-bold tabular-nums transition-colors';
const color = (on) => (on ? 'bg-pick text-foreground ring-2 ring-action' : 'bg-secondary active:bg-accent');

/** All the results a match can have, each one tap away. me: the seat that is written first, as "I". */
export default function Result({ match, cut, bestOf, name, me = -1, onPick, disabled }) {
  const { res } = match;
  if (isPod(match)) {
    return (
      <div className="grid gap-2">
        <p className="text-sm text-muted-foreground">{t('Who won?')}</p>
        {match.p.map((id, i) => <button key={id} disabled={disabled} onClick={() => onPick({ w: i })} className={`${choice} !text-base px-4 text-left truncate ${color(res?.w === i)}`}>{i === me ? t('I won') : name(id)}</button>)}
        {!cut && <button disabled={disabled} onClick={() => onPick({ w: -1 })} className={`${choice} !text-base ${color(res?.w === -1)}`}>{t('Draw')}</button>}
      </div>
    );
  }
  const need = Math.ceil(bestOf / 2);
  const wins = Array.from({ length: need }, (_, lost) => [need, lost]);
  if (need > 1) wins.push([1, 0]);   // time ran out during the second game
  const first = me === 1 ? 1 : 0;
  const is = (g, d = 0) => Boolean(res) && res.g[0] === g[0] && res.g[1] === g[1] && (res.d || 0) === d;
  const pick = (g, d = 0) => onPick({ g, d });
  const column = (seat) => (
    <div className="flex-1 min-w-0 grid gap-2 content-start">
      <p className="text-sm font-medium truncate text-center">{me < 0 ? name(match.p[seat]) : seat === me ? t('I won') : t('I lost')}</p>
      {wins.map(([a, b]) => {
        const g = seat === 0 ? [a, b] : [b, a];
        const said = seat === first ? `${a}–${b}` : `${b}–${a}`;
        return <button key={said} disabled={disabled} aria-label={`${name(match.p[seat])} ${a}–${b}`} onClick={() => pick(g)} className={`${choice} ${color(is(g))}`}>{said}</button>;
      })}
    </div>
  );
  return (
    <div>
      <div className="flex gap-2">{column(first)}{column(1 - first)}</div>
      {!cut && (
        <div className="flex gap-2 mt-2">
          {need > 1 && <button disabled={disabled} onClick={() => pick([1, 1])} className={`${choice} flex-1 !text-base ${color(is([1, 1]))}`}>{t('Draw')} 1–1</button>}
          <button disabled={disabled} onClick={() => pick([0, 0], 1)} className={`${choice} flex-1 !text-base ${color(is([0, 0], 1))}`}>{t('Draw')}{need > 1 ? ' 0–0' : ''}</button>
        </div>
      )}
    </div>
  );
}
