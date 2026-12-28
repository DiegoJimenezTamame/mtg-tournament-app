import React from 'react';
import { Share2 } from 'lucide-react';
import { Plain } from '@/components/mtg/BottomSheet';
import { t } from '@/lib/i18n';
import { Note } from '~/components/Page';
import Standings from '~/components/Standings';
import { useSend } from '~/lib/send';
import { standingsText } from '~/lib/words';

export default function Ranking({ record: { state } }) {
  const send = useSend();
  if (!state.players.length) return <Note className="pt-6 text-center">{t('Nobody has signed up yet.')}</Note>;
  return (
    <>
      <Standings state={state} />
      <Plain className="w-full !h-12 mt-5 inline-flex items-center justify-center gap-2" onClick={() => send(state.name, standingsText(state))}><Share2 size={17} /> {t('Share as text')}</Plain>
    </>
  );
}
