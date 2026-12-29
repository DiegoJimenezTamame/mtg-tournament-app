import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Navigate, useParams } from 'react-router-dom';
import { Camera, ImagePlus, Printer, Share2, X } from 'lucide-react';
import { Heading } from '@/components/mtg/BottomSheet';
import LoadingOuphe from '@/components/mtg/LoadingOuphe';
import { Choices } from '@/components/play/Stepper';
import { useToast } from '@/components/ui/use-toast';
import { onPhone, share } from '@/lib/device';
import { t } from '@/lib/i18n';
import Face from '~/components/Face';
import Page, { Big, Note, Second } from '~/components/Page';
import { champion, isLeague, maySee, publicView } from '~/lib/league';
import { useLive } from '~/lib/live';
import { bestOf, crowd, drawPoster, photosOf, printPoster, readPhoto, savePhoto } from '~/lib/poster';
import { useRecord } from '~/lib/store';
import { day, formatName, pointsText, share as percent, spanText, wld } from '~/lib/words';

const icon = 'relative w-11 h-11 rounded-xl bg-secondary grid place-items-center cursor-pointer';
/** The same for whoever has the code of the league: with the pictures from their profiles. */
export function SharedPoster() {
  const code = useParams().code.toUpperCase();
  const { state, gone } = useLive(code, { ms: 60000 });
  if (gone || (state && (!isLeague(state) || !maySee(state, 'poster', state.within ? 'in' : 'all', Date.now())))) return <Navigate to={`/l/${code}`} replace />;
  return state ? <Sheet league={state} back={`/l/${code}`} /> : <Page title={t('Poster of the best')} back={`/l/${code}`}><LoadingOuphe /></Page>;
}
/** The best of a league on a page to print, with photos of them. */
export default function Poster() {
  const { id } = useParams();
  const record = useRecord(id);
  return isLeague(record?.state) ? <Sheet league={record.state} back={`/league/${id}`} own /> : <Navigate to="/" replace />;
}

