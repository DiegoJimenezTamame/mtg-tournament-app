import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ChevronRight } from 'lucide-react';
import PlayerForm from '@/components/play/PlayerForm';
import Stepper, { Choices } from '@/components/play/Stepper';
import BottomSheet, { Heading, Primary } from '@/components/mtg/BottomSheet';
import { Switch } from '@/components/ui/switch';
import { COLORS, nameOf, newGame, PRESETS, sidesOf, TIMERS, usualLife, usualPoison } from '@/lib/game';
import { knownNames, rememberNames, setGame, useGame } from '@/lib/gameStore';
import { useProfile } from '@/lib/profile';
import { getSettings, saveSettings } from '@/lib/settings';
import { layoutOf } from '@/lib/tableLayout';
import { Layouts } from './Table';
import { t } from '@/lib/i18n';

const LIVES = [20, 25, 30, 40, 60];
const seats = (old = []) => Array.from({ length: 8 }, (_, i) => old[i] || { name: '', deck: '', color: COLORS[i], art: '' });

function fromPreset(preset, players, timer) {
  const config = { preset: preset.id, count: preset.count, teamSize: preset.teamSize, shared: !!preset.shared, commander: preset.commander, layout: '', timer, players };
  return { ...config, life: usualLife(config), poison: usualPoison(config) };
}

const Toggle = ({ label, hint, checked, onChange }) => (
  <label className="flex items-center gap-4 min-h-[44px]">
    <span className="flex-1 text-sm font-medium">{label}{hint && <span className="block text-xs font-normal text-muted-foreground">{hint}</span>}</span>
    <Switch checked={checked} onCheckedChange={onChange} />
  </label>
);

