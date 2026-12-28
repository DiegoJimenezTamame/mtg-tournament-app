import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { Dices, DoorOpen, Flag, History, LayoutGrid, Menu, Moon, Pause, Play as PlayIcon, Redo2, RotateCcw, Scale, Sparkles, Sun, Undo2, UserCheck, Zap } from 'lucide-react';
import CardPile from '@/components/play/CardPile';
import DicePanel from '@/components/play/DicePanel';
import { TablePanel } from '@/components/play/Facing';
import GameHistory from '@/components/play/GameHistory';
import PlayerPanel from '@/components/play/PlayerPanel';
import Seat from '@/components/play/Seat';
import Stepper from '@/components/play/Stepper';
import TouchPicker from '@/components/play/TouchPicker';
import { Heading, Plain, Primary } from '@/components/mtg/BottomSheet';
import { feedback, setTable } from '@/lib/device';
import { clock, clockOf, newGame, sideName, stateOf, teamName } from '@/lib/game';
import { act, redoLast, setGame, undoLast, useGame } from '@/lib/gameStore';
import { still } from '@/lib/mascot';
import { highRoll, roll } from '@/lib/random';
import { getSettings } from '@/lib/settings';
import { layoutOf, layoutsFor } from '@/lib/tableLayout';
import { t } from '@/lib/i18n';

const MANA = [['W', t('White')], ['U', t('Blue')], ['B', t('Black')], ['R', t('Red')], ['G', t('Green')], ['C', t('Colorless')]];
const HIDE_ROLL = 6000;

/** The game itself, full screen, with everyone's panel turned towards them. */
export default function Table() {
  const game = useGame();
  return game ? <Board game={game} /> : <Navigate to="/play" replace />;
}

