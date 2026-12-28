import React, { useState } from 'react';
import { Castle, Crown, Flag, Landmark, Pencil } from 'lucide-react';
import { TablePanel } from './Facing';
import PlayerForm from './PlayerForm';
import Stepper, { Choices } from './Stepper';
import { Heading, Plain, Primary } from '@/components/mtg/BottomSheet';
import { COUNTERS, hasTurns, nameOf, sourcesOf, teamOf } from '@/lib/game';
import { act, setGame } from '@/lib/gameStore';
import { t } from '@/lib/i18n';

/** Everything about one player: damage, counters, status. */
export default function PlayerPanel({ game, state, p, turn, onClose }) {
  const { config } = game;
  const [editing, setEditing] = useState(false);
  const [drain, setDrain] = useState(1);
  const [gain, setGain] = useState('none');
  const me = config.players[p];
  const player = state.players[p];
  const index = state.sides.findIndex((s) => s.members.includes(p));
  const side = state.sides[index];
  const name = nameOf(config, p);

  if (editing) {
    return (
      <TablePanel title={name} turn={turn} onClose={onClose}>
        <PlayerForm player={me} commander={config.commander} onChange={(next) => setGame({ ...game, config: { ...config, players: config.players.map((x, i) => (i === p ? next : x)) } })} />
        <Primary className="w-full mt-5" onClick={() => setEditing(false)}>{t('Done')}</Primary>
      </TablePanel>
    );
  }

  // Opponents first; your own commander can be stolen, so it is there too.
  const enemies = sourcesOf(config).sort((a, b) => (teamOf(config, a.from) === teamOf(config, p)) - (teamOf(config, b.from) === teamOf(config, p)));
  const status = (on, Icon, label, press) => (
    <Plain active={on} aria-pressed={on} onClick={press} className="flex-1 !px-2 !h-11 inline-flex items-center justify-center gap-1.5 whitespace-nowrap"><Icon size={16} />{label}</Plain>
  );

  return (
    <TablePanel title={name} turn={turn} onClose={onClose}>
      <div className="grid grid-cols-6 gap-1.5" aria-label={t('Life')}>
        {[-10, -5, -1, 1, 5, 10].map((by) => <Plain key={by} className="!px-0 !h-11 font-bold" aria-label={`${by > 0 ? t('Gain') : t('Lose')} ${Math.abs(by)}`} onClick={() => act({ type: 'life', p, by })}>{by > 0 ? `+${by}` : `−${-by}`}</Plain>)}
      </div>
      <p className="text-sm text-muted-foreground mt-2">{side.members.length > 1 ? t('Team life') : t('Life')} {side.life}{side.out && t(', out: {0}', side.why.toLowerCase())}</p>

      {config.commander && (
        <>
          <Heading>{t('Commander damage')}</Heading>
          <div className="grid sm:grid-cols-2 gap-2">
            {enemies.map((s) => (
              <Stepper key={s.key} color={config.players[s.from].color} label={s.from === p ? t('Own commander') : nameOf(config, s.from)} hint={config.players[s.from].partner ? (s.which ? t('Second commander') : t('First commander')) : ''} value={player.damage[s.key] || 0} onChange={(by) => act({ type: 'damage', p, from: s.from, which: s.which, by })} />
            ))}
          </div>
          <Heading>{t('Commander casts')}</Heading>
          <div className="grid sm:grid-cols-2 gap-2">
            {(me.partner ? [0, 1] : [0]).map((which) => <Stepper key={which} label={me.partner ? (which ? t('Second commander') : t('First commander')) : t('Times cast')} hint={t('Next one costs {0} more', player.casts[which] * 2)} value={player.casts[which]} onChange={(by) => act({ type: 'cast', p, which, by })} />)}
          </div>
        </>
      )}

      <Heading>{t('Counters')}</Heading>
      <div className="grid grid-cols-1 min-[360px]:grid-cols-2 gap-2">
        {COUNTERS.map((c) => <Stepper key={c.id} label={c.label} value={player.counters[c.id] || 0} onChange={(by) => act({ type: 'counter', p, name: c.id, by })} />)}
      </div>

      <div className="flex flex-wrap gap-2 mt-4">
        {status(state.monarch === p, Crown, t('Monarch'), () => act({ type: 'monarch', p: state.monarch === p ? null : p }))}
        {status(state.initiative === p, Castle, t('Initiative'), () => act({ type: 'initiative', p: state.initiative === p ? null : p }))}
        {status(player.blessing, Landmark, t('City\'s blessing'), () => act({ type: 'blessing', p, on: !player.blessing }))}
      </div>

      {state.sides.length > 1 && (
        <>
          <Heading>{t('Each opponent loses')}</Heading>
          <Stepper label={t('Life')} value={drain} onChange={(by) => setDrain((n) => Math.max(1, n + by))} />
          <div className="mt-2"><Choices label={t('What you gain')} value={gain} onChange={setGain} options={[{ id: 'none', label: t('Gain nothing') }, { id: 'same', label: t('Gain {0}', drain) }, { id: 'total', label: t('Gain all they lose') }]} /></div>
          <Primary className="w-full mt-2" onClick={() => { act({ type: 'drain', p, by: drain, gain }); onClose(); }}>{t('Drain')}</Primary>
        </>
      )}

      <div className="grid grid-cols-2 gap-2 mt-6">
        <Plain onClick={() => setEditing(true)} className="inline-flex items-center justify-center gap-2"><Pencil size={15} /> {t('Edit player')}</Plain>
        {side.out && !side.conceded
          ? <Plain onClick={() => { act({ type: 'spare', p }); onClose(); }}>{t('Can\'t lose')}</Plain>
          : <Plain onClick={() => { act({ type: 'concede', p, on: !side.conceded }); onClose(); }} className="inline-flex items-center justify-center gap-2"><Flag size={15} /> {side.conceded ? t('Back in the game') : t('Concede')}</Plain>}
        {hasTurns(config) && state.active !== null && !side.out && <Plain className="col-span-2" onClick={() => { act({ type: 'turn', p }); onClose(); }}>{state.active === index ? t('Take an extra turn') : t('Give them the turn')}</Plain>}
      </div>
    </TablePanel>
  );
}
