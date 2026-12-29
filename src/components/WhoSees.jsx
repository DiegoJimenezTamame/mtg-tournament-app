import React, { useState } from 'react';
import { ChevronDown, Lock } from 'lucide-react';
import { Choices } from '@/components/play/Stepper';
import { t } from '@/lib/i18n';
import { Note } from '~/components/Page';
import { hasNames, isOpen, ITEMS, rulesOf, same, stricter, WHEN, WHO, withRules } from '~/lib/league';

export const itemName = (x) => ({ players: t('Player statistics'), decks: t('Decks'), lists: t('Decklists'), cards: t('Card statistics'), poster: t('Poster of the best') }[x]);
export const whoName = (w) => ({ org: t('Only organizers'), in: t('Players of the league'), all: t('Everybody') }[w]);
const whenName = (w) => ({ now: t('Right away'), week: t('A week after each event'), end: t('When the league ends') }[w]);
const whenFor = (x) => WHEN.filter((w) => x !== 'poster' || w !== 'week');
/** "Players of the league · When the league ends · Without names" */
export const ruleText = (x, rule) => [whoName(rule.who), rule.who !== 'org' && rule.when !== 'now' && whenName(rule.when), rule.who !== 'org' && hasNames(x) && !rule.names && t('Without names')].filter(Boolean).join(' · ');
/** For the question to the players: one line when all is the same. */
export function rulesText(league) {
  const rules = rulesOf(league);
  const about = ITEMS.filter((x) => x !== 'poster');
  if (about.every((x) => rules[x].who === 'org')) return [t('Only the organizers. They keep the statistics of this league private.')];
  if (isOpen({ ...rules, poster: same('all').poster })) return [t('Everybody who opens the league, also your decklists once an event is over.')];
  return about.map((x) => `${itemName(x)}: ${ruleText(x, rules[x])}`);
}

/** Who sees which part of a league, when, and with or without names. locked: the rules somebody agreed to; they can only become stricter. */
export default function WhoSees({ value, set, locked = null }) {
  const [open, setOpen] = useState('');
  const rules = rulesOf(value);
  const may = (x, rule) => !locked || x === 'poster' || stricter(locked[x], rule);
  const change = (x, part) => { const next = { ...rules[x], ...part }; if (may(x, next)) set(withRules({ ...rules, [x]: next })); };
  const quick = WHO.map((w) => [w, same(w)]);
  const now = quick.find(([, r]) => JSON.stringify(r) === JSON.stringify(rules))?.[0] || '';
  const allowed = (r) => ITEMS.every((x) => may(x, r[x]));
  const pick = (label, value_, options, onChange) => <><p className="mt-3 mb-1.5 text-xs text-muted-foreground">{label}</p><Choices label={label} value={value_} onChange={onChange} options={options} /></>;
  return (
    <>
      <Choices label={t('Who sees what')} value={now} onChange={(w) => { const r = same(w); if (allowed(r)) set(withRules(r)); }} options={[...quick].reverse().filter(([, r]) => allowed(r)).map(([w]) => ({ id: w, label: whoName(w) }))} />
      <div className="mt-3 rounded-xl bg-secondary/50 px-4">
        {ITEMS.map((x) => (
          <section key={x} aria-label={itemName(x)} className="border-b border-border/60 last:border-b-0">
            <button aria-expanded={open === x} onClick={() => setOpen(open === x ? '' : x)} className="w-full min-h-[60px] py-2.5 flex items-center gap-3 text-left">
              <span className="flex-1 min-w-0"><span className="block text-[15px] font-medium">{itemName(x)}</span><span className="block text-xs text-muted-foreground">{ruleText(x, rules[x])}</span></span>
              <ChevronDown size={18} className={`flex-shrink-0 text-muted-foreground transition-transform ${open === x ? 'rotate-180' : ''}`} />
            </button>
            {open === x && (
              <div className="pb-4 -mt-1">
                {pick(t('Who'), rules[x].who, [...WHO].reverse().filter((w) => may(x, { ...rules[x], who: w })).map((w) => ({ id: w, label: whoName(w) })), (who) => change(x, { who }))}
                {rules[x].who !== 'org' && pick(t('When'), rules[x].when, whenFor(x).filter((w) => may(x, { ...rules[x], when: w })).map((w) => ({ id: w, label: whenName(w) })), (when) => change(x, { when }))}
                {rules[x].who !== 'org' && hasNames(x) && pick(t('How'), String(rules[x].names), [true, false].filter((n) => may(x, { ...rules[x], names: n })).map((n) => ({ id: String(n), label: n ? t('With names') : t('Without names') })), (n) => change(x, { names: n === 'true' }))}
              </div>
            )}
          </section>
        ))}
      </div>
      <Note className="mt-2">{t('Everybody who opens the league sees the table, the results and the points.')} {t('Players are asked when they join. Only the data of those who agree is used.')}</Note>
      {locked && <Note className="mt-2 flex gap-2"><Lock size={14} className="flex-shrink-0 mt-0.5" /> {t('Players already agreed to these rules, so from here on they can only become stricter.')}</Note>}
      {ITEMS.some((x) => rules[x].who !== 'org' && rules[x].when !== 'now') && <Note className="mt-2">{t('Things open when their time comes and your app is running.')}</Note>}
    </>
  );
}
