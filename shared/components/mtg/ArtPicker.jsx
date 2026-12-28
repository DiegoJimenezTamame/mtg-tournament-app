import React, { useEffect, useState } from 'react';
import { Loader2, X } from 'lucide-react';
import { t } from '@/lib/i18n';
import { autocomplete, getCardByName, getImageUrl, getPrintingsOf } from '@/lib/scryfall';

const field = 'w-full h-11 px-3 rounded-xl bg-secondary text-sm focus:outline-none focus:ring-2 focus:ring-action/50';
const artistOf = (card) => card.artist || card.card_faces?.[0]?.artist || '';

/**
 * Chooses the artwork of a card. value: { art, artName, artist } or nothing.
 * suggested: card names to offer before anything is typed.
 */
export default function ArtPicker({ value, onChange, suggested = [], placeholder = 'Atraxa' }) {
  const [text, setText] = useState('');
  const [names, setNames] = useState([]);
  const [arts, setArts] = useState(null);     // every artwork of the chosen card
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState('');

  useEffect(() => {
    if (text.trim().length < 3) { setNames([]); return undefined; }
    let current = true;
    const timer = setTimeout(() => autocomplete(text.trim()).then(({ data }) => current && setNames(data || []), () => current && setProblem(t('Could not search. Check your connection.'))), 250);
    return () => { current = false; clearTimeout(timer); };
  }, [text]);

  const choose = (card) => onChange({ art: getImageUrl(card, 'art_crop'), artName: card.name, artist: artistOf(card) });
  const pick = async (name) => {
    setProblem('');
    setBusy(true);
    try {
      const card = await getCardByName(name);
      if (!getImageUrl(card, 'art_crop')) throw new Error(t('This card has no picture'));
      choose(card);
      setText('');
      const seen = new Set();
      const different = (await getPrintingsOf({ oracle: card.oracle_id, name: card.name }).catch(() => [])).filter((c) => {
        const id = c.illustration_id || c.card_faces?.[0]?.illustration_id;
        if (!id || seen.has(id) || !getImageUrl(c, 'art_crop')) return false;
        return seen.add(id);
      });
      setArts(different.length > 1 ? different : null);
    } catch (e) {
      setProblem(e instanceof TypeError ? t('Could not load the card. Check your connection.') : e.message);
    }
    setBusy(false);
  };

  const offered = text.trim().length < 3 ? suggested.filter((n) => n.toLowerCase().includes(text.trim().toLowerCase())).slice(0, 6) : names.slice(0, 6);
  return (
    <div>
      {value?.art && (
        <div className="relative rounded-xl overflow-hidden h-28 mb-2">
          <img src={value.art} alt="" className="w-full h-full object-cover object-[50%_25%]" />
          <span className="absolute left-0 bottom-0 px-2 py-1 text-[11px] bg-black/70 text-white">{value.artName}{value.artist && t(', art by {0}', value.artist)}</span>
          <button type="button" aria-label={t('Remove the picture')} onClick={() => { setArts(null); onChange({ art: '', artName: '', artist: '' }); }} className="absolute right-1.5 top-1.5 w-9 h-9 rounded-lg bg-black/70 text-white flex items-center justify-center"><X size={18} /></button>
        </div>
      )}
      {arts && value?.art && (
        <div role="radiogroup" aria-label={t('Artwork')} className="flex gap-2 overflow-x-auto pb-2 [scrollbar-width:none]">
          {arts.map((c) => { const art = getImageUrl(c, 'art_crop'); return <button key={c.id} type="button" role="radio" aria-checked={art === value.art} aria-label={c.set_name} onClick={() => choose(c)} className={`w-24 h-[4.4rem] flex-shrink-0 rounded-lg overflow-hidden border-[3px] ${art === value.art ? 'border-action' : 'border-transparent'}`}><img src={art} alt="" loading="lazy" className="w-full h-full object-cover" /></button>; })}
        </div>
      )}
      <div className="relative">
        <input aria-label={t('Card')} value={text} onChange={(e) => { setText(e.target.value); setProblem(''); }} placeholder={value?.art ? t('Another card') : placeholder} autoComplete="off" autoCorrect="off" maxLength={80} className={field} />
        {busy && <Loader2 size={17} className="absolute right-3 top-3 animate-spin text-action" />}
      </div>
      {offered.length > 0 && !(value?.art && !text) && (
        <div className="flex flex-wrap gap-1.5 mt-2">
          {offered.map((o) => <button key={o} type="button" onPointerDown={(e) => e.preventDefault()} onClick={() => pick(o)} className="h-9 px-3 rounded-lg bg-secondary text-sm truncate max-w-full">{o}</button>)}
        </div>
      )}
      {problem && <p role="alert" className="text-xs text-bad mt-1.5">{problem}</p>}
    </div>
  );
}
