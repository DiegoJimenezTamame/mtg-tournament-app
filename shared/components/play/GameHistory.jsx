import React, { useMemo } from 'react';
import { clock, hasTurns, historyOf, sideName, sidesOf, stateOf } from '@/lib/game';
import { t } from '@/lib/i18n';

const W = 340;
const H = 150;
const line = (color) => `color-mix(in srgb, ${color} 55%, white)`;

/** Every life total over time. */
function LifeChart({ game, chart, end }) {
  const sides = sidesOf(game.config);
  const lives = chart.flat().map((c) => c.life);
  const top = Math.max(...lives, 1);
  const low = Math.min(...lives, 0);
  const x = (at) => 26 + (at / (end || 1)) * (W - 32);
  const y = (life) => 8 + ((top - life) / (top - low)) * (H - 16);
  return (
    <figure>
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={t('Life totals over the game')} className="w-full">
        {[top, 0].map((v) => <g key={v}><line x1="26" x2={W} y1={y(v)} y2={y(v)} stroke="rgb(var(--line))" /><text x="22" y={y(v) + 4} textAnchor="end" fontSize="11" fill="rgb(var(--muted))">{v}</text></g>)}
        {chart.map((points, i) => {
          const path = points.map((c, k) => (k ? `H${x(c.at)}V${y(c.life)}` : `M${x(0)} ${y(c.life)}`)).join('') + `H${x(end)}`;
          return <path key={i} d={path} fill="none" stroke={line(game.config.players[sides[i][0]].color)} strokeWidth="2.5" strokeLinejoin="round" />;
        })}
      </svg>
      <figcaption className="flex flex-wrap gap-x-4 gap-y-1 text-xs">
        {sides.map((members, i) => <span key={i} className="inline-flex items-center gap-1.5"><i className="w-3 h-1 rounded" style={{ background: line(game.config.players[members[0]].color) }} />{sideName(game.config, members)}</span>)}
      </figcaption>
    </figure>
  );
}

export default function GameHistory({ game }) {
  const { lines, chart, end, state } = useMemo(() => {
    const now = Date.now();
    return { ...historyOf(game), end: now - game.started, state: stateOf(game, now) };
  }, [game]);
  if (!lines.length) return <p className="py-8 text-center text-sm text-muted-foreground">{t('Nothing has happened yet.')}</p>;
  const { config } = game;
  return (
    <div className="space-y-5">
      <LifeChart game={game} chart={chart} end={end} />
      {hasTurns(config) && state.round > 0 && (
        <table className="w-full text-sm">
          <thead className="text-xs text-muted-foreground text-left"><tr><th className="font-medium pb-1">{t('Time')}</th><th className="font-medium pb-1 text-right">{t('Total')}</th><th className="font-medium pb-1 text-right">{t('Per turn')}</th></tr></thead>
          <tbody>
            {state.sides.map((side, i) => {
              const turns = side.turns + (state.active === i ? 1 : 0);
              return <tr key={i} className="border-t border-border"><td className="py-1.5">{sideName(config, side.members)}</td><td className="text-right tabular-nums">{clock(side.used)}</td><td className="text-right tabular-nums">{turns ? clock(side.used / turns) : ''}</td></tr>;
            })}
          </tbody>
        </table>
      )}
      <ol className="text-sm">
        {[...lines].reverse().map((l, i, all) => (
          <React.Fragment key={i}>
            {l.round > 0 && l.round !== all[i - 1]?.round && <li className="group-name mt-4 mb-1">{t('Round {0}', l.round)}</li>}
            <li className="flex gap-3 py-1"><span className="w-12 flex-shrink-0 text-right text-muted-foreground tabular-nums">{clock(l.at)}</span><span>{l.text}</span></li>
          </React.Fragment>
        ))}
      </ol>
    </div>
  );
}
