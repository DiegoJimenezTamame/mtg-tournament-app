import React from 'react';
import { Heading } from '@/components/mtg/BottomSheet';
import { Choices } from '@/components/play/Stepper';
import { t } from '@/lib/i18n';
import { FORMATS, formatName, kindName, kindOf, KINDS } from '~/lib/words';

const HINTS = { constructed: t('One against one, with a deck from home'), limited: t('One against one, with draft tables before round 1'), sealed: t('One against one, with boosters opened there'), giant: t('Teams of two that share their life'), commander: t('Tables of four, or three when it doesn\'t add up') };
const usual = (kind) => ({ structure: kind === 'commander' ? 'pods' : 'swiss', cut: 0, bestOf: kind === 'giant' || kind === 'commander' ? 1 : 3, minutes: kind === 'commander' ? 80 : 50 });

/** What is played. Once it has started only the format can change, not who sits with whom. */
export default function Kind({ value, set, started = false }) {
  const kind = kindOf(value);
  const pick = (next) => next !== kind && set({ kind: next, format: FORMATS[next][0], draft: null, ...((next === 'commander' || kind === 'commander' || next === 'giant' || kind === 'giant') && usual(next)) });
  return (
    <>
      {!started && (
        <>
          <Heading>{t('What is played')}</Heading>
          <div role="radiogroup" aria-label={t('What is played')} className="grid gap-2">
            {KINDS.map((k) => (
              <button key={k} type="button" role="radio" aria-checked={kind === k} onClick={() => pick(k)} className={`min-h-[58px] px-4 py-2 rounded-xl text-left bg-secondary ${kind === k ? 'ring-2 ring-action' : ''}`}>
                <span className="block text-[15px] font-medium">{kindName(k)}</span><span className="block text-xs text-muted-foreground">{HINTS[k]}</span>
              </button>
            ))}
          </div>
        </>
      )}
      {FORMATS[kind].length > 1 && <><Heading>{t('Format')}</Heading><Choices label={t('Format')} value={value.format} onChange={(format) => set({ format })} options={FORMATS[kind].map((f) => ({ id: f, label: formatName(f) }))} /></>}
    </>
  );
}