function Board({ game }) {
  const { config } = game;
  const navigate = useNavigate();
  const [now, setNow] = useState(Date.now());
  const [panel, setPanel] = useState(null);     // { name, p }
  const [rolls, setRolls] = useState(null);     // { rolls, winner } while shown on the seats
  const [rolling, setRolling] = useState(false);   // the dice of who goes first are in the air
  const [looked, setLooked] = useState(null);   // the finished position the players dismissed
  const board = useRef(null);
  const leaving = useRef(false);

  const timed = config.timer.mode !== 'off';
  useEffect(() => { setTable(true); return () => { setTable(false); }; }, []);
  useEffect(() => {
    if (!timed) return undefined;
    const timer = setInterval(() => setNow(Date.now()), 500);
    return () => clearInterval(timer);
  }, [timed]);

  const state = useMemo(() => stateOf(game, timed ? Math.max(now, game.started) : null), [game, now, timed]);
  const layout = layoutOf(state.sides.length, config.layout, !!config.teamSize);
  const close = () => setPanel(null);
  const open = (name, p) => setPanel({ name, p });

  // One beep when a clock reaches zero.
  const time = clockOf(config, state);
  const out = !!time?.down && time.ms < 0;
  const beeped = useRef(out);
  useEffect(() => {
    if (out && !beeped.current) feedback(getSettings());
    beeped.current = out;
  }, [out]);

  useEffect(() => {
    if (!rolls) return undefined;
    const timer = setTimeout(() => setRolls(null), HIDE_ROLL);
    return () => clearTimeout(timer);
  }, [rolls]);

  const goesFirst = (index, list = []) => {
    setRolls({ rolls: list, winner: index });
    setRolling(list.length > 0 && !still());
    act({ type: 'first', p: state.sides[index].members[0] });
    close();
  };
  const touched = (x, y) => {
    const box = board.current.getBoundingClientRect();
    const col = Math.min(layout.cols, Math.floor(((x - box.left) / box.width) * layout.cols) + 1);
    const row = Math.min(layout.rows, Math.floor(((y - box.top) / box.height) * layout.rows) + 1);
    goesFirst(layout.seats.findIndex((s) => col >= s.col && col < s.col + s.colSpan && row >= s.row && row < s.row + s.rowSpan));
  };

  const again = () => {
    setLooked(null);
    setRolls(null);
    close();
    setGame(newGame(config));
  };
  const end = () => {
    leaving.current = true;
    navigate('/play', { replace: true });
    setGame(null);
  };

  const spot = game.events.length;
  const result = state.winner === null ? t('Nobody is left') : `${teamName(config, state.winner)} ${config.teamSize ? t('win') : t('wins')}`;
  const day = { null: { Icon: Sun, label: t('Day and night'), next: 'day' }, day: { Icon: Moon, label: t('Make it night'), next: 'night' }, night: { Icon: Sun, label: t('Make it day'), next: 'day' } }[state.day];
  const tile = (Icon, label, onClick, disabled) => (
    <Plain key={label} disabled={disabled} onClick={onClick} className="!h-[4.25rem] flex flex-col items-center justify-center gap-1 !px-1 text-center leading-tight !text-[13px]"><Icon size={20} />{label}</Plain>
  );

  return (
    <div className="fixed inset-0 z-30 bg-black">
      <div ref={board} className="absolute inset-0 grid gap-1" style={{ gridTemplateColumns: `repeat(${layout.cols}, minmax(0, 1fr))`, gridTemplateRows: `repeat(${layout.rows}, minmax(0, 1fr))` }}>
        {layout.seats.map((s, i) => (
          <div key={i} className="relative rounded-xl overflow-hidden" style={{ gridColumn: `${s.col} / span ${s.colSpan}`, gridRow: `${s.row} / span ${s.rowSpan}` }}>
            <Seat
              game={game} state={state} index={i} turn={s.turn}
              roll={rolls && (rolls.rolls.length || rolls.winner === i) ? { rolls: rolls.rolls[i] || [], first: rolls.winner === i } : null}
              rolling={!!rolls && rolling} onLanded={() => setRolling(false)}
              onLife={(p, by) => { setRolls(null); act({ type: 'life', p, by }); }}
              onOpen={(p) => open('player', p)}
              onEndTurn={() => act({ type: 'turn' })}
            />
          </div>
        ))}
      </div>

      <div className={`absolute left-1/2 -translate-x-1/2 flex items-center rounded-full bg-background text-foreground border-2 border-black shadow-lg ${state.sides.length === 1 ? 'top-3' : 'top-1/2 -translate-y-1/2'}`}>
        <button aria-label={t('Undo')} disabled={!game.events.length} onClick={undoLast} className="w-11 h-11 flex items-center justify-center disabled:opacity-35"><Undo2 size={19} /></button>
        {config.timer.mode === 'round' && <span className={`text-sm font-bold tabular-nums ${out ? 'text-bad' : ''}`}>{clock(time.ms)}</span>}
        {state.round > 0 && <span className="text-sm font-bold tabular-nums" aria-label={t('Round {0}', state.round)}>R{state.round}</span>}
        {state.day === 'day' && <Sun size={17} className="mx-1 text-action" aria-label={t('Day')} />}
        {state.day === 'night' && <Moon size={17} className="mx-1 text-pick-text" aria-label={t('Night')} />}
        {state.paused && <Pause size={17} className="mx-1 text-action" aria-label={t('Paused')} />}
        <button aria-label={t('Game menu')} onClick={() => open('menu')} className="w-11 h-11 flex items-center justify-center"><Menu size={20} /></button>
      </div>

      {panel?.name === 'player' && <PlayerPanel key={panel.p} game={game} state={state} p={panel.p} turn={layout.seats[state.sides.findIndex((s) => s.members.includes(panel.p))].turn} onClose={close} />}
      {panel?.name === 'dice' && <DicePanel onClose={close} />}
      {panel?.name === 'touch' && <TouchPicker onPick={touched} onClose={close} />}
      {['plane', 'scheme'].includes(panel?.name) && <CardPile kind={panel.name} game={game} onClose={close} />}
      {panel?.name === 'history' && <TablePanel title={t('This game')} onClose={close}><GameHistory game={game} /></TablePanel>}

      {panel?.name === 'menu' && (
        <TablePanel title={t('Game')} onClose={close}>
          <div className="grid grid-cols-3 gap-2">
            {tile(Undo2, t('Undo'), undoLast, !game.events.length)}
            {tile(Redo2, t('Redo'), redoLast, !game.undone?.length)}
            {tile(History, t('History'), () => open('history'))}
            {tile(Dices, t('Dice and coin'), () => open('dice'))}
            {state.sides.length > 1 && tile(UserCheck, t('Who starts'), () => open('first'))}
            {tile(day.Icon, day.label, () => { act({ type: 'day', to: day.next }); close(); })}
            {tile(Zap, t('Storm and mana'), () => open('mana'))}
            {tile(Sparkles, t('Planechase'), () => open('plane'))}
            {tile(Sparkles, t('Archenemy'), () => open('scheme'))}
            {timed && tile(state.paused ? PlayIcon : Pause, state.paused ? t('Continue') : t('Pause clock'), () => { act({ type: 'pause', on: !state.paused }); close(); })}
            {state.sides.length > 1 && tile(LayoutGrid, t('Seats'), () => open('layout'))}
            {tile(RotateCcw, t('Start again'), () => open('restart'))}
            {tile(Flag, t('End game'), () => open('end'))}
            {tile(Scale, t('Rules of a card'), () => navigate('/rules'))}
            {tile(DoorOpen, t('Leave table'), () => navigate('/play', { replace: true }))}
          </div>
          <p className="text-xs text-muted-foreground mt-4">{t('Tap a panel for 1 life, hold it for 10. Swipe sideways or tap the dots for damage and counters. Leaving the table keeps the game.')}</p>
        </TablePanel>
      )}

      {panel?.name === 'first' && (
        <TablePanel title={t('Who starts')} onClose={close}>
          <div className="grid gap-2">
            <Primary onClick={() => { const r = highRoll(state.sides.length); goesFirst(r.winner, r.rolls); }}>{t('Everyone rolls a d20')}</Primary>
            <Plain className="!h-11" onClick={() => goesFirst(roll(state.sides.length) - 1)}>{t('Pick someone at random')}</Plain>
            <Plain className="!h-11" onClick={() => open('touch')}>{t('Everyone touches the screen')}</Plain>
          </div>
          <Heading>{t('Or choose')}</Heading>
          <div className="grid gap-2">{state.sides.map((s, i) => <Plain key={i} className="!h-11 truncate" onClick={() => goesFirst(i)}>{sideName(config, s.members)}</Plain>)}</div>
        </TablePanel>
      )}

      {panel?.name === 'mana' && (
        <TablePanel title={t('Storm and mana')} onClose={close}>
          <Stepper label={t('Storm')} hint={t('Spells cast this turn')} value={state.storm} onChange={(by) => act({ type: 'storm', by })} />
          <Heading>{t('Mana')}</Heading>
          <div className="grid grid-cols-1 min-[360px]:grid-cols-2 gap-2">{MANA.map(([color, label]) => <Stepper key={color} label={label} value={state.mana[color] || 0} onChange={(by) => act({ type: 'mana', color, by })} />)}</div>
          <Plain className="w-full mt-3" onClick={() => act({ type: 'clear' })}>{t('Clear')}</Plain>
          {state.active !== null && <p className="text-xs text-muted-foreground mt-3">{t('Clears by itself at the end of the turn.')}</p>}
        </TablePanel>
      )}

      {panel?.name === 'layout' && (
        <TablePanel title={t('Seats')} onClose={close}>
          <Layouts count={state.sides.length} teams={!!config.teamSize} value={layout.id} onChange={(id) => { setGame({ ...game, config: { ...config, layout: id } }); close(); }} />
        </TablePanel>
      )}

      {(panel?.name === 'end' || panel?.name === 'restart') && (
        <TablePanel title={panel.name === 'end' ? t('End the game?') : t('Start again?')} onClose={close}>
          <div className="grid gap-2">
            <Primary onClick={panel.name === 'end' ? end : again}>{panel.name === 'end' ? t('End it') : t('Start again')}</Primary>
            <Plain className="!h-11" onClick={close}>{t('Keep playing')}</Plain>
          </div>
        </TablePanel>
      )}

      {state.over && !panel && looked !== spot && !leaving.current && (
        <TablePanel title={result} onClose={() => setLooked(spot)}>
          <div className="grid gap-2">
            <Primary onClick={again}>{t('Play again')}</Primary>
            <Plain className="!h-11" onClick={end}>{t('Finish')}</Plain>
            <Plain className="!h-11" onClick={undoLast}>{t('Undo the last change')}</Plain>
          </div>
        </TablePanel>
      )}
    </div>
  );
}

