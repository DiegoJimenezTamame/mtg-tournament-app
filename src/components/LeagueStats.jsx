import React, { useMemo, useState } from 'react';
import { ChevronRight, Lock } from 'lucide-react';
import BottomSheet, { Heading, Plain } from '@/components/mtg/BottomSheet';
import { Choices } from '@/components/play/Stepper';
import { t } from '@/lib/i18n';
import Face from '~/components/Face';
import { Note } from '~/components/Page';
import { groups, listText } from '~/lib/decks';
import { drawn, facesOf, isOpen, listOf, noDraws, numbers, playerOf, rate, rulesOf, table } from '~/lib/league';
import { ruleText } from '~/components/WhoSees';
import { useSend } from '~/lib/send';
import { day, eventsText, formatName, pointsText, share, wld } from '~/lib/words';

export const Tiles = ({ list, cols = 3 }) => <div className={`grid gap-2 text-center ${cols === 4 ? 'grid-cols-4' : cols === 2 ? 'grid-cols-2' : 'grid-cols-3'}`}>{list.map(([k, v]) => <div key={k} className="py-3 px-1 rounded-xl bg-secondary min-w-0"><b className="title !text-[1.35rem] block tabular-nums">{v}</b><span className="block text-xs text-muted-foreground">{k}</span></div>)}</div>;

