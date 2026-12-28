import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { X } from 'lucide-react';
import LoadingOuphe from '@/components/mtg/LoadingOuphe';
import Ouphe from '@/components/mtg/Ouphe';
import { Primary } from '@/components/mtg/BottomSheet';
import { setTable } from '@/lib/device';
import { t } from '@/lib/i18n';
import Clock from '~/components/Clock';
import Face from '~/components/Face';
import { faceIn } from '~/lib/faces';
import DraftTables from '~/components/DraftTables';
import { ListNotice } from '~/components/ListNotice';
import { Crowned } from '~/components/Podium';
import Qr from '~/components/Qr';
import { playerLink } from '~/lib/api';
import { isBye, isPod, isPods, now, standings } from '~/lib/engine';
import { useLive } from '~/lib/live';
import { crowdText, nameIn, open, percent, recordText, statusText, whatName } from '~/lib/words';

const TURN = 10000;   // ms for each page of a long list

/** Points and tiebreakers under each other. */
const Numbers = ({ list }) => <span className="flex font-normal">{list.map((x, i) => <span key={i} className={`w-[clamp(3.6rem,7vw,9rem)] text-right tabular-nums ${i === list.length - 1 ? 'font-bold' : 'text-muted-foreground'}`}>{x}</span>)}</span>;

/** Fills the space it gets with lines, in columns, and turns the page when they don't fit. */
function Board({ lines, head, wide }) {
  const many = lines.length > 60;   // smaller, and only the names
  const ref = useRef(null);
  const [fit, setFit] = useState({ rows: 10, columns: 2 });
  const [page, setPage] = useState(0);
  useLayoutEffect(() => {
    const measure = () => { const { clientWidth: w, clientHeight: h } = ref.current; const tall = Math.max(many ? 30 : 40, Math.min(66, window.innerWidth / (many ? 44 : 30))); setFit({ rows: Math.max(1, Math.floor(h / tall)), columns: wide ? 1 : Math.max(1, Math.round(w / Math.max(many ? 230 : 330, window.innerWidth / (many ? 5 : 3.4)))) }); };
    measure();
    const watch = new ResizeObserver(measure);
    watch.observe(ref.current);
    return () => watch.disconnect();
  }, [many, wide]);
  const size = fit.rows * fit.columns;
  const pages = Math.max(1, Math.ceil(lines.length / size));
  useEffect(() => {
    if (pages < 2) return undefined;
    const timer = setInterval(() => setPage((p) => p + 1), TURN);
    return () => clearInterval(timer);
  }, [pages]);
  const shown = lines.slice((page % pages) * size, (page % pages + 1) * size);
  const columns = Math.min(fit.columns, Math.ceil(shown.length / fit.rows) || 1);
  return (
    <div className="h-full flex flex-col">
      {head && <div className="flex gap-10 flex-shrink-0 text-muted-foreground text-[clamp(0.85rem,1.15vw,1.5rem)]">{typeof head !== 'string' ? <div className="flex-1 min-w-0">{head}</div> : Array.from({ length: columns }, (_, i) => <span key={i} className="flex-1 min-w-0">{head}</span>)}</div>}
      <div ref={ref} className="flex-1 min-h-0 overflow-hidden">
        <div className="flex h-full gap-10">
          {Array.from({ length: columns }, (_, c) => <div key={c} className="flex-1 min-w-0 h-full">{shown.slice(c * fit.rows, (c + 1) * fit.rows).map(({ key, left, name, main, right }) => (
            <div key={key} style={{ height: `${100 / fit.rows}%` }} className={`flex items-center gap-4 min-w-0 border-b border-border/60 ${many ? 'text-[clamp(0.9rem,1.2vw,1.6rem)]' : 'text-[clamp(1rem,1.65vw,2.1rem)]'}`}>
              <span className="table-card !text-[1.05em] !min-w-[2.1em] !h-[1.5em]">{left}</span>
              <span className="flex-1 min-w-0 truncate py-1">{many && name ? <b>{name}</b> : main}</span>
              {right != null && <span className="font-bold tabular-nums flex-shrink-0">{right}</span>}
            </div>
          ))}</div>)}
        </div>
      </div>
      {pages > 1 && <p className="pt-2 text-center text-muted-foreground tabular-nums">{(page % pages) + 1} / {pages}</p>}
    </div>
  );
}

