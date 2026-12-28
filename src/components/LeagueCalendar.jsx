import React, { useState } from 'react';
import { CalendarClock, CalendarPlus, CalendarX2, ListPlus, Share2 } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import BottomSheet, { Heading, Plain, Primary } from '@/components/mtg/BottomSheet';
import { Choices } from '@/components/play/Stepper';
import { t } from '@/lib/i18n';
import { Field, Note, Row, Toggle } from '~/components/Page';
import { leagueLink } from '~/lib/api';
import { newId } from '~/lib/engine';
import { addDates, datesOf, moveDate, planNews, planOf, RHYTHMS, setDate, upcoming } from '~/lib/league';
import { newsLine } from '~/lib/leagueNews';
import { useSend } from '~/lib/send';
import { getRecord, update } from '~/lib/store';
import { atText, nextHalf, rhythmName, toField } from '~/lib/words';

const makeId = () => newId() + newId();
/** After a change: send it to the players' group, or not. */
function TellSheet({ league, code, lines, onClose }) {
  const send = useSend();
  const text = [`*${league.name}*`, ...lines, code && leagueLink(code)].filter(Boolean).join('\n');
  return (
    <BottomSheet title={t('Tell the players')} onClose={onClose}>
      <p className="p-4 rounded-xl bg-secondary text-sm whitespace-pre-line select-text">{lines.join('\n')}</p>
      <Note className="mt-3">{t('Players with the app hear it by themselves. For everybody else, send it to your group with the link.')}</Note>
      <Primary className="w-full !h-[52px] !text-base mt-4 inline-flex items-center justify-center gap-2" onClick={() => send(league.name, text)}><Share2 size={19} /> {t('Send it')}</Primary>
    </BottomSheet>
  );
}
function DateSheet({ league, date, act, onOpen, onClose }) {
  const [at, setAt] = useState(toField(date.at));
  const [later, setLater] = useState(false);
  const [note, setNote] = useState(date.note || '');
  const follow = upcoming(league, Date.now()).filter((p) => p.at > date.at).length;
  const next = Date.parse(at);
  const changed = next && next !== date.at;
  const save = () => act((s) => setDate(changed ? moveDate(s, date.id, next, later, Date.now()) : s, date.id, { note: note.trim() }, Date.now()));
  return (
    <BottomSheet title={atText(date.at)} onClose={onClose}>
      <div className="grid gap-4">
        <Field label={t('Date and time')} type="datetime-local" value={at} onChange={(e) => setAt(e.target.value)} />
        {changed && follow > 0 && <Toggle label={t('Move the later dates too')} hint={follow === 1 ? t('1 date, by the same time') : t('{0} dates, by the same time', follow)} checked={later} onChange={setLater} />}
        <Field label={t('Note')} value={note} onChange={(e) => setNote(e.target.value)} placeholder={t('Another place, another format…')} maxLength={80} />
        <Primary className="!h-[52px] !text-base" disabled={!next || (!changed && note.trim() === (date.note || ''))} onClick={save}>{t('Save')}</Primary>
      </div>
      <div className="mt-4">
        {!date.off && <Row Icon={ListPlus} title={t('Open the sign-up for this date')} detail={t('Makes the tournament, with its code')} onClick={onOpen} />}
        <Row Icon={date.off ? CalendarClock : CalendarX2} title={date.off ? t('It takes place after all') : t('Call it off')} detail={date.off ? undefined : t('It stays in the calendar, crossed out')} right={<span />} onClick={() => act((s) => setDate(s, date.id, { off: !date.off }, Date.now()))} />
        <Row Icon={CalendarX2} bad title={t('Take it out of the calendar')} onClick={() => act((s) => setDate(s, date.id, { gone: true }, Date.now()))} />
      </div>
    </BottomSheet>
  );
}
/** First date and rhythm, for a new league and for one that is there already. */
export function Rhythm({ value, set, until }) {
  const dates = value.rhythm ? datesOf(Date.parse(value.first) || Date.now(), value.rhythm, until, until ? 60 : value.count) : [];
  return (
    <div className="grid gap-3">
      <Choices label={t('How often')} value={value.rhythm} onChange={(rhythm) => set({ rhythm })} options={(value.optional ? ['', ...RHYTHMS] : RHYTHMS).map((r) => ({ id: r, label: rhythmName(r) }))} />
      {value.rhythm && <Field label={t('First date')} type="datetime-local" value={value.first} onChange={(e) => set({ first: e.target.value })} />}
      {value.rhythm && !until && <Choices label={t('How many dates')} value={value.count} onChange={(count) => set({ count })} options={[4, 6, 8, 10, 12, 20].map((n) => ({ id: n, label: String(n) }))} />}
      {dates.length > 0 && <Note>{dates.length === 1 ? t('1 date') : t('{0} dates, the last on {1}', dates.length, atText(dates[dates.length - 1]))}. {t('You can change each one later.')}</Note>}
      {value.rhythm && !dates.length && <Note>{t('The first date is after the end of the league.')}</Note>}
    </div>
  );
}
export const usualRhythm = (optional = false) => ({ optional, rhythm: optional ? '' : 'week', first: toField(nextHalf()), count: 8 });
export const plannedDates = (value, until) => (value.rhythm && Date.parse(value.first) ? datesOf(Date.parse(value.first), value.rhythm, until, until ? 60 : value.count) : []);

