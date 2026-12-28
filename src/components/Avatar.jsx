import React, { useEffect, useRef, useState } from 'react';
import { Camera, ImagePlus, Loader2, Search, UserRound } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import BottomSheet, { Plain, Primary } from '@/components/mtg/BottomSheet';
import { t } from '@/lib/i18n';
import { autocomplete, getCardByName, getPrintingsOf } from '@/lib/scryfall';
import { Choices } from '@/components/play/Stepper';
import { Note } from '~/components/Page';
import { useAccount } from '~/lib/account';
import { faceOf, makePicture, useFace } from '~/lib/faces';

const FAMOUS = ['Serra Angel', 'Shivan Dragon', 'Liliana of the Veil', 'Llanowar Elves', 'Snapcaster Mage', 'Black Lotus'];

/** The user's own picture: { url, card, artist } is an artwork, { pic } an uploaded one, { data } one that isn't saved yet. */
export default function Avatar({ art, className = 'w-24 h-24', icon = 40 }) {
  const src = useFace(faceOf(art)) || art?.data;
  return (
    <span className={`flex-shrink-0 rounded-full bg-secondary grid place-items-center overflow-hidden ${className}`}>
      {src ? <img src={src} alt="" className={`w-full h-full object-cover ${art.url ? 'object-[50%_30%]' : ''}`} /> : <UserRound size={icon} strokeWidth={1.8} className="text-muted-foreground" />}
    </span>
  );
}

/** A photo or a logo from the phone. Only with an account. */
function Upload({ art, onSave }) {
  const navigate = useNavigate();
  const { user } = useAccount();
  const [file, setFile] = useState(null);
  const [whole, setWhole] = useState(true);
  const [data, setData] = useState('');
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState('');
  useEffect(() => {
    if (!file) return undefined;
    let here = true;
    makePicture(file, whole).then((d) => here && setData(d), () => here && setProblem(t('That picture could not be read. Try another one.')));
    return () => { here = false; };
  }, [file, whole]);
  if (!user) return <div className="py-3 text-center"><p className="text-sm">{t('Uploading a picture needs an account, so that nobody can put pictures into tournaments anonymously. Magic artworks work without one.')}</p><Primary className="mt-4 !h-12 px-6" onClick={() => navigate('/account')}>{t('Log in or create an account')}</Primary></div>;
  const pick = (e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) { setProblem(''); setFile(f); } };
  const save = async () => { setBusy(true); try { await onSave({ data }); } catch (e) { console.error(e); setProblem(t('No connection. Try again.')); setBusy(false); } };
  const button = 'relative flex-1 h-12 rounded-xl bg-secondary text-sm font-medium inline-flex items-center justify-center gap-2 focus-within:ring-2 focus-within:ring-action cursor-pointer';
  return (
    <div>
      <div className="flex justify-center my-3"><Avatar art={data ? { data } : art?.pic ? art : null} className="w-36 h-36" icon={52} /></div>
      <div className="flex gap-2">
        <label className={button}><ImagePlus size={18} className="text-action" /> {t('Choose a picture')}<input type="file" accept="image/*" aria-label={t('Choose a picture')} onChange={pick} className="absolute inset-0 opacity-0 w-full h-full cursor-pointer" /></label>
        <label className={button}><Camera size={18} className="text-action" /> {t('Take a photo')}<input type="file" accept="image/*" capture="user" aria-label={t('Take a photo')} onChange={pick} className="absolute inset-0 opacity-0 w-full h-full cursor-pointer" /></label>
      </div>
      {file && <div className="mt-4"><Choices label={t('How it fits')} value={whole} onChange={setWhole} options={[{ id: true, label: t('Whole picture, for logos') }, { id: false, label: t('Fill the circle, for photos') }]} /></div>}
      {problem && <p role="alert" className="mt-3 text-sm text-bad">{problem}</p>}
      <Primary className="w-full !h-[52px] !text-base mt-5" disabled={!data || busy} onClick={save}>{busy ? <Loader2 size={19} className="animate-spin mx-auto" /> : t('Save')}</Primary>
      <Note className="mt-3 text-center">{t('Everybody in your tournaments and leagues sees it. Only use pictures that you may use.')}</Note>
    </div>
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

/** A Magic artwork, or a picture of one's own. onSave may take a while and may fail. */
export function AvatarSheet({ art, onSave, onClose }) {
  const [own, setOwn] = useState(Boolean(art?.pic));
  return (
    <BottomSheet title={t('Your picture')} onClose={onClose}>
      <div className="mb-4"><Choices label={t('Your picture')} value={own} onChange={setOwn} options={[{ id: false, label: t('Magic artwork') }, { id: true, label: t('Photo or logo') }]} /></div>
      {own ? <Upload art={art} onSave={onSave} /> : <Artworks art={art} onSave={onSave} />}
      {art && <Plain className="w-full !h-12 mt-2" onClick={() => onSave(null)}>{t('Remove the picture')}</Plain>}
    </BottomSheet>
  );
}

/** Type a card, choose one of its artworks. */
function Artworks({ art: given, onSave }) {
  const art = given?.url ? given : null;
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
    <>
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
        <Primary className="!h-[52px] !text-base flex-1" disabled={!chosen || chosen.url === art?.url} onClick={() => onSave({ url: chosen.url, card: chosen.card, artist: chosen.artist })}>{t('Save')}</Primary>
      </div>
      <Note className="mt-3 text-center">{t('Pictures from Scryfall. © Wizards of the Coast')}</Note>
    </>
  );
}