/** On a TV without the code: a big field for the remote. */
export function AskCode({ wrong }) {
  const [code, setCode] = useState('');
  const navigate = useNavigate();
  const ready = /^[A-Z2-9]{6}$/.test(code);
  return (
    <form onSubmit={(e) => { e.preventDefault(); if (ready) navigate(`/screen/${code}`); }} className="page flex flex-col items-center justify-center px-6 text-center">
      <Ouphe section="wave" className="w-[clamp(110px,14vw,260px)]" />
      <h1 className="title mt-5 !text-[clamp(1.5rem,3.4vw,4rem)]">{wrong ? t('There is no tournament with this code.') : t('Show it on a TV')}</h1>
      <p className="mt-2 text-muted-foreground text-[clamp(1rem,1.6vw,1.9rem)]">{t('The organizer has the code: six letters and numbers.')}</p>
      <input autoFocus aria-label={t('Code')} placeholder={t('Code')} value={code} onChange={(e) => setCode(e.target.value.toUpperCase().replace(/[^A-Z2-9]/g, '').slice(0, 6))} autoComplete="off" autoCorrect="off" spellCheck="false" className="mt-6 w-full max-w-[12em] h-[2.2em] rounded-xl bg-field text-field-on text-center font-bold tracking-[0.2em] text-[clamp(1.5rem,3vw,3.5rem)]" />
      <Primary type="submit" disabled={!ready} className="mt-4 w-full max-w-xs">{t('Open here')}</Primary>
    </form>
  );
}