/** A table that moves sideways; the first column stays. columns: [title, value(row)] */
export function Table({ label, first, rows, columns, name, onRow, mark }) {
  const line = 'border-b border-border/60';
  return (
    <div className="overflow-x-auto overscroll-x-contain" tabIndex={0} role="region" aria-label={label}>
      <table className="min-w-full border-separate border-spacing-0 text-sm tabular-nums whitespace-nowrap">
        <thead><tr className="text-xs text-muted-foreground"><th scope="col" className={`sticky left-0 z-10 bg-background pr-2 py-2 text-left font-medium ${line}`}>{first}</th>{columns.map(([k]) => <th key={k} scope="col" className={`px-2.5 py-2 text-right font-medium ${line}`}>{k}</th>)}</tr></thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={r.id || r.key || i} data-row className={mark?.(r) ? 'text-action' : ''} onClick={onRow && (() => onRow(r))}>
              <th scope="row" className={`sticky left-0 z-10 bg-background pr-2 h-12 py-1.5 text-left font-medium ${line}`}>{onRow ? <button className="block text-left min-h-[40px]">{name(r, i)}</button> : name(r, i)}</th>
              {columns.map(([k, value]) => <td key={k} className={`px-2.5 text-right ${line}`}>{value(r)}</td>)}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
export const Placed = ({ place, name, small, face }) => <span className="flex items-center gap-2"><span className="w-7 text-center text-base font-bold flex-shrink-0">{place}</span>{face != null && <Face face={face} name={name} className="w-8 h-8 text-sm" />}<span className="min-w-0 max-w-[32vw] sm:max-w-xs"><span className="block text-[15px] truncate">{name}</span>{small && <span className="block text-[11px] font-normal text-muted-foreground truncate">{small}</span>}</span></span>;
const Short = ({ name, small }) => <span className="block max-w-[44vw] sm:max-w-xs"><span className="block text-[15px] truncate">{name}</span>{small && <span className="block text-[11px] font-normal text-muted-foreground truncate">{small}</span>}</span>;

export function ListSheet({ title, line, list, onClose }) {
  const send = useSend();
  return (
    <BottomSheet title={title} tall onClose={onClose} footer={<Plain className="w-full !h-12" onClick={() => send(title, listText({ name: list.name || title, cards: list.cards }))}>{t('Share the decklist')}</Plain>}>
      {line && <Note>{line}</Note>}
      {groups(list.cards).map((g) => <section key={g.title}><h4 className="mt-3 mb-1 text-xs text-muted-foreground">{g.title}</h4>{g.cards.map(([n, name, b]) => <p key={name + b} className="text-sm leading-6 flex gap-3"><b className="w-6 text-right tabular-nums">{n}</b>{name}</p>)}</section>)}
    </BottomSheet>
  );
}

/** One player of the league. */
export function PlayerSheet({ league, id, onClose, children }) {
  const p = useMemo(() => playerOf(league, id), [league, id]);
  const row = useMemo(() => table(league).find((r) => r.id === id), [league, id]);
  const [list, setList] = useState(null);
  return (
    <BottomSheet title={p.name} tall onClose={onClose}>
      <div className="mb-3"><Face face={facesOf(league)(id)} name={p.name} className="w-20 h-20 text-3xl" /></div>
      {row && <p className="text-sm text-muted-foreground">{t('Place {0}', row.place)} · {pointsText(row.points)}{league.best > 0 && row.all !== row.points ? ` · ${t('{0} with all events', row.all)}` : ''}</p>}
      <div className="mt-3"><Tiles list={[[t('Record'), wld(p)], [t('Matches won'), share(rate(p))], [t('Events'), p.rows.length]]} /></div>
      {!p.stats && <Note className="mt-3 flex items-center gap-2"><Lock size={15} className="flex-shrink-0" /> {league.sums == null ? t('This player doesn\'t take part in the statistics.') : t('Only place, points and record')}</Note>}
      <Heading>{t('Results')}</Heading>
      {p.rows.map((r) => {
        const had = listOf(league, id, r.event.id);
        const out = row && !r.event.final && !row.counted.has(r.event.id);
        return (
          <button key={r.event.id} disabled={!had} onClick={() => setList({ title: r.deck || r.event.name, line: `${p.name} · ${r.event.name}`, list: had })} className={`w-full min-h-[54px] py-2 flex items-center gap-3 text-left border-b border-border/60 last:border-b-0 ${out ? 'opacity-60' : ''}`}>
            <b className="w-8 text-center text-base tabular-nums flex-shrink-0">{r.place}</b>
            <span className="flex-1 min-w-0"><span className="block text-[15px] font-medium truncate">{r.event.name}</span><span className="block text-xs text-muted-foreground">{[day(r.event.at), r.deck, out && t('doesn\'t count')].filter(Boolean).join(' · ')}</span></span>
            <span className="text-right text-sm tabular-nums"><b className="block">{r.event.final ? t('Final') : `+${r.points}`}</b><span className="text-xs text-muted-foreground">{wld(r)}</span></span>
            {had && <ChevronRight size={16} className="text-muted-foreground flex-shrink-0" />}
          </button>
        );
      })}
      {p.decks.length > 0 && <><Heading>{t('Decks')}</Heading><Table label={t('Decks')} first={t('Deck')} rows={p.decks} name={(d) => <Short name={d.key} />} columns={[[t('Events'), (d) => d.n], [t('Record'), wld], [t('Won'), (d) => share(rate(d))]]} /></>}
      {p.against.length > 0 && <><Heading>{t('Against')}</Heading><Table label={t('Against')} first={t('Player')} rows={p.against} name={(o) => <span className="flex items-center gap-2"><Face face={facesOf(league)(o.id)} name={o.name} className="w-7 h-7 text-xs" /><Short name={o.name} /></span>} columns={[[t('Record'), wld], [t('Won'), (o) => share(rate(o))]]} /></>}
      {children}
      {list && <ListSheet {...list} onClose={() => setList(null)} />}
    </BottomSheet>
  );
}

/** Best players, decks, decklists, cards and records. Only of people who agree. */
export default function LeagueStats({ league, onPlayer }) {
  const n = useMemo(() => { const all = numbers(league); const { sums } = league; return sums ? { ...all, best: [], records: {}, enough: 1, decks: [], lists: [], played: [], strong: [], often: 0, listCount: 0, ...sums.players, ...(sums.decks && { decks: sums.decks }), ...(sums.lists && { lists: sums.lists }), ...sums.cards } : all; }, [league]);
  const rules = rulesOf(league);
  const mine = !league.sums;   // the organizer, or everything is open
  const there = { players: 'players', decks: 'decks', lists: 'lists', cards: 'cards', records: 'players' };
  const reach = (id) => mine || rules[there[id]].who === 'all' || (league.within && rules[there[id]].who === 'in');
  const parts = [['players', t('Players')], ['decks', t('Decks')], ['lists', t('Decklists')], ['cards', t('Cards')], ['records', t('Records')]].filter(([id]) => reach(id));
  const [picked, setWhat] = useState('players');
  const what = parts.some(([id]) => id === picked) ? picked : parts[0]?.[0];
  const waits = !mine && !league.sums[there[what]];
  const [cards, setCards] = useState('strong');
  const [list, setList] = useState(null);
  if (!n.events) return <Note className="pt-6 text-center">{t('The first statistics come after the first event.')}</Note>;
  const records = [[t('Most matches won'), n.records.wins], [t('Longest winning streak'), n.records.streak], [t('Most first places'), n.records.firsts], [t('Events without a loss'), n.records.perfect], [t('Most events played'), n.records.events]].filter(([, r]) => r);
  const nobody = <Note className="py-6 text-center">{n.agreed ? t('Not enough data yet.') : t('Nobody has agreed to the statistics yet.')}</Note>;
  const shown = cards === 'strong' ? n.strong : n.played;
  return (
    <>
      <Tiles cols={4} list={[[t('Events'), n.events], [t('Players'), n.players], [t('Matches'), n.matches], [t('Per event'), Math.round(n.crowd * 10) / 10]]} />
      <Note className="mt-2 mb-4">{mine ? t('Statistics from {0} of {1} players, the ones who agreed.', n.agreed, n.players) : t('Statistics of the players who agreed.')}</Note>
      <Choices label={t('Statistics')} value={what} onChange={setWhat} options={parts.map(([id, label]) => ({ id, label }))} />
      {!isOpen(rules) && <Note className="mt-3 flex items-center gap-2"><Lock size={13} className="flex-shrink-0" /> {ruleText(there[what], rules[there[what]])}</Note>}
      {waits ? <Note className="py-6 text-center">{rules[there[what]].when === 'week' ? t('It opens a week after an event.') : t('It opens when the league ends.')}</Note> : <div className="mt-3" data-stats={what}>
        {what === 'players' && (n.best.length ? <><Table label={t('Best players')} first={t('Best players')} rows={n.best} onRow={(p) => onPlayer(p.id)} name={(p, i) => <Placed place={i + 1} name={p.name} face={facesOf(league)(p.id)} />} columns={[[t('Matches won'), (p) => <b className="text-base">{share(rate(p))}</b>], [t('Record'), wld], [t('Without draws'), (p) => share(noDraws(p))], [t('Draws'), (p) => share(drawn(p))], [t('Events'), (p) => p.n], [t('1st'), (p) => p.firsts], [t('Streak'), (p) => p.streak]]} /><Note className="mt-3">{t('From {0} and 3 matches on. A draw counts as a third of a win.', eventsText(n.enough))}</Note></> : nobody)}
        {what === 'decks' && (n.decks.length ? <Table label={t('Decks')} first={t('Deck')} rows={n.decks} name={(d) => <Short name={d.key} />} columns={[[t('Played'), (d) => d.n], [t('Players'), (d) => d.people], [t('Record'), wld], [t('Won'), (d) => <b>{share(rate(d))}</b>], [t('1st'), (d) => d.firsts]]} /> : nobody)}
        {what === 'lists' && (n.lists.length ? n.lists.map((r, i) => (
          <button key={r.p ? r.event.id + r.p : i} data-list onClick={() => setList({ title: r.deck || r.list.name || t('Decklist'), line: [r.name, r.event.name, wld(r)].filter(Boolean).join(' · '), list: r.list })} className="w-full min-h-[58px] py-2 flex items-center gap-3 text-left border-b border-border/60 last:border-b-0">
            <b className="w-7 text-center text-base flex-shrink-0">{i + 1}</b>{r.name && <Face face={facesOf(league)(r.p)} name={r.name} className="w-8 h-8 text-sm" />}
            <span className="flex-1 min-w-0"><span className="block text-[15px] font-medium truncate">{r.deck || r.list.name || t('Decklist')}</span><span className="block text-xs text-muted-foreground truncate">{[r.name, r.event.name, r.event.format && formatName(r.event.format)].filter(Boolean).join(' · ')}</span></span>
            <span className="text-right text-sm tabular-nums"><b className="block">{wld(r)}</b>{r.place && <span className="text-xs text-muted-foreground">{t('Place {0}', r.place)}</span>}</span><ChevronRight size={16} className="text-muted-foreground flex-shrink-0" />
          </button>
        )) : <Note className="py-6 text-center">{t('No decklists yet. Switch on "Decklist required" in an event to collect them.')}</Note>)}
        {what === 'cards' && (n.played.length ? <><div className="mb-1"><Choices label={t('Order')} value={cards} onChange={setCards} options={[{ id: 'strong', label: t('Best results') }, { id: 'played', label: t('Most played') }]} /></div>{shown.length ? <Table label={t('Cards')} first={t('Card')} rows={shown} name={(c) => <Short name={c.key} />} columns={[[t('Won'), (c) => <b>{share(rate(c))}</b>], [t('Record'), wld], [t('Decklists'), (c) => c.n], [t('Per list'), (c) => Math.round((c.copies / c.n) * 10) / 10]]} /> : nobody}<Note className="mt-3">{t('From {0} decklists, without sideboards and basic lands.', n.listCount)}{cards === 'strong' && ` ${t('Cards in at least {0} of them.', n.often)}`}</Note></> : <Note className="py-6 text-center">{t('No decklists yet. Switch on "Decklist required" in an event to collect them.')}</Note>)}
        {what === 'records' && (records.length ? <div className="grid gap-2">{records.map(([title, r]) => <div key={title} data-record className="p-4 rounded-xl bg-secondary flex items-center gap-4"><b className="title !text-[1.6rem] w-10 text-center tabular-nums">{r.n}</b><span className="min-w-0"><span className="block text-xs text-muted-foreground">{title}</span><span className="block text-[15px] font-medium">{r.who.length > 3 ? t('{0} and {1} more', r.who.slice(0, 2).join(', '), r.who.length - 2) : r.who.join(', ')}</span></span></div>)}</div> : nobody)}
      </div>}
      {list && <ListSheet {...list} onClose={() => setList(null)} />}
    </>
  );
}
