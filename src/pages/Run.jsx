import React, { useState } from 'react';
import { Navigate, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { ListOrdered, MoreHorizontal, Swords, Users } from 'lucide-react';
import { t } from '@/lib/i18n';
import Page, { Big, Note } from '~/components/Page';
import { forget, sync, useEvery, useRecord } from '~/lib/store';
import NewsOffer from '~/components/NewsOffer';
import { follow } from '~/lib/watch';
import { needsYou, statusText, whatName } from '~/lib/words';
import More from '~/pages/run/More';
import Players from '~/pages/run/Players';
import Round, { NextStep } from '~/pages/run/Round';
import Ranking from '~/pages/run/Ranking';

const MOVES = { round: 'sword', players: 'wave', standings: 'star', more: 'gear' };

/** The organizer's screen. */
export default function Run() {
  const { id } = useParams();
  const navigate = useNavigate();
  const record = useRecord(id);
  const [params, setParams] = useSearchParams();
  const [open, setOpen] = useState(null);
  useEvery(4000, () => { sync(id); follow(record?.code); }, [id, record?.code]);
  if (!record) return <Navigate to="/" replace />;
  const { state } = record;
  if (record.lost) return <Page title={state.name} action={<Big onClick={() => { forget(id); navigate('/', { replace: true }); }}>{t('Remove it from this phone')}</Big>}><Note className="pt-6 text-center">{t('This tournament was deleted on another phone, or it is older than 120 days.')}</Note></Page>;
  const tab = params.get('tab') || 'round';
  const last = state.played[state.played.length - 1];
  const tabs = [
    { id: 'round', label: state.status === 'done' ? t('Result') : t('Round'), Icon: Swords, badge: last ? last.matches.filter(needsYou).length : 0 },
    { id: 'players', label: t('Players'), Icon: Users },
    { id: 'standings', label: t('Standings'), Icon: ListOrdered },
    { id: 'more', label: t('More'), Icon: MoreHorizontal },
  ];
  const Tab = { round: Round, players: Players, standings: Ranking, more: More }[tab] || Round;
  return (
    <Page
      title={state.name}
      line={`${whatName(state)} · ${statusText(state)}`}
      move={MOVES[tab]}
      offline={record.offline && !state.alone ? t('No connection. Everything is kept on this phone and sent later.') : false}
      action={tab === 'round' && state.status !== 'done' && <NextStep record={record} />}
      tabs={tabs}
      tab={tab}
      onTab={(next) => setParams(next === 'round' ? {} : { tab: next }, { replace: true })}
    >
      {tab === 'round' && record.code && !state.alone && state.status !== 'done' && <NewsOffer organizer />}
      <Tab record={record} open={open} setOpen={setOpen} />
    </Page>
  );
}
