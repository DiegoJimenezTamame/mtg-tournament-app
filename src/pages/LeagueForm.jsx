import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Heading } from '@/components/mtg/BottomSheet';
import Stepper, { Choices } from '@/components/play/Stepper';
import { t } from '@/lib/i18n';
import HostToggle, { hostNow } from '~/components/HostToggle';
import { plannedDates, Rhythm, usualRhythm } from '~/components/LeagueCalendar';
import Page, { Big, Field, field, Note, Toggle } from '~/components/Page';
import { periodFor, PERIODS, POINTS } from '~/lib/league';
import { newLeague } from '~/lib/leagues';
import { FORMATS, formatName, periodName, spanText } from '~/lib/words';

const ALL = [...new Set(Object.values(FORMATS).flat())].filter((f) => f !== 'Constructed' && f !== 'Other');
const two = (n) => String(n).padStart(2, '0');
const toField = (at) => { const d = new Date(at); return `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}`; };
const fromField = (text, end) => { const [y, m, d] = text.split('-').map(Number); return y > 2000 ? new Date(y, m - 1, d + (end ? 1 : 0)).getTime() - (end ? 1 : 0) : null; };

/** The rules of a league, for a new one and to change them. locked: somebody agreed while the statistics were private. */
export function LeagueRules({ value, set, locked = false }) {
  const setPeriod = (period) => set({ period, ...(period === 'custom' ? { from: value.from || periodFor('quarter', Date.now()).from, to: value.to || periodFor('quarter', Date.now()).to } : periodFor(period, Date.now())) });
  const step = (key, label, hint) => <Stepper key={key} label={label} hint={hint} value={value.points[key]} onChange={(by) => set({ points: { ...value.points, [key]: Math.min(50, Math.max(0, value.points[key] + by)) } })} />;
  return (
    <>
      <Heading>{t('How long')}</Heading>
      <Choices label={t('How long')} value={value.period} onChange={setPeriod} options={PERIODS.map((p) => ({ id: p, label: periodName(p) }))} />
      {value.period === 'custom' ? (
        <div className="grid grid-cols-2 gap-2 mt-3">
          <label className="block text-sm font-medium">{t('First day')}<input type="date" value={toField(value.from)} max={toField(value.to)} onChange={(e) => { const from = fromField(e.target.value); if (from) set({ from }); }} className={`${field} mt-1.5`} /></label>
          <label className="block text-sm font-medium">{t('Last day')}<input type="date" value={toField(value.to)} min={toField(value.from)} onChange={(e) => { const to = fromField(e.target.value, true); if (to) set({ to }); }} className={`${field} mt-1.5`} /></label>
        </div>
      ) : <Note className="mt-2">{value.from ? spanText(value) : t('It goes on until you end it.')}</Note>}
      <Heading>{t('Format')}</Heading>
      <Choices label={t('Format')} value={value.format} onChange={(format) => set({ format })} options={[{ id: '', label: t('Any') }, ...ALL.map((f) => ({ id: f, label: formatName(f) }))]} />
      <Heading>{t('Points')}</Heading>
      <div className="grid gap-2">
        {step('play', t('For taking part'))}{step('win', t('For each match won'))}{step('draw', t('For each draw'))}
        {step('first', t('Extra for 1st place'))}{step('second', t('Extra for 2nd place'))}{step('semi', t('Extra for 3rd and 4th place'))}
      </div>
      <Heading>{t('Which events count')}</Heading>
      <Choices label={t('Which events count')} value={value.best} onChange={(best) => set({ best })} options={[0, 3, 4, 5, 6, 8, 10, 12, 15].map((n) => ({ id: n, label: n ? t('Best {0}', n) : t('All') }))} />
      <Note className="mt-2">{t('With a limit, only the best results of each player count. Missing an evening hurts less.')}</Note>
      <Heading>{t('Final')}</Heading>
      <Choices label={t('Final')} value={value.finalists} onChange={(finalists) => set({ finalists })} options={[0, 2, 4, 8, 16].map((n) => ({ id: n, label: n ? t('Top {0}', n) : t('None') }))} />
      <HostToggle value={value.host} set={(host) => set({ host })} />
      <Heading>{t('Statistics')}</Heading>
      <Toggle label={t('Keep the statistics private')} hint={locked ? t('Players agreed to private statistics, so this can\'t be opened up any more.') : t('Only organizers see best players, decks and cards. Everybody still sees the table.')} checked={Boolean(value.private)} onChange={(on) => { if (on || !locked) set({ private: on }); }} />
      <Note className="mt-2">{t('Players are asked when they join. Only the data of those who agree is used.')}</Note>
    </>
  );
}

export default function LeagueForm() {
  const navigate = useNavigate();
  const [name, setName] = useState('');
  const [value, setValue] = useState(() => ({ format: '', best: 0, finalists: 8, private: false, host: hostNow(), points: { ...POINTS }, period: 'quarter', ...periodFor('quarter', Date.now()) }));
  const [rhythm, setRhythm] = useState(() => usualRhythm(true));
  const set = (changes) => setValue((old) => ({ ...old, ...changes }));
  const usual = [value.format ? t('{0} league', formatName(value.format)) : t('League'), value.from && spanText(value, true)].filter(Boolean).join(' · ');
  const create = () => navigate(`/league/${newLeague({ ...value, name: name.trim() || usual }, plannedDates(rhythm, value.to))}`, { replace: true });
  return (
    <Page title={t('New league')} move="star" action={<Big onClick={create}>{t('Create')}</Big>}>
      <Note className="mb-4">{t('Several events, one table. Players, results and decklists stay from one event to the next.')}</Note>
      <Field label={t('Name')} value={name} onChange={(e) => setName(e.target.value)} placeholder={usual} maxLength={60} />
      <Heading>{t('Dates')}</Heading>
      <Rhythm value={rhythm} set={(c) => setRhythm((old) => ({ ...old, ...c }))} until={value.to} />
      <LeagueRules value={value} set={set} />
    </Page>
  );
}
