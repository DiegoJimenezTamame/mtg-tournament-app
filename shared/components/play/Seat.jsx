import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Castle, Crown, Ellipsis, Landmark, Minus, Plus, Skull, Swords } from 'lucide-react';
import { COUNTER_ICONS } from './counterIcons';
import Facing from './Facing';
import { still } from '@/lib/mascot';
import { getSettings } from '@/lib/settings';
import { clock, clockOf, COUNTERS, LETHAL_COMMANDER, nameOf, sourcesOf } from '@/lib/game';
import { t } from '@/lib/i18n';
import Throw from '@/throws/Throw';

const HOLD = 450;
const REPEAT = 650;
const SWIPE = 45;

/** Movement as the seated player sees it, whatever way the seat is turned. */
function localMove(dx, dy, turn) {
  const a = (-turn * Math.PI) / 180;
  return [dx * Math.cos(a) - dy * Math.sin(a), dx * Math.sin(a) + dy * Math.cos(a)];
}

/** Half of a panel: tap for 1, hold for 10 at a time, swipe sideways to open the player. */
function Half({ sign, label, turn, onLife, onSwipe }) {
  const press = useRef(null);
  const [down, setDown] = useState(false);
  const stop = () => {
    clearTimeout(press.current?.timer);
    press.current = null;
    setDown(false);
  };
  useEffect(() => () => clearTimeout(press.current?.timer), []);

  const begin = (e) => {
    if (e.button) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    const repeat = () => {
      if (!press.current) return;
      press.current.held = true;
      onLife(sign * 10);
      press.current.timer = setTimeout(repeat, REPEAT);
    };
    press.current = { x: e.clientX, y: e.clientY, held: false, timer: setTimeout(repeat, HOLD) };
    setDown(true);
  };
  const move = (e) => {
    const p = press.current;
    if (!p || p.held) return;
    if (Math.hypot(e.clientX - p.x, e.clientY - p.y) > 14) clearTimeout(p.timer);
  };
  const end = (e) => {
    const p = press.current;
    if (!p) return;
    stop();
    if (p.held) return;
    const [dx, dy] = localMove(e.clientX - p.x, e.clientY - p.y, turn);
    if (Math.abs(dx) > SWIPE && Math.abs(dx) > Math.abs(dy)) onSwipe();
    else if (Math.hypot(dx, dy) < 25) onLife(sign);
  };
  const Icon = sign < 0 ? Minus : Plus;
  return (
    <button
      type="button" aria-label={label}
      onPointerDown={begin} onPointerMove={move} onPointerUp={end} onPointerCancel={stop} onContextMenu={(e) => e.preventDefault()}
      onClick={(e) => e.detail === 0 && onLife(sign)}
      className={`flex-1 flex items-center touch-none select-none ${sign < 0 ? 'justify-start pl-[4cqw]' : 'justify-end pr-[4cqw]'} ${down ? 'bg-white/10' : ''}`}
    >
      <Icon size={22} className="opacity-60" />
    </button>
  );
}

/** "−7" next to the total while someone keeps tapping. */
function useRecentChange(life) {
  const before = useRef(life);
  const [change, setChange] = useState(0);
  useEffect(() => {
    const by = life - before.current;
    before.current = life;
    if (by) setChange((c) => c + by);
  }, [life]);
  useEffect(() => {
    if (!change) return undefined;
    const timer = setTimeout(() => setChange(0), 2200);
    return () => clearTimeout(timer);
  }, [change]);
  return change;
}

const Chip = ({ children, label, className = '', style }) => (
  <span title={label} aria-label={label} style={style} className={`inline-flex items-center gap-1 h-6 px-1.5 rounded-md text-[13px] font-bold bg-black/40 ${className}`}>{children}</span>
);

/** Everything a player has besides life, small. */
function Chips({ config, state, p }) {
  const player = state.players[p];
  const casts = player.casts[0] + player.casts[1];
  return (
    <>
      {state.monarch === p && <Chip label={t('Monarch')}><Crown size={14} /></Chip>}
      {state.initiative === p && <Chip label={t('Initiative')}><Castle size={14} /></Chip>}
      {player.blessing && <Chip label={t('City\'s blessing')}><Landmark size={14} /></Chip>}
      {COUNTERS.filter((c) => player.counters[c.id]).map((c) => {
        const Icon = COUNTER_ICONS[c.id];
        return <Chip key={c.id} label={`${player.counters[c.id]} ${c.label}`}><Icon size={14} />{player.counters[c.id]}</Chip>;
      })}
      {config.commander && sourcesOf(config).filter((s) => player.damage[s.key]).map((s) => (
        <Chip key={s.key} label={t('{0} commander damage from {1}', player.damage[s.key], nameOf(config, s.from))} style={{ background: config.players[s.from].color }} className={`border ${player.damage[s.key] >= LETHAL_COMMANDER - 5 ? 'border-white' : 'border-white/40'}`}>
          <Swords size={13} />{player.damage[s.key]}
        </Chip>
      ))}
      {config.commander && casts > 0 && <Chip label={t('Commander tax {0}', player.casts.map((n) => n * 2).join(t(' and ')))}>{t('Tax {0}', config.players[p].partner ? player.casts.map((n) => n * 2).join('/') : casts * 2)}</Chip>}
    </>
  );
}

