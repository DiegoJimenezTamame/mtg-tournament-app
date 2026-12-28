import React, { useEffect, useState, useSyncExternalStore } from 'react';
import { ChartNoAxesCombined } from 'lucide-react';
import BottomSheet, { Plain } from '@/components/mtg/BottomSheet';
import { useToast } from '@/components/ui/use-toast';
import { t } from '@/lib/i18n';
import { Row } from '~/components/Page';
import { answerLeague, askAnswer, canAnswer, myAnswer, onAnswer, tellAnswer } from '~/lib/leagues';

export const useAnswer = (lid) => useSyncExternalStore(onAnswer, () => (lid ? myAnswer(lid) : null));
/** null while unknown: an old server can't keep an answer, and then nobody is asked. */
export function useCanAnswer(code, wanted) {
  const [can, setCan] = useState(null);
  useEffect(() => { let here = true; if (wanted && code) canAnswer(code).then((x) => here && setCan(x)); return () => { here = false; }; }, [code, wanted]);
  return can;
}

/** The question itself. Both answers weigh the same, and closing it is no answer. */
export function ConsentSheet({ league, value = null, onAnswer: say, onClose }) {
  const points = [
    [t('What is used'), t('Your name in this league, your results, your decks and the cards in your decklists.')],
    [t('What for'), t('Best players, best decks and decklists, best cards, and records of the league.')],
    [t('Who sees it'), league.private ? t('Only the organizers. They keep the statistics of this league private.') : t('Everybody who opens the league, also your decklists once an event is over.')],
    [t('If you say no'), t('You play like everybody else. The table still shows your name, results and points, but nothing else of you is used.')],
    [t('Changing your mind'), t('At any time, on the page of the league. Then your data leaves the statistics.')],
  ];
  return (
    <BottomSheet title={t('Statistics of the league')} tall onClose={onClose} footer={<div className="grid grid-cols-2 gap-2 w-full"><Plain className="!h-auto min-h-[52px] py-2 !text-[15px] !font-semibold !bg-pick" onClick={() => say(false)}>{t('No, just play')}</Plain><Plain className="!h-auto min-h-[52px] py-2 !text-[15px] !font-semibold !bg-pick" onClick={() => say(true)}>{t('I agree')}</Plain></div>}>
      <p className="text-sm text-muted-foreground">{league.name}</p>
      <p className="mt-1 text-lg font-bold leading-snug">{t('May the league use your data for statistics?')}</p>
      <p className="mt-1 text-sm text-muted-foreground">{t('It is voluntary. You take part in the league either way.')}</p>
      <dl className="mt-4 grid gap-3">{points.map(([k, v]) => <div key={k}><dt className="text-sm font-bold">{k}</dt><dd className="text-sm text-muted-foreground">{v}</dd></div>)}</dl>
      <p className="mt-4 text-sm">{t('Under 16? Ask your parents first.')}</p>
      {value != null && <p className="mt-3 text-sm font-medium">{value ? t('Now: you agree.') : t('Now: you don\'t take part in the statistics.')}</p>}
    </BottomSheet>
  );
}

/** Shows the answer of whoever plays here and lets him change it. code: one of the tournaments he is in. */
export function ConsentRow({ code, league }) {
  const { toast } = useToast();
  const can = useCanAnswer(code, true);
  const value = useAnswer(league.lid);
  const [open, setOpen] = useState(false);
  useEffect(() => { if (can) askAnswer(code).then(() => tellAnswer(code)).catch(() => {}); }, [can, code, value]);
  if (!can) return null;
  const say = async (yes) => {
    setOpen(false);
    try { await answerLeague(league.lid, yes); toast({ title: yes ? t('Thank you! You are in the statistics.') : t('Your data stays out of the statistics.') }); } catch { toast({ title: t('No connection. Your answer is sent as soon as there is one.') }); }
  };
  return (
    <>
      <Row Icon={ChartNoAxesCombined} title={t('Statistics of the league')} detail={value == null ? t('You haven\'t answered yet. Until then nothing of you is used.') : value ? t('You agree. Tap to change it.') : t('You don\'t take part. Tap to change it.')} onClick={() => setOpen(true)} />
      {open && <ConsentSheet league={league} value={value} onAnswer={say} onClose={() => setOpen(false)} />}
    </>
  );
}