/** What is planned. The organizer can change everything, the others see what was moved or called off. */
export default function LeagueCalendar({ league, own }) {
  const navigate = useNavigate();
  const [open, setOpen] = useState('');
  const [sheet, setSheet] = useState('');
  const [value, setValue] = useState(usualRhythm);
  const [single, setSingle] = useState('');
  const [told, setTold] = useState(null);
  const list = upcoming(league, Date.now());
  const date = list.find((p) => p.id === open);
  if (!own && !list.length) return null;
  const close = () => { setSheet(''); setOpen(''); };
  const act = (how) => {
    const before = planOf(getRecord(own.id).state);
    update(own.id, (s) => { const next = how(s); return next === s ? s : { ...next, edit: (s.edit || 0) + 1 }; });
    const lines = planNews(before, getRecord(own.id).state, Date.now()).map(newsLine);
    close();
    if (lines.length && Object.keys(before).length) setTold(lines);
  };
  return (
    <section data-calendar className="mb-4">
      {list.length > 0 && <Heading>{t('Calendar')}</Heading>}
      {list.map((p) => {
        const detail = [p.off ? t('Called off') : p.was && t('Moved, before: {0}', atText(p.was)), p.note].filter(Boolean).join(' · ');
        const title = <span className={p.off ? 'line-through opacity-60' : ''}>{atText(p.at)}</span>;
        return own ? <Row key={p.id} Icon={p.off ? CalendarX2 : CalendarClock} title={title} detail={detail} onClick={() => setOpen(p.id)} /> : <div key={p.id} data-date className="min-h-[52px] py-2 flex items-center gap-4 border-b border-border/60 last:border-b-0"><CalendarClock size={20} className="text-action flex-shrink-0" /><span><span className="block text-[15px] font-medium">{title}</span>{detail && <span className={`block text-xs ${p.off || p.was ? 'text-action' : 'text-muted-foreground'}`}>{detail}</span>}</span></div>;
      })}
      {own && <div className="flex gap-2 mt-3"><Plain className="flex-1 !h-12 inline-flex items-center justify-center gap-2" onClick={() => { setValue(usualRhythm()); setSheet('plan'); }}><CalendarPlus size={17} /> {t('Plan the dates')}</Plain><Plain className="flex-1 !h-12" onClick={() => { setSingle(toField(nextHalf())); setSheet('one'); }}>{t('Add one date')}</Plain></div>}
      {date && <DateSheet key={date.id} league={league} date={date} act={act} onOpen={() => navigate(`/new?league=${own.id}&plan=${date.id}`)} onClose={close} />}
      {sheet === 'plan' && <BottomSheet title={t('Plan the dates')} onClose={close} footer={<Primary className="w-full !h-12" disabled={!plannedDates(value, league.to).length} onClick={() => act((s) => addDates(s, plannedDates(value, s.to), makeId, Date.now()))}>{t('Put them in the calendar')}</Primary>}><Rhythm value={value} set={(c) => setValue((old) => ({ ...old, ...c }))} until={league.to} /></BottomSheet>}
      {sheet === 'one' && <BottomSheet title={t('Add one date')} onClose={close}><Field label={t('Date and time')} type="datetime-local" value={single} onChange={(e) => setSingle(e.target.value)} /><Primary className="w-full !h-[52px] !text-base mt-4" disabled={!Date.parse(single)} onClick={() => act((s) => addDates(s, [Date.parse(single)], makeId, Date.now()))}>{t('Add')}</Primary></BottomSheet>}
      {told && <TellSheet league={league} code={own?.code} lines={told} onClose={() => setTold(null)} />}
    </section>
  );
}