/** For the TV of the shop: clock, pairings by name, standings between rounds and the code to join. */
export default function Screen() {
  const { code: given } = useParams();
  const code = given.toUpperCase();
  const navigate = useNavigate();
  const { state, gone, offline } = useLive(code);
  useEffect(() => { setTable(true); const again = () => { if (!document.hidden) setTable(true); }; document.addEventListener('visibilitychange', again); return () => { document.removeEventListener('visibilitychange', again); setTable(false); }; }, []);

  const round = state && now(state);
  const left = state && round ? open(state).length : 0;
  const pairing = state?.status === 'playing' && left > 0;
  const lines = useMemo(() => {
    if (!state) return [];
    const name = nameIn(state);
    const who = (id) => <Face face={faceIn(state)(id)} name={name(id)} className="w-[1.5em] h-[1.5em] text-[0.95em] mr-[0.45em] -my-1 [&:not(:has(img))]:!text-[0.7em] [&:not(:has(img))]:!w-[2.1em] [&:not(:has(img))]:!h-[2.1em]" />;
    if (pairing) return now(state).matches.flatMap((m) => m.p.map((id) => ({ key: id, left: isBye(m) ? '–' : m.table, name: name(id), main: <>{who(id)}<b>{name(id)}</b> <span className="text-muted-foreground">{isBye(m) ? t('Bye') : isPod(m) ? t('Seat {0}', m.p.indexOf(id) + 1) : <>– {who(m.p.find((x) => x !== id))}{name(m.p.find((x) => x !== id))}</>}</span></> }))).sort((a, b) => a.name.localeCompare(b.name));
    if (state.status === 'signup' && state.draft) return state.draft.flatMap((ids, i) => ids.map((id, k) => ({ key: id, left: i + 1, name: name(id), main: <>{who(id)}<b>{name(id)}</b></>, right: t('Seat {0}', k + 1) }))).sort((a, b) => a.name.localeCompare(b.name));
    if (state.status === 'signup') return state.players.map((p, i) => ({ key: p.id, left: i + 1, main: <>{who(p.id)}{p.name}</> }));
    return standings(state).map((r) => ({ key: r.id, left: r.place, main: <>{who(r.id)}<b>{r.player.name}</b> <span className="text-muted-foreground">{recordText(r)}</span></>, right: <Numbers list={[percent(r.omw), ...(isPods(state) ? [] : [percent(r.gw), percent(r.ogw)]), r.points]} /> }));
  }, [state, pairing]);

  if (gone) return <AskCode wrong />;
  if (!state) return <LoadingOuphe />;
  const signup = state.status === 'signup';
  const done = state.status === 'done';
  const title = signup ? (state.draft ? t('Draft seats') : crowdText(state)) : pairing ? t('Pairings') : t('Standings');
  return (
    <div className="page flex flex-col overflow-hidden">
      <header className="banner flex-shrink-0 flex items-center gap-6 px-8 pt-4 !pb-10">
        {state.host?.face && <Face face={state.host.face} name={state.host.name} className="w-[clamp(52px,6vw,120px)] h-[clamp(52px,6vw,120px)] text-[clamp(1.5rem,3vw,3.5rem)] relative z-10" />}
        <div className="min-w-0 flex-1">
          <h1 className="title !text-[clamp(1.5rem,3.4vw,4rem)] truncate">{state.name}</h1>
          <p className="text-[clamp(1rem,1.6vw,1.9rem)] opacity-90 truncate">{[state.host?.name, whatName(state), statusText(state)].filter(Boolean).join(' · ')}</p>
        </div>
        <Ouphe section="wave" className="banner-ouphe banner-stand banner-roomy right-[clamp(4rem,7vw,9rem)] w-[clamp(84px,9vw,170px)]" />
        <button onClick={() => navigate('/')} aria-label={t('Close')} className="w-11 h-11 grid place-items-center opacity-50 relative z-10"><X size={24} /></button>
      </header>
      <div className="flex-1 min-h-0 flex flex-col md:flex-row gap-4 md:gap-10 px-8 pt-3 pb-6">
        <section className="flex-1 min-h-0 min-w-0 flex flex-col order-2 md:order-1">
          <h2 className="group-name !text-[clamp(1.2rem,2.1vw,2.6rem)] mb-1 flex-shrink-0">{title}</h2>
          <div className="flex-1 min-h-0">{signup && state.draft && state.draft.length <= 2 ? <DraftTables state={state} big width={state.draft.length > 1 ? '29vw' : '60vw'} height={state.draft.length > 1 ? '34vh' : '52vh'} /> : <Board key={title} lines={lines} wide={!pairing && !signup} head={pairing || (signup && state.draft) ? t('Table') : signup ? null : <span className="flex justify-end"><Numbers list={['OMW', ...(isPods(state) ? [] : ['GW', 'OGW']), t('Points')]} /></span>} />}</div>
        </section>
        <aside className="order-1 md:order-2 flex-shrink-0 md:w-[27vw] flex flex-row md:flex-col items-center justify-center gap-5 md:gap-7 text-center">
          {done && <div><Crowned className="w-[clamp(110px,15vw,300px)] mx-auto md:mt-10" /><Face face={faceIn(state)(standings(state)[0]?.id)} name={standings(state)[0]?.player.name} className="w-[clamp(64px,8vw,160px)] h-[clamp(64px,8vw,160px)] text-[clamp(1.8rem,4vw,5rem)] ring-4 ring-action mt-3" /><p className="title mt-3 !text-[clamp(1.3rem,2.6vw,3.2rem)]">{standings(state)[0]?.player.name}</p></div>}
          {pairing && round.minutes > 0 && <Clock round={round} className="text-[clamp(3rem,8.6vw,11rem)]" quiet />}
          {pairing && <p className="text-[clamp(1rem,1.5vw,1.8rem)] text-muted-foreground">{left === 1 ? t('1 match still playing') : t('{0} matches still playing', left)}</p>}
          {!done && <div><Qr text={playerLink(code)} className={signup ? 'w-[clamp(120px,22vw,440px)] mx-auto' : 'w-[clamp(96px,12vw,230px)] mx-auto'} /><p className="title mt-2 tracking-[0.12em]">{code}</p>{signup && <p className="text-[clamp(0.9rem,1.3vw,1.6rem)] text-muted-foreground mt-1">{t('Scan it with your camera to join')}</p>}{signup && state.needList && <p className="mt-3"><ListNotice big /></p>}</div>}
          {offline && <p className="text-bad">{t('No connection')}</p>}
        </aside>
      </div>
    </div>
  );
}