/** What decides the places. */
export const orders = () => [{ id: 'final', label: t('The final') }, { id: 'table', label: t('The table of the season') }];
function Sheet({ league, back, own = false }) {
  const [by, setBy] = useState(league.order || 'final');
  const both = Boolean(champion(league));
  const { toast } = useToast();
  const [most, setMost] = useState(8);
  const [photos, setPhotos] = useState(() => (own ? photosOf(league.lid) : {}));
  const [url, setUrl] = useState('');
  const canvas = useRef(null);
  const people = useMemo(() => bestOf(own ? publicView(league) : league, most, by), [league, most, by, own]);
  useEffect(() => {
    if (!people.length) return undefined;
    let here = true;
    const n = crowd(league);
    const words = {
      title: league.name, span: [league.format && formatName(league.format), spanText(league)].filter(Boolean).join(' · ') || day(league.made),
      champion: both && by === 'final' ? t('Champion of the league') : t('First in the table'), pointsLabel: t('Points'), points: pointsText, record: wld,
      stats: (p) => [[t('Record'), wld(p)], [t('Won'), percent(p.mw)], [t('Events'), String(p.events)], ...(p.open && p.streak > 1 ? [[t('Streak'), String(p.streak)]] : p.firsts ? [[t('1st'), String(p.firsts)]] : [])],
      crowd: [[t('Events'), n.events], [t('Players'), n.players], [t('Matches'), n.matches]], made: `Ouphe Tournaments · ${day(Date.now())}`,
    };
    drawPoster(people, photos, words, league.host).then((c) => { if (!here) return; canvas.current = c; setUrl(c.toDataURL('image/jpeg', 0.85)); }, (e) => { console.error(e); toast({ title: t('That did not work. Look again.') }); });
    return () => { here = false; };
  }, [people, photos, league, toast, both, by]);
  const take = (player) => async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try { setPhotos(savePhoto(league.lid, player, await readPhoto(file))); } catch (error) { console.error(error); toast({ title: t('That picture could not be read. Try another one.') }); }
  };
  const print = async () => { try { await printPoster(canvas.current, league.name); } catch (e) { console.error(e); toast({ title: t('This phone can\'t print right now. Send the picture instead.') }); } };
  const send = async () => {
    const blob = await new Promise((done) => { canvas.current.toBlob(done, 'image/png'); });
    const name = `${league.name.replace(/[^\p{L}\p{N} _-]/gu, '').trim().slice(0, 40) || 'league'}.png`;
    try {
      const file = new File([blob], name, { type: 'image/png' });
      if (!onPhone && navigator.canShare?.({ files: [file] })) await navigator.share({ files: [file], title: league.name });
      else await share({ title: league.name, name, type: 'image/png', bytes: new Uint8Array(await blob.arrayBuffer()) });
    } catch (e) { if (e.name !== 'AbortError') toast({ title: t('Could not share it') }); }
  };
  return (
    <Page title={t('Poster of the best')} line={league.name} back={back} move="star" action={people.length > 0 && <><Second disabled={!url} aria-label={t('Send it')} onClick={send}><Share2 size={19} /></Second><Big disabled={!url} onClick={print}><Printer size={20} /> {t('Print')}</Big></>}>
      {!people.length ? <Note className="pt-6 text-center">{t('The table fills up when the first event is over.')}</Note> : (
        <>
          <div className="mb-3"><Choices label={t('How many')} value={most} onChange={setMost} options={[4, 8].map((n) => ({ id: n, label: t('Top {0}', n) }))} />{both && <div className="mt-2"><Choices label={t('Order on the poster')} value={by} onChange={setBy} options={orders()} /></div>}</div>
          {url ? <img data-poster src={url} alt={t('Poster of the best')} className="w-full max-w-md mx-auto rounded-xl" /> : <LoadingOuphe />}
          {own && <Heading>{t('Photos')}</Heading>}
          {own && <Note className="mb-2">{t('Ask before you photograph somebody. The photos stay on this phone and are only used on the poster.')}</Note>}
          {own && people.map((p) => (
            <div key={p.id} data-photo={p.name} className="flex items-center gap-3 min-h-[64px] py-2 border-b border-border/60 last:border-b-0">
              <b className="w-6 text-center text-base">{p.place}</b>
              <span className="w-12 h-12 rounded-full bg-secondary overflow-hidden grid place-items-center flex-shrink-0 text-lg font-bold">{photos[p.id] ? <img src={photos[p.id]} alt="" className="w-full h-full object-cover" /> : <Face face={p.face} name={p.name} className="w-12 h-12 text-lg" />}</span>
              <span className="flex-1 min-w-0"><span className="block text-[15px] font-medium truncate">{p.name}</span>{!p.open && <span className="block text-xs text-muted-foreground">{t('Only place, points and record')}</span>}</span>
              {photos[p.id] && <button aria-label={t('Remove the picture')} onClick={() => setPhotos(savePhoto(league.lid, p.id, null))} className={`${icon} !w-9 text-muted-foreground`}><X size={18} /></button>}
              <label className={`${icon} focus-within:ring-2 focus-within:ring-action`}><Camera size={19} className="text-action" /><input type="file" accept="image/*" capture="environment" aria-label={t('Photograph {0}', p.name)} onChange={take(p.id)} className="absolute inset-0 opacity-0 w-full h-full cursor-pointer" /></label>
              <label className={`${icon} focus-within:ring-2 focus-within:ring-action`}><ImagePlus size={19} className="text-action" /><input type="file" accept="image/*" aria-label={t('Choose a photo of {0}', p.name)} onChange={take(p.id)} className="absolute inset-0 opacity-0 w-full h-full cursor-pointer" /></label>
            </div>
          ))}
        </>
      )}
    </Page>
  );
}
