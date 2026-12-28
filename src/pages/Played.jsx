import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Share2, Trash2 } from 'lucide-react';
import BottomSheet, { Heading, Plain } from '@/components/mtg/BottomSheet';
import OuphePicture from '@/components/mtg/OuphePicture';
import { useToast } from '@/components/ui/use-toast';
import { t } from '@/lib/i18n';
import Main from '~/components/Main';
import { Big, Note, Row, Sure } from '~/components/Page';
import { forgetHistory, useAccount } from '~/lib/account';
import { groups, listText } from '~/lib/decks';
import { totals } from '~/lib/history';
import { useSend } from '~/lib/send';
import { usePlays } from '~/lib/store';
import { day, percent, whatName } from '~/lib/words';

const RESULT = { w: t('Victory'), l: t('Defeat'), d: t('Draw'), b: t('Bye'), '-': '–' };
const recordOf = ([w, l, d]) => `${w}–${l}${d ? `–${d}` : ''}`;

export function Detail({ row: { id, data }, onClose }) {
  const send = useSend();
  const { toast } = useToast();
  const [sure, setSure] = useState(false);
  const remove = async () => { try { await forgetHistory(id); onClose(); } catch { toast({ title: t('No connection. Try again.') }); } };
  return (
    <BottomSheet title={data.name} tall onClose={onClose}>
      <p className="text-sm text-muted-foreground">{day(data.at)} · {whatName(data)}</p>
      <p className="title mt-3">{t('Place {0} of {1}', data.place, data.n)}</p>
      <dl className="mt-3 grid grid-cols-4 gap-2 text-center">
        {[[t('Record'), recordOf(data.record)], ...(data.own ? [] : [['OMW', percent(data.omw)], ['GW', percent(data.gw)], ['OGW', percent(data.ogw)]])].map(([k, v]) => <div key={k} className="py-2 rounded-xl bg-secondary"><dt className="text-[11px] text-muted-foreground">{k}</dt><dd className="font-bold tabular-nums">{v}</dd></div>)}
      </dl>
      {data.rounds.length > 0 && <Heading>{t('Rounds')}</Heading>}
      {data.rounds.map(([o, score, kind], i) => (
        <div key={i} className="min-h-[42px] flex items-center gap-3 border-b border-border/60 last:border-b-0 text-[15px]">
          <span className="w-7 text-center text-muted-foreground tabular-nums">{i + 1}</span>
          <span className={`flex-1 font-medium ${o === 'w' ? 'text-good' : o === 'l' ? 'text-bad' : ''}`}>{RESULT[o]}{kind === 'cut' && <span className="text-xs text-muted-foreground font-normal"> · {t('Playoffs')}</span>}</span>
          <span className="font-bold tabular-nums">{score}</span>
        </div>
      ))}
      {(data.deck || data.list) && <Heading>{t('Deck')}</Heading>}
      {data.deck && <p className="text-[15px] font-medium">{data.deck}</p>}
      {data.list && groups(data.list.cards).map((g) => <section key={g.title}><h4 className="mt-3 mb-1 text-xs text-muted-foreground">{g.title}</h4>{g.cards.map(([n, name, b]) => <p key={name + b} className="text-sm leading-6 flex gap-3"><b className="w-6 text-right tabular-nums">{n}</b>{name}</p>)}</section>)}
      <div className="flex gap-2 mt-6">
        {data.list && <Plain className="flex-1 !h-12 inline-flex items-center justify-center gap-2" onClick={() => send(data.deck || data.name, listText({ name: data.deck, cards: data.list.cards }))}><Share2 size={17} /> {t('Share the decklist')}</Plain>}
        <Plain className="flex-1 !h-12 !text-bad inline-flex items-center justify-center gap-2" onClick={() => setSure(true)}><Trash2 size={17} /> {t('Remove')}</Plain>
      </div>
      {sure && <Sure title={t('Remove it from your history?')} text={t('It is gone for good.')} yes={t('Remove')} onYes={remove} onClose={() => setSure(false)} />}
    </BottomSheet>
  );
}

/** What I played: with an account all of it, otherwise only what this phone knows. */
export default function Played() {
  const navigate = useNavigate();
  const { user, history, busy, failed } = useAccount();
  const plays = usePlays();
  const [open, setOpen] = useState(null);
  const sum = totals(history);
  const ended = new Set(history.map((r) => r.id.split('-')[0]));
  const rest = plays.filter((p) => !ended.has(p.code));
  return (
    <Main title={t('History')} move="star">
      {user && history.length > 0 && (
        <div data-totals className="grid grid-cols-3 gap-2 text-center">
          {[[t('Tournaments'), sum.tournaments], [t('First places'), sum.first], [t('Matches won'), sum.share == null ? '–' : `${Math.round(sum.share * 100)} %`]].map(([k, v]) => <div key={k} className="py-3 px-1 rounded-xl bg-secondary"><b className="title block">{v}</b><span className="text-xs text-muted-foreground">{k}</span></div>)}
        </div>
      )}
      {!user && (
        <div className="pt-3 pb-2 text-center">
          <OuphePicture className="w-28 mx-auto" />
          <h2 className="title mt-4">{t('Keep what you play')}</h2>
          <Note className="mt-2 mb-4 max-w-xs mx-auto">{t('With an Ouphe account, your places, results and decklists stay with you. It is optional, and the same one as in Ouphe Collector.')}</Note>
          <div className="flex max-w-xs mx-auto"><Big onClick={() => navigate('/account')}>{t('Log in or create an account')}</Big></div>
        </div>
      )}
      {user && failed && <Note className="mt-3">{t('No connection. This is how it was a moment ago.')}</Note>}
      {user && !history.length && !busy && <Note className="py-6 text-center">{t('Tournaments appear here once they are over.')}</Note>}
      {history.length > 0 && <div className="h-3" />}
      {history.map((r) => <Row key={r.id} title={r.data.name} detail={[day(r.data.at), whatName(r.data), r.data.deck].filter(Boolean).join(' · ')} onClick={() => setOpen(r)} right={<span className="text-right flex-shrink-0"><b className="block text-base">{t('Place {0}', r.data.place)}</b><span className="text-xs text-muted-foreground tabular-nums">{recordOf(r.data.record)}</span></span>} />)}
      {rest.length > 0 && <Heading>{t('On this phone')}</Heading>}
      {rest.map((p) => <Row key={p.code} title={p.title || p.code} detail={`${p.name || p.code} · ${day(p.at)}`} onClick={() => navigate(`/p/${p.code}`)} />)}
      {open && <Detail row={open} onClose={() => setOpen(null)} />}
    </Main>
  );
}
