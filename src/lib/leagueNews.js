// Tells people when a date of a league they play in has changed. With the app open or in the background the
// page looks itself; while it is closed, Android looks every few hours (LeagueJob.java).
import { toast } from '@/components/ui/use-toast';
import { cloudConfig } from '@/lib/cloudConfig';
import { onPhone } from '@/lib/device';
import { locale, t } from '@/lib/i18n';
import { isLeague, isOver, planNews, planOf } from '~/lib/league';
import { look, onLive } from '~/lib/live';
import { allFollows, noteLeague, onStore } from '~/lib/store';
import { atText } from '~/lib/words';
import { News, showNews, wantsNews } from '~/lib/watch';

const LATELY = 400 * 864e5;
export const newsLine = (n) => ({ moved: t('New date: {1} (before: {0})', atText(n.was), atText(n.at)), off: t('Called off: {0}', atText(n.at)), back: t('It takes place after all: {0}', atText(n.at)), added: t('New event: {0}', atText(n.at)) }[n.kind]);
const mine = () => allFollows().filter((f) => f.as && !f.over && Date.now() - f.at < LATELY);   // the ones he plays in, not every league he once looked at

onLive((code, { state, gone }) => {
  const f = allFollows().find((x) => x.code === code);
  if (!f || gone || !isLeague(state)) return;
  const plan = planOf(state);
  const news = f.plan && f.as ? planNews(f.plan, state, Date.now()) : [];
  if (JSON.stringify(plan) !== JSON.stringify(f.plan) || isOver(state) !== Boolean(f.over)) noteLeague(code, { plan, over: isOver(state) });
  if (!news.length) return;
  const text = news.slice(0, 5).map(newsLine).join('\n');
  if (!document.hidden) toast({ title: state.name, description: text });
  else if (wantsNews()) showNews({ title: state.name, text, tag: `league-${code}`, url: `/l/${code}`, loud: true });
});

let last = 0;
/** Not often: dates don't change every minute. */
export function lookAtLeagues() {
  if (Date.now() - last < 10 * 60000) return;
  last = Date.now();
  mine().slice(0, 10).forEach((f) => look(f.code, null, 60000));
}
let told = '';
function tellAndroid() {
  if (!onPhone) return;
  const words = { moved: t('New date: {1} (before: {0})'), off: t('Called off: {0}'), back: t('It takes place after all: {0}'), added: t('New event: {0}') };
  const config = JSON.stringify({ url: cloudConfig.url, key: cloudConfig.key, language: locale, words, leagues: wantsNews() ? mine().map(({ code, name, plan }) => ({ code, name, plan: plan || {} })) : [] });
  if (config === told) return;
  told = config;
  News.leagues({ config }).catch(() => { told = ''; });
}
export function startLeagueNews() {
  onStore(tellAndroid);
  window.addEventListener('ouphe:settings', tellAndroid);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) lookAtLeagues(); });
  setInterval(lookAtLeagues, 60000);
  setTimeout(() => { lookAtLeagues(); tellAndroid(); }, 2500);
}
