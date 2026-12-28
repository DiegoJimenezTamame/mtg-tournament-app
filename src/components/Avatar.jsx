import React, { useEffect, useRef, useState } from 'react';
import { Loader2, Search, UserRound } from 'lucide-react';
import BottomSheet, { Plain, Primary } from '@/components/mtg/BottomSheet';
import { t } from '@/lib/i18n';
import { autocomplete, getCardByName, getPrintingsOf } from '@/lib/scryfall';
import { Note } from '~/components/Page';

const FAMOUS = ['Serra Angel', 'Shivan Dragon', 'Liliana of the Veil', 'Llanowar Elves', 'Snapcaster Mage', 'Black Lotus'];

/** The user's picture: the artwork of a card. art: { url, card, artist } or null. */
export default function Avatar({ art, className = 'w-24 h-24', icon = 40 }) {
  return (
    <span className={`flex-shrink-0 rounded-full bg-secondary grid place-items-center overflow-hidden ${className}`}>
      {art ? <img src={art.url} alt="" className="w-full h-full object-cover object-[50%_30%]" /> : <UserRound size={icon} strokeWidth={1.8} className="text-muted-foreground" />}
    </span>
  );
}

/** Every different artwork among printings, with both sides of a card that has two. */
function artworks(cards) {
  const seen = new Set();
  return cards.flatMap((c) => (c.image_uris ? [c] : c.card_faces || []).map((side) => ({
    id: side.illustration_id || side.image_uris?.art_crop,
    url: side.image_uris?.art_crop, card: side.name || c.name, artist: side.artist || c.artist || '',
  }))).filter((a) => a.url && !seen.has(a.id) && seen.add(a.id));
}

/** Type a card, choose one of its artworks. */
export function AvatarSheet({ art, onSave, onClose }) {
  const [text, setText] = useState('');
  const [names, setNames] = useState([]);
  const [arts, setArts] = useState(null);
  const [chosen, setChosen] = useState(art);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState('');
  const last = useRef(0);
  const picked = useRef('');
  useEffect(() => {
    if (text.trim().length < 2 || text === picked.current) { setNames([]); return undefined; }
    let here = true;
    const timer = setTimeout(() => autocomplete(text.trim()).then(({ data }) => { if (here) { setNames((data || []).slice(0, 8)); setProblem(data?.length ? '' : t('No card has that name.')); } }, () => here && setProblem(t('Could not search. Check your connection.'))), 250);
    return () => { here = false; clearTimeout(timer); };
  }, [text]);
  const open = async (name) => {
    const mine = ++last.current;
    picked.current = name;
    setText(name); setNames([]); setProblem(''); setArts(null); setBusy(true);
    try {
      const card = await getCardByName(name);
      const all = artworks([card, ...await getPrintingsOf({ oracle: card.oracle_id, name: card.name }).catch(() => [])]);
      if (mine !== last.current) return;
      if (all.length) { setArts(all); setChosen(all[0]); } else setProblem(t('This card has no picture'));
    } catch { if (mine === last.current) setProblem(t('Could not search. Check your connection.')); }
    if (mine === last.current) setBusy(false);
  };
  const search = (e) => { e.preventDefault(); if (names.length) open(names.find((n) => n.toLowerCase() === text.trim().toLowerCase()) || names[0]); };
  const offered = text.trim() ? names : arts ? [] : FAMOUS;
  return (
    <BottomSheet title={t('Your picture')} onClose={onClose}>
      <div className="flex items-center gap-4 mb-4">
        <Avatar art={chosen} className="w-20 h-20" icon={34} />
        <p className="min-w-0 text-sm">{chosen ? <><b className="block font-medium">{chosen.card}</b><span className="text-muted-foreground">{t('Art by {0}', chosen.artist)}</span></> : t('Any artwork of any Magic card.')}</p>
      </div>
      <form onSubmit={search} className="relative">
        <Search size={18} className="absolute left-3.5 top-[17px] text-muted-foreground pointer-events-none" />
        <input aria-label={t('Search any card')} placeholder={t('Search any card')} value={text} onChange={(e) => { setText(e.target.value); setProblem(''); }} type="search" enterKeyHint="search" autoComplete="off" autoCorrect="off" maxLength={80} className="w-full h-[52px] pl-10 pr-10 rounded-xl bg-secondary text-base focus:outline-none focus:ring-2 focus:ring-action/50" />
        {busy && <Loader2 size={18} className="absolute right-3.5 top-[17px] animate-spin text-action" />}
      </form>
      {offered.length > 0 && <div className="flex flex-wrap gap-2 mt-3">{offered.map((n) => <button key={n} data-card type="button" onClick={() => open(n)} className="min-h-[44px] px-3.5 py-1.5 rounded-xl bg-secondary text-sm text-left">{n}</button>)}</div>}
      {problem && <p role="alert" className="mt-3 text-sm text-bad">{problem}</p>}
      {arts && (
        <div role="radiogroup" aria-label={t('Artwork')} className="mt-3 grid grid-cols-3 gap-2 max-h-[38vh] overflow-y-auto">
          {arts.map((a) => <button key={a.id} type="button" role="radio" aria-checked={a.url === chosen?.url} aria-label={t('Art by {0}', a.artist)} onClick={() => setChosen(a)} className={`aspect-[4/3] rounded-xl overflow-hidden border-[3px] ${a.url === chosen?.url ? 'border-action' : 'border-transparent'}`}><img src={a.url} alt="" loading="lazy" className="w-full h-full object-cover" /></button>)}
        </div>
      )}
      <div className="flex gap-2 mt-5">
        {art && <Plain className="!h-[52px] flex-1" onClick={() => onSave(null)}>{t('Remove the picture')}</Plain>}
        <Primary className="!h-[52px] !text-base flex-1" disabled={!chosen || chosen.url === art?.url} onClick={() => onSave({ url: chosen.url, card: chosen.card, artist: chosen.artist })}>{t('Save')}</Primary>
      </div>
      <Note className="mt-3 text-center">{t('Pictures from Scryfall. © Wizards of the Coast')}</Note>
    </BottomSheet>
  );
}