export default function Seat({ game, state, index, turn, roll, rolling, onLanded, onLife, onOpen, onEndTurn }) {
  const { config } = game;
  const side = state.sides[index];
  const change = useRecentChange(side.life);
  const names = side.members.map((p) => nameOf(config, p));
  const mine = state.active === index && !rolling;   // nobody knows before the dice lie still
  const last = roll?.rolls[roll.rolls.length - 1];
  const die = useMemo(() => (last ? [{ sides: 20, value: last }] : null), [last]);
  const time = config.timer.mode === 'round' ? null : clockOf(config, state, index);
  const life = (by) => {
    if (getSettings().vibrate) navigator.vibrate?.(Math.abs(by) > 1 ? 25 : 10);
    onLife(side.members[0], by);
  };

  return (
    <Facing turn={turn}>
      <section aria-label={names.join(t(' and '))} className="absolute inset-0 text-white [text-shadow:0_1px_3px_rgb(0_0_0/0.65)]">
        <div className={`absolute inset-0 flex ${side.out ? 'grayscale' : ''}`}>
          {side.members.map((p) => {
            const { color, art } = config.players[p];
            return (
              <span key={p} className="flex-1 relative overflow-hidden" style={{ background: color }}>
                {art && <img src={art} alt="" draggable="false" className="absolute inset-0 w-full h-full object-cover object-[50%_25%]" />}
                {art && <span className="absolute inset-0 bg-black/45" />}
              </span>
            );
          })}
        </div>
        <div className="absolute inset-0 flex">
          <Half sign={-1} label={t('{0}, lose 1 life', names.join(t(' and ')))} turn={turn} onLife={life} onSwipe={() => onOpen(side.members[0])} />
          <Half sign={1} label={t('{0}, gain 1 life', names.join(t(' and ')))} turn={turn} onLife={life} onSwipe={() => onOpen(side.members[0])} />
        </div>
        {side.out && <div className="absolute inset-0 bg-black/60 pointer-events-none" />}

        <div className="absolute inset-0 pointer-events-none flex flex-col items-center justify-center">
          {roll?.rolls.length > 0 ? (
            <>
              <Throw things={die} animate={!still()} onLand={onLanded} room={0.84} most={50} className={`absolute inset-0 w-full h-full transition-opacity ${roll.first || rolling ? '' : 'opacity-50'}`} />
              <span className="sr-only">{last}</span>
              {!rolling && roll.rolls.length > 1 && <span className="absolute top-10 text-sm">{t('after {0}', roll.rolls.slice(0, -1).join(', '))}</span>}
            </>
          ) : (
            <span className="relative">
              <output className={`life-total ${String(side.life).length > 2 ? 'life-total-long' : ''}`}>{side.life}</output>
              {change !== 0 && <span className="absolute left-full top-0 ml-1 text-xl font-bold">{change > 0 ? `+${change}` : `−${-change}`}</span>}
            </span>
          )}
          {roll?.first && !rolling && <span className="absolute top-1 px-3 py-0.5 rounded-lg text-sm bg-action text-action-on font-bold [text-shadow:none]">{t('Goes first')}</span>}
          {side.out && !roll && <span className="flex items-center gap-1.5 text-sm font-semibold"><Skull size={16} />{side.why}</span>}
        </div>

        <div className="absolute bottom-0 inset-x-0 flex flex-wrap-reverse items-center justify-center gap-x-1 pb-1 px-1 pointer-events-none">
          {side.members.map((p, i) => (
            <button key={p} type="button" onClick={() => onOpen(p)} aria-label={t('Counters and damage for {0}', names[i])} className="pointer-events-auto min-h-[36px] min-w-[44px] max-w-full px-1.5 flex flex-wrap items-center justify-center gap-1">
              <span className={`font-semibold truncate ${side.members.length > 1 ? 'text-xs max-w-[24cqw]' : 'text-sm max-w-[60cqw]'}`}>{names[i]}</span>
              <Chips config={config} state={state} p={p} />
              <Ellipsis size={18} className="opacity-80" />
            </button>
          ))}
          {time && <span className={`text-sm font-bold tabular-nums px-1.5 rounded-md ${time.down && time.ms < 0 ? 'bg-bad text-background [text-shadow:none]' : 'bg-black/40'}`}>{clock(time.ms)}</span>}
          {mine && !side.out && <button type="button" onClick={onEndTurn} className="pointer-events-auto h-9 px-3 ml-1 rounded-lg bg-action text-action-on text-sm font-bold [text-shadow:none] whitespace-nowrap">{t('End turn')}</button>}
        </div>
        {(mine || (roll?.first && !rolling)) && <div className="absolute inset-0 pointer-events-none border-[3px] border-action" />}
      </section>
    </Facing>
  );
}
