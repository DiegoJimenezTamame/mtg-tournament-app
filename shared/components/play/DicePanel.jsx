import React, { useState } from 'react';
import { TablePanel } from './Facing';
import Stepper from './Stepper';
import { Heading, Plain, Primary } from '@/components/mtg/BottomSheet';
import { act } from '@/lib/gameStore';
import { still } from '@/lib/mascot';
import { flip, roll } from '@/lib/random';
import { getSettings } from '@/lib/settings';
import Throw, { hundred } from '@/throws/Throw';
import { t } from '@/lib/i18n';

const DICE = [4, 6, 8, 10, 12, 20, 100];
const words = [t('Heads'), t('Tails')];
const times = (n, f) => Array.from({ length: n }, f);

export default function DicePanel({ onClose }) {
  const [count, setCount] = useState(1);
  const [sides, setSides] = useState(3);
  const [result, setResult] = useState(null);
  const [landed, setLanded] = useState(false);

  const show = (big, small, things, wait) => {
    setLanded(false);
    setResult({ big, small, things, wait });
    act({ type: 'note', text: `${small}: ${big}` });
  };
  const throwDice = (n) => {
    const got = times(count, () => roll(n));
    show(got.length > 1 ? `${got.reduce((a, b) => a + b)}` : `${got[0]}`, got.length > 1 ? `${count} d${n} (${got.join(', ')})` : `d${n}`, got.flatMap((value) => (n === 100 ? hundred(value) : [{ sides: n, value }])));
  };
  const toss = () => {
    const got = times(count, flip);
    const heads = got.filter((f) => f === 'Heads').length;
    show(got.length > 1 ? t('{0} heads, {1} tails', heads, got.length - heads) : t(got[0]), got.length > 1 ? t('{0} coins', count) : t('Coin'), got.map((f) => ({ kind: 'coin', heads: f === 'Heads', words })));
  };
  const untilTails = () => {
    let won = 0;
    while (flip() === 'Heads') won += 1;
    show(t('{0} heads', won), t('Flipped until tails'), Array.from({ length: Math.min(won, 19) + 1 }, (_, i) => ({ kind: 'coin', heads: i < Math.min(won, 19), words })), 260);
  };

  const alone = result?.things.length === 1 && result.things[0].kind === 'coin';   // it says itself what it shows

  return (
    <TablePanel title={t('Dice and coin')} onClose={onClose}>
      <div className="relative h-52 rounded-xl bg-secondary overflow-hidden flex flex-col items-center justify-end text-center px-3 pb-2">
        {result
          ? <Throw things={result.things} wait={result.wait} animate={!still()} onLand={() => { setLanded(true); if (getSettings().vibrate) navigator.vibrate?.(18); }} room={alone ? 0.96 : 0.69} className="absolute inset-0 w-full h-full" />
          : <span className="my-auto text-sm text-muted-foreground">{t('Tap a die or the coin')}</span>}
        <div aria-live="polite" className="relative min-h-[3.4rem]">
          {landed && alone && <span className="sr-only">{result.big}</span>}
          {landed && !alone && <><p className="title !text-[1.7rem] leading-tight animate-in zoom-in-75 duration-200">{result.big}</p><p className="text-xs text-muted-foreground line-clamp-1">{result.small}</p></>}
        </div>
      </div>
      <Stepper className="mt-3" label={t('How many at once')} value={count} onChange={(by) => setCount((n) => Math.min(20, Math.max(1, n + by)))} />
      <Heading>{t('Coin')}</Heading>
      <div className="grid grid-cols-2 gap-2">
        <Primary onClick={toss}>{count > 1 ? t('Flip {0} coins', count) : t('Flip a coin')}</Primary>
        <Plain className="!h-11" onClick={untilTails}>{t('Flip until tails')}</Plain>
      </div>
      <Heading>{t('Dice')}</Heading>
      <div className="grid grid-cols-4 gap-2">
        {DICE.map((n) => <Plain key={n} className="!h-12 font-bold" onClick={() => throwDice(n)}>d{n}</Plain>)}
      </div>
      <div className="flex gap-2 mt-2">
        <Stepper className="flex-1" label={t('Sides')} value={sides} onChange={(by) => setSides((n) => Math.min(999, Math.max(2, n + by)))} />
        <Plain className="!h-12 font-bold" onClick={() => throwDice(sides)}>{t('Roll d{0}', sides)}</Plain>
      </div>
    </TablePanel>
  );
}