/** Setting up a game on the life counter. */
export default function Play() {
  const navigate = useNavigate();
  const running = useGame();
  const [setup, setSetup] = useState(() => getSettings().game || fromPreset(PRESETS[1], seats(), { mode: 'off', minutes: 0 }));
  const [editing, setEditing] = useState(null);
  // The first seat is yours until it gets another name.
  const { profile } = useProfile();
  useEffect(() => {
    const [first] = setup.players;
    if (!profile?.username || first.name) return;
    const art = profile.avatar?.startsWith('http') ? profile.avatar : '';
    setSetup((s) => ({ ...s, players: [{ ...first, name: profile.username, art: first.art || art }, ...s.players.slice(1)] }));
  }, [profile]);   // eslint-disable-line react-hooks/exhaustive-deps
  const known = useMemo(knownNames, []);

  const change = (changes, rules = false) => {
    const next = { ...setup, ...changes };
    if (rules) Object.assign(next, { life: usualLife(next), poison: usualPoison(next) });
    setSetup(next);
    saveSettings({ game: next });
  };
  const pickPreset = (id) => change(fromPreset(PRESETS.find((p) => p.id === id), setup.players, setup.timer));
  const start = () => {
    const players = setup.players.slice(0, setup.count);
    rememberNames(players.map((p) => p.name));
    setGame(newGame({ ...setup, players }));
    navigate('/play/table');
  };

  const units = sidesOf(setup).length;
  const timer = TIMERS.find((t) => t.id === setup.timer.mode) || TIMERS[0];

  return (
    <div className="px-4 sm:px-6 py-4 max-w-2xl mx-auto pb-28">
      {running && (
        <div className="p-4 rounded-xl bg-card mb-6 flex items-center gap-3">
          <p className="flex-1 min-w-0 text-sm"><b className="block">{t('Game on the table')}</b><span className="text-muted-foreground line-clamp-2">{running.config.players.map((_, p) => nameOf(running.config, p)).join(', ')}</span></p>
          <Primary onClick={() => navigate('/play/table')}>{t('Continue')}</Primary>
        </div>
      )}

      <Choices label={t('Kind of game')} value={setup.preset} onChange={pickPreset} options={PRESETS} />

      <div className="grid gap-2 mt-5">
        {!setup.teamSize && setup.preset !== 'duel' && <Stepper label={t('Players')} value={setup.count} onChange={(by) => change({ count: Math.min(8, Math.max(1, setup.count + by)), layout: '' })} />}
        <Stepper label={t('Starting life')} value={setup.life} onChange={(by) => change({ life: Math.min(999, Math.max(1, setup.life + by)) })} />
      </div>
      <div className="mt-2"><Choices label={t('Starting life')} value={setup.life} onChange={(life) => change({ life })} options={[...new Set([...LIVES, usualLife(setup)])].sort((a, b) => a - b).map((n) => ({ id: n, label: `${n}` }))} /></div>

      <div className="mt-4 space-y-2">
        <Toggle label={t('Commander')} hint={t('Counts commander damage and tax')} checked={setup.commander} onChange={(commander) => change({ commander }, true)} />
        {setup.teamSize > 0 && <Toggle label={t('Teams share their life')} hint={t('Like Two-Headed Giant, with shared turns')} checked={setup.shared} onChange={(shared) => change({ shared, layout: '' }, true)} />}
      </div>

      <Heading>{t('Players')}</Heading>
      <div className="grid gap-2">
        {setup.players.slice(0, setup.count).map((p, i) => (
          <React.Fragment key={i}>
            {setup.teamSize > 0 && i % setup.teamSize === 0 && <p className={`text-xs text-muted-foreground ${i ? 'mt-2' : ''}`}>{t('Team {0}', i / setup.teamSize + 1)}</p>}
            <button onClick={() => setEditing(i)} className="h-14 rounded-xl bg-card flex items-center gap-3 pr-3 text-left overflow-hidden">
              <span className="w-14 h-full flex-shrink-0" style={{ background: p.color }}>{p.art && <img src={p.art} alt="" className="w-full h-full object-cover" />}</span>
              <span className="flex-1 min-w-0"><span className="block text-sm font-medium truncate">{nameOf(setup, i)}</span>{p.deck && <span className="block text-xs text-muted-foreground truncate">{p.deck}</span>}</span>
              <ChevronRight size={16} className="text-muted-foreground" />
            </button>
          </React.Fragment>
        ))}
      </div>

      {units > 1 && <><Heading>{t('Seats')}</Heading><Layouts count={units} teams={setup.teamSize > 0} value={layoutOf(units, setup.layout, setup.teamSize > 0).id} onChange={(layout) => change({ layout })} /></>}

      <Heading>{t('Clock')}</Heading>
      <Choices label={t('Clock')} value={timer.id} onChange={(id) => change({ timer: { mode: id, minutes: TIMERS.find((t) => t.id === id).minutes || 0 } })} options={TIMERS} />
      {timer.minutes && <Stepper className="mt-2" label={timer.id === 'chess' ? t('Minutes for each') : t('Minutes')} value={setup.timer.minutes} onChange={(by) => change({ timer: { ...setup.timer, minutes: Math.min(240, Math.max(1, setup.timer.minutes + by)) } })} />}
      <Stepper className="mt-2" label={t('Poison to lose')} value={setup.poison} onChange={(by) => change({ poison: Math.min(99, Math.max(1, setup.poison + by)) })} />

      <div className="fixed bottom-0 left-0 right-0 lg:left-72 p-4 bg-background border-t border-border z-20"><div className="max-w-2xl mx-auto"><Primary className="w-full !h-12 !text-base" onClick={start}>{running ? t('Start a new game') : t('Start')}</Primary></div></div>

      {editing !== null && (
        <BottomSheet title={nameOf(setup, editing)} onClose={() => setEditing(null)} footer={<Primary className="w-full" onClick={() => setEditing(null)}>{t('Done')}</Primary>}>
          <PlayerForm player={setup.players[editing]} commander={setup.commander} known={known} onChange={(next) => change({ players: setup.players.map((p, i) => (i === editing ? next : p)) })} />
        </BottomSheet>
      )}
    </div>
  );
}
