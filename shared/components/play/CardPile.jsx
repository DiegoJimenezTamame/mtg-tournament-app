import React, { useEffect, useState } from 'react';
import { Loader2, X } from 'lucide-react';
import { TablePanel } from './Facing';
import { Heading, Plain, Primary } from '@/components/mtg/BottomSheet';
import { act, setGame } from '@/lib/gameStore';
import { still } from '@/lib/mascot';
import { roll, shuffle } from '@/lib/random';
import Throw from '@/throws/Throw';
import { getImageUrl, searchCards } from '@/lib/scryfall';
import { t } from '@/lib/i18n';

const PILES = {
  plane: { title: t('Planechase'), layout: 'planar', query: '(t:plane or t:phenomenon) -t:planeswalker -is:funny include:extras', next: t('Planeswalk'), what: t('planes') },
  scheme: { title: t('Archenemy'), layout: 'scheme', query: 't:scheme -is:funny include:extras', next: t('Next scheme'), what: t('schemes') },
};

/** The planar die: an arrow to walk on, a star for chaos, four empty sides. */
const planar = (n) => ({ 1: '➜', 2: '✹' }[n] || '');

/** A shuffled pile of oversized cards from Scryfall: planes or schemes. */
export default function CardPile({ kind, game, onClose }) {
  const pile = PILES[kind];
  const saved = game.piles?.[kind];
  const [problem, setProblem] = useState('');
  const [die, setDie] = useState('');
  const [thrown, setThrown] = useState(null);
  const save = (next) => setGame({ ...game, piles: { ...game.piles, [kind]: next } });

  const load = async () => {
    setProblem('');
    try {
      const cards = [];
      for (let page = 1, more = true; more && page < 9; page++) {
        const result = await searchCards(pile.query, page);
        cards.push(...result.data);
        more = result.has_more;
      }
      const list = cards.filter((c) => c.layout === pile.layout && getImageUrl(c)).map((c) => ({ name: c.name, image: getImageUrl(c, 'large'), ongoing: /Ongoing/.test(c.type_line) || undefined }));
      if (!list.length) throw new Error(t('No cards found'));
      save({ cards: shuffle(list), at: 0, ongoing: [] });
    } catch (e) {
      setProblem(e instanceof TypeError ? t('The {0} come from Scryfall. Check your connection.', pile.what) : e.message);
    }
  };
  // Only the first time: afterwards the pile belongs to the game.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { if (!saved) load(); }, []);

  if (!saved) {
    return (
      <TablePanel title={pile.title} onClose={onClose}>
        {problem
          ? <div className="py-8 text-center"><p role="alert" className="text-sm text-bad mb-4">{problem}</p><Primary onClick={load}>{t('Try again')}</Primary></div>
          : <p className="py-12 flex items-center justify-center gap-2 text-sm text-muted-foreground"><Loader2 size={18} className="animate-spin" /> {t('Shuffling the {0}', pile.what)}</p>}
      </TablePanel>
    );
  }

  const card = saved.cards[saved.at];
  const go = (by) => {
    const at = (saved.at + by + saved.cards.length) % saved.cards.length;
    setDie('');
    setThrown(null);
    save({ ...saved, at, ongoing: by > 0 && card.ongoing ? [...saved.ongoing, card] : saved.ongoing });
  };
  const rollPlanar = () => {
    const n = roll(6);
    const text = n === 1 ? t('Planeswalk') : n === 2 ? t('Chaos ensues') : t('Nothing happens');
    setDie('');
    setThrown({ text, things: [{ sides: 6, value: n, label: planar }] });
    act({ type: 'note', text: t('Planar die: {0}', text) });
  };
  const sideways = kind === 'plane';

  return (
    <TablePanel title={pile.title} onClose={onClose}>
      {sideways ? (
        <div className="relative w-full overflow-hidden rounded-xl bg-secondary" style={{ aspectRatio: '936 / 672', containerType: 'size' }}>
          <img key={card.image} src={card.image} alt={card.name} className="absolute left-1/2 top-1/2 max-w-none" style={{ width: '100cqh', height: '100cqw', transform: 'translate(-50%, -50%) rotate(90deg)' }} />
        </div>
      ) : <img key={card.image} src={card.image} alt={card.name} className="mx-auto max-h-[60vh] rounded-xl" />}
      <p className="text-center text-sm mt-2">{card.name} <span className="text-muted-foreground">{t('{0} of {1}', saved.at + 1, saved.cards.length)}</span></p>
      {thrown && <Throw things={thrown.things} animate={!still()} onLand={() => setDie(thrown.text)} className="block w-full h-24 mt-2" />}
      {sideways && <Plain disabled={thrown && !die} className="w-full !h-11 mt-3" onClick={rollPlanar}>{die ? <span aria-live="polite"><b>{die}</b>{t(', roll again')}</span> : t('Roll the planar die')}</Plain>}
      <div className="grid grid-cols-3 gap-2 mt-2">
        <Plain className="!h-11" onClick={() => go(-1)}>{t('Back')}</Plain>
        <Primary className="col-span-2" onClick={() => go(1)}>{pile.next}</Primary>
      </div>
      {saved.ongoing.length > 0 && (
        <>
          <Heading>{t('Ongoing schemes')}</Heading>
          {saved.ongoing.map((c, i) => (
            <div key={`${c.name}${i}`} className="flex items-center gap-3 mb-2">
              <img src={c.image} alt="" className="w-16 rounded" /><span className="flex-1 text-sm">{c.name}</span>
              <button aria-label={t('Abandon {0}', c.name)} onClick={() => save({ ...saved, ongoing: saved.ongoing.filter((_, j) => j !== i) })} className="w-11 h-11 flex items-center justify-center text-muted-foreground"><X size={18} /></button>
            </div>
          ))}
        </>
      )}
      <button onClick={() => save({ ...saved, cards: shuffle(saved.cards), at: 0, ongoing: [] })} className="block mx-auto mt-4 h-11 px-4 text-sm text-muted-foreground">{t('Shuffle and start over')}</button>
    </TablePanel>
  );
}