/** Little drawings of who sits where. */
export function Layouts({ count, teams, value, onChange }) {
  return (
    <div role="radiogroup" aria-label={t('Seats')} className="flex flex-wrap gap-3">
      {layoutsFor(count, teams).map((l) => (
        <button key={l.id} type="button" role="radio" aria-checked={value === l.id} onClick={() => onChange(l.id)} className={`p-2 rounded-xl text-xs text-center w-[88px] ${value === l.id ? 'bg-pick text-foreground' : 'bg-secondary text-muted-foreground'}`}>
          <span className="mx-auto mb-1.5 w-12 h-[76px] grid gap-0.5" style={{ gridTemplateColumns: `repeat(${l.cols}, 1fr)`, gridTemplateRows: `repeat(${l.rows}, 1fr)` }}>
            {l.seats.map((s, i) => (
              <i key={i} className="rounded-[3px] bg-background/70 flex items-center justify-center overflow-hidden text-foreground text-[10px] font-bold not-italic" style={{ gridColumn: `${s.col} / span ${s.colSpan}`, gridRow: `${s.row} / span ${s.rowSpan}` }}><b style={{ transform: `rotate(${s.turn}deg)` }}>{i + 1}</b></i>
            ))}
          </span>
          {l.label}
        </button>
      ))}
    </div>
  );
}
