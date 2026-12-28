import React, { useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Heading } from '@/components/mtg/BottomSheet';
import Stepper, { Choices } from '@/components/play/Stepper';
import { t } from '@/lib/i18n';
import { getSettings, saveSettings } from '@/lib/settings';
import Page, { Big, Field, Toggle } from '~/components/Page';
import HostToggle, { hostNow } from '~/components/HostToggle';
import Kind from '~/components/Kind';
import { newId, STRUCTURES } from '~/lib/engine';
import { isLeague, nextDate, table, upcoming } from '~/lib/league';
import { newEid, tagOf } from '~/lib/leagues';
import { createTournament, getRecord } from '~/lib/store';
import { day, FORMATS, nextHalf, toField, KINDS, kindName, kindOf, structureName, whatName } from '~/lib/words';

const HINTS = { swiss: t('Everyone plays every round'), cut: t('Swiss rounds, then the best play for the title'), knockout: t('Lose once and you are out') };
const DEFAULTS = { kind: 'constructed', format: 'Standard', structure: 'swiss', cut: 0, rounds: 0, bestOf: 3, minutes: 50, points: { win: 5, draw: 1 }, alone: false, fee: '', needList: false };

/** Rounds, minutes and so on: for a new tournament, and to change one later. */
export function Rules({ value, set, started = false }) {
  const pods = value.structure === 'pods';
  const cuts = pods ? [0, 4, 16] : [2, 4, 8, 16];
  return (
    <>
      {(value.structure === 'cut' || pods) && <><Heading>{t('Playoffs')}</Heading><Choices label={t('Playoffs')} value={value.cut} onChange={(cut) => set({ cut })} options={cuts.map((n) => ({ id: n, label: n ? t('Top {0}', n) : t('None') }))} /></>}
      {value.structure !== 'knockout' && <><Heading>{t('Rounds')}</Heading><Choices label={t('Rounds')} value={value.rounds} onChange={(rounds) => set({ rounds })} options={[...(started ? [] : [0]), 1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((n) => ({ id: n, label: n ? String(n) : t('Automatic') }))} /></>}
      {!pods && <><Heading>{t('Match')}</Heading><Choices label={t('Match')} value={value.bestOf} onChange={(bestOf) => set({ bestOf })} options={[1, 3, 5].map((n) => ({ id: n, label: n === 1 ? t('One game') : t('Best of {0}', n) }))} /></>}
      <Heading>{t('Clock')}</Heading>
      <Stepper label={t('Minutes per round')} hint={value.minutes ? '' : t('No clock')} value={value.minutes} onChange={(by) => set({ minutes: Math.min(240, Math.max(0, value.minutes + by * 5)) })} />
      {pods && (
        <div className="grid gap-2 mt-2">
          <Stepper label={t('Points for a win')} value={value.points.win} onChange={(by) => set({ points: { ...value.points, win: Math.min(20, Math.max(value.points.draw + 1, value.points.win + by)) } })} />
          <Stepper label={t('Points for a draw')} value={value.points.draw} onChange={(by) => set({ points: { ...value.points, draw: Math.min(value.points.win - 1, Math.max(0, value.points.draw + by)) } })} />
        </div>
      )}
    </>
  );
}

/** What an event of a league starts with: like the last one, or the final with the best of the table. */
function fromLeague(league, final) {
  const last = [...league.events].reverse().find((e) => !e.final);
  const format = league.format || last?.format;
  const kind = (last?.format === format && last?.kind) || KINDS.find((k) => FORMATS[k].includes(format));
  const pods = kind === 'commander';
  const base = { ...(format && { format, kind }), structure: pods ? 'pods' : last?.structure && last.structure !== 'pods' ? last.structure : 'swiss', ...(pods && { bestOf: 1, minutes: 80 }) };
  if (!final) return base;
  const best = table(league).slice(0, league.finalists || 8);
  return { ...base, structure: pods ? 'pods' : 'knockout', cut: 0, rounds: pods ? 1 : 0, players: best.map((r) => ({ id: newId(), name: r.name, deck: '', paid: false, out: null, in: 0, at: Date.now() })), final: true, seeded: true };
}

export default function New() {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const record = getRecord(params.get('league') || '-');
  const league = isLeague(record?.state) ? record : null;
  const final = Boolean(league && params.get('final'));
  const [name, setName] = useState('');
  const [value, setValue] = useState(() => { const last = getSettings().tournament; return { ...DEFAULTS, ...last, ...(last && { kind: kindOf(last) }), ...(league && fromLeague(league.state, final)) }; });
  // The date from the calendar of the league: the one that was tapped, or the next.
  const plan = league && !final ? upcoming(league.state, Date.now()).find((p) => p.id === params.get('plan')) || nextDate(league.state, Date.now()) : null;
  const [host, setHost] = useState(hostNow);
  const [when, setWhen] = useState(() => toField(plan?.at || nextHalf()));
  const set = (changes) => setValue((old) => ({ ...old, ...changes }));
  const setStructure = (structure) => set({ structure, cut: structure === 'cut' ? 8 : 0 });
  const create = () => {
    const { players = [], final: _, seeded, when: __, host: ___, ...plainValue } = value;
    if (!final) saveSettings({ tournament: plainValue });
    const made = Date.now();
    navigate(`/run/${createTournament({ ...plainValue, ...(league && { league: tagOf(league), eid: newEid(), final, ...(plan && { plan: plan.id }) }), ...(seeded && { seeded }), needList: Boolean(value.needList && !value.alone), fee: value.fee.trim(), name: name.trim() || (league ? usual : '') || `${value.kind === 'giant' ? kindName('giant') : whatName(value)}, ${day(Date.parse(when) || made)}`, made, when: Date.parse(when) || null, ...(host && { host }), status: 'signup', players, played: [] })}`, { replace: true });
  };
  const count = league ? league.state.events.filter((e) => !e.final).length + 1 : 0;
  const usual = league && (final ? `${league.state.name}: ${t('Final')}` : `${league.state.name} #${count}`);
  return (
    <Page title={final ? t('Final') : league ? t('New event') : t('New tournament')} line={league?.state.name} move="scroll" action={<Big onClick={create}>{t('Create')}</Big>}>
      <Field label={t('Name')} value={name} onChange={(e) => setName(e.target.value)} placeholder={usual || t('Friday Night Magic')} maxLength={60} />
      <div className="mt-4"><Field label={t('Date and time')} type="datetime-local" value={when} onChange={(e) => setWhen(e.target.value)} /></div>
      {final && <p className="mt-3 p-4 rounded-xl bg-secondary text-sm"><b className="block mb-1">{t('The best {0} of the table', value.players.length)}</b>{value.players.map((p, i) => `${i + 1}. ${p.name}`).join(', ')}</p>}
      <Kind value={value} set={set} />
      {value.structure !== 'pods' && (
        <>
          <Heading>{t('How it is played')}</Heading>
          <div role="radiogroup" aria-label={t('How it is played')} className="grid gap-2">
            {STRUCTURES.filter((s) => s !== 'pods').map((s) => (
              <button key={s} role="radio" aria-checked={value.structure === s} onClick={() => setStructure(s)} className={`min-h-[58px] px-4 py-2 rounded-xl text-left bg-secondary ${value.structure === s ? 'ring-2 ring-action' : ''}`}>
                <span className="block text-[15px] font-medium">{structureName(s)}</span><span className="block text-xs text-muted-foreground">{HINTS[s]}</span>
              </button>
            ))}
          </div>
        </>
      )}
      <Rules value={value} set={set} />
      <HostToggle value={host} set={setHost} />
      <Heading>{t('Sign-up')}</Heading>
      <Toggle label={t('Players can join with their phone')} hint={t('They scan a code, see their table and report results. Without it, everything stays on this phone.')} checked={!value.alone} onChange={(on) => set({ alone: !on })} />
      {!value.alone && <div className="mt-2"><Toggle label={t('Decklist required')} hint={t('Said next to the code. Players write their list on their phone, and only you can read it.')} checked={Boolean(value.needList)} onChange={(needList) => set({ needList })} /></div>}
      <div className="mt-3"><Field label={t('Entry fee')} value={value.fee} onChange={(e) => set({ fee: e.target.value })} placeholder={t('Free')} hint={t('Only to show it. You collect it yourself and mark who has paid.')} maxLength={40} /></div>
    </Page>
  );
}
