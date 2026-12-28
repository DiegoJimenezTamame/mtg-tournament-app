import React, { useState } from 'react';
import { Check, CheckCheck, Crown, Hand, TriangleAlert } from 'lucide-react';
import { t } from '@/lib/i18n';
import { disputed, isBye, isPod, winner } from '~/lib/engine';
import Face from '~/components/Face';
import { field } from '~/components/Page';
import { faceIn } from '~/lib/faces';
import { nameIn, scoreText } from '~/lib/words';

export function MatchRow({ m, name, face, onClick, mine }) {
  const w = m.res ? winner(m) : null;
  const Tag = onClick ? 'button' : 'div';
  const sure = m.res && (m.res.by === 'org' || m.res.ok?.length);
  return (
    <Tag onClick={onClick} data-match={m.id} className={`w-full min-h-[66px] py-2 flex items-center gap-3.5 text-left border-b border-border/60 last:border-b-0 ${mine ? 'text-action' : ''}`}>
      <span className="flex-shrink-0 w-11 text-center">
        {!isBye(m) && <span className="block mb-1 text-[11px] leading-none text-muted-foreground truncate">{t('Table')}</span>}
        <span className="table-card">{isBye(m) ? '–' : m.table}</span>
      </span>
      <span className="flex-1 min-w-0 leading-snug">
        {m.p.map((id, i) => <span key={id} className={`flex items-center gap-1.5 text-[15px] ${m.res && w >= 0 && w !== i ? 'text-muted-foreground' : 'font-medium'} ${i ? 'mt-1' : ''}`}><Face face={face(id)} name={name(id)} className="w-6 h-6 text-[11px]" /><span className="truncate">{name(id)}</span>{isPod(m) && w === i && <Crown size={14} className="text-action flex-shrink-0" />}</span>)}
        {isBye(m) && <span className="block text-xs text-muted-foreground">{t('Bye')}</span>}
        {m.extra > 0 && !m.res && <span className="block text-xs text-action">{t('+{0} minutes', m.extra)}</span>}
        {m.call && <span className="flex items-center gap-1.5 text-xs text-bad font-medium"><Hand size={13} /> {t('{0} is calling', name(m.call.by))}</span>}
        {disputed(m) && <span className="flex items-center gap-1.5 text-xs text-bad font-medium"><TriangleAlert size={13} /> {t('They don\'t agree on the result')}</span>}
      </span>
      {isBye(m) && <span className="flex-shrink-0 text-base font-bold tabular-nums text-muted-foreground pr-[22px]">{scoreText(m)}</span>}
      {m.res && <span className="flex items-center gap-1.5 flex-shrink-0 text-base font-bold tabular-nums">{scoreText(m)}{!disputed(m) && (sure ? <CheckCheck size={16} className="text-good" /> : <Check size={16} className="text-muted-foreground" />)}</span>}
    </Tag>
  );
}

/** The matches of a round. In a big one, names can be searched. */
export default function Matches({ state, round, onPick, me, unfinishedFirst = false }) {
  const [query, setQuery] = useState('');
  const name = nameIn(state);
  const face = faceIn(state);
  const wanted = query.trim().toLowerCase();
  let list = round.matches.filter((m) => !wanted || String(m.table) === wanted || m.p.some((id) => name(id).toLowerCase().includes(wanted)));
  if (unfinishedFirst) { const rank = (m) => (m.call || disputed(m) ? 0 : isBye(m) ? 3 : m.res ? 2 : 1); list = [...list].sort((a, b) => rank(a) - rank(b)); }
  return (
    <>
      {round.matches.length > 12 && <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder={t('Name or table')} aria-label={t('Name or table')} className={`${field} mb-2`} />}
      {list.map((m) => <MatchRow key={m.id} m={m} name={name} face={face} mine={me && m.p.includes(me)} onClick={onPick && !isBye(m) ? () => onPick(m.id) : undefined} />)}
    </>
  );
}
