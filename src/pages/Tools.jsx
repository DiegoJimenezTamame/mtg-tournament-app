import React, { useState } from 'react';
import { ExternalLink } from 'lucide-react';
import { useParams } from 'react-router-dom';
import { t } from '@/lib/i18n';
import CollectorPlay from '@/pages/Play';
import CollectorRules from '@/pages/Rules';
import Main from '~/components/Main';
import Page from '~/components/Page';
import { useArt } from '~/lib/account';
import { faceOf, useFace } from '~/lib/faces';
import { dressLife, matchNow, seatLife, seatsOf } from '~/lib/life';
import { useLive } from '~/lib/live';
import { usePlays } from '~/lib/store';

const PAPERS = [[t('Comprehensive rules'), t('Everything about the game itself'), 'https://magic.wizards.com/en/rules'], [t('Tournament rules and penalties'), t('Tournament rules, infractions and their penalties, for judges'), 'https://wpn.wizards.com/en/rules-documents']];

/** The Collector's rules section, and the papers a judge needs. */
export const Rules = () => (
  <Main title={t('Rules')} move="scroll" bare>
    <CollectorRules />
    <div className="px-4 sm:px-6 max-w-2xl mx-auto -mt-6 pb-10">
      <h2 className="group-name mb-1">{t('For organizers and judges')}</h2>
      {PAPERS.map(([title, detail, link]) => <a key={link} href={link} target="_blank" rel="noreferrer" className="min-h-[60px] py-2.5 flex items-center gap-4 border-b border-border/60 last:border-b-0"><span className="flex-1"><span className="block text-[15px] font-medium">{title}</span><span className="block text-xs text-muted-foreground">{detail}</span></span><ExternalLink size={17} className="text-muted-foreground flex-shrink-0" /></a>)}
    </div>
  </Main>
);
/** The Collector's life counter: here it is set up, and /play/table is the game. */
/** My picture is on my seat from the start; when it has to be fetched first, the page begins again with it. */
function Dressed() { useState(dressLife); return <CollectorPlay />; }
/** In the middle of a tournament, the people of my match are on it already. */
function InMatch({ play }) {
  const { state } = useLive(play.code, { mine: play.player });
  const match = matchNow(state, play.player);
  const seats = match && seatsOf(state, match, play.player);
  const theirs = useFace(seats?.faces[1]);
  const key = match ? `${play.code} ${match.id} ${match.p.join()}` : '';
  if (state) seatLife(key, seats);
  return <Dressed key={state ? `${key || 'free'}${theirs ? ' seen' : ''}` : 'asking'} />;
}
export function Life() {
  const src = useFace(faceOf(useArt()));
  const play = usePlays().find((p) => p.player && Date.now() - p.at < 16 * 36e5);
  const [none] = useState(() => { if (!play) seatLife('', null); return true; });
  return <Main title={t('Life counter')} move="star" bare lifted>{play ? <InMatch key={src ? 'with' : 'without'} play={play} /> : none && <Dressed key={src ? 'with' : 'without'} />}</Main>;
}

export function CardPicture() {
  const { id } = useParams();
  const picture = (face) => `https://api.scryfall.com/cards/${encodeURIComponent(id)}?format=image&version=large${face}`;
  return <Page title={t('Card')} back="/rules" move="scroll"><img src={picture('')} alt="" className="w-full max-w-sm mx-auto rounded-2xl" /></Page>;
}
