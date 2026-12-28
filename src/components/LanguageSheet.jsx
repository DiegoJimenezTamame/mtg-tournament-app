import React, { useEffect, useRef, useState } from 'react';
import { Check, Loader2 } from 'lucide-react';
import BottomSheet from '@/components/mtg/BottomSheet';
import { onPhone } from '@/lib/device';
import { language, PRINTED, t } from '@/lib/i18n';
import { OTHERS, otherLanguages, setLanguage } from '@/lib/translate';
import { field } from '~/components/Page';

const plain = (text) => text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const inEnglish = (code) => { try { return new Intl.DisplayNames(['en'], { type: 'language' }).of(code) || ''; } catch { return ''; } };
const LIST = [...Object.entries(PRINTED).map(([value, label]) => ({ value, label })), ...otherLanguages()].map((l) => ({ ...l, find: plain(`${l.label} ${inEnglish(l.value)}`) }));

/** All languages in a list that scrolls. The first ones are written out, the phone translates the others. */
export default function LanguageSheet({ onClose }) {
  const [wanted, setWanted] = useState('');
  const [busy, setBusy] = useState('');
  const [failed, setFailed] = useState(false);
  const chosen = useRef(null);
  useEffect(() => { const s = setTimeout(() => chosen.current?.scrollIntoView({ block: 'center' }), 60); return () => clearTimeout(s); }, []);
  const pick = async (code) => {
    if (code === language) { onClose(); return; }
    setFailed(false);
    setBusy(code);
    try { await setLanguage(code); } catch (e) { console.error(e); setFailed(true); setBusy(''); }
  };
  const shown = LIST.filter((l) => l.find.includes(plain(wanted.trim())));
  return (
    <BottomSheet title={t('Language')} onClose={() => !busy && onClose()} footer={
      <p role="status" className={`text-xs ${failed ? 'text-bad' : 'text-muted-foreground'}`}>
        {busy && !PRINTED[busy] ? <span className="flex items-center gap-2 text-sm text-foreground"><Loader2 size={16} className="animate-spin text-action flex-shrink-0" /> {t('Translating into {0}. This takes a few minutes, keep the app open.', LIST.find((l) => l.value === busy).label)}</span>
          : failed ? t('Could not translate. Check your connection.')
            : onPhone ? t('Languages after the first {0} are translated on your phone by Google, after a download of about 30 MB.', Object.keys(PRINTED).length)
              : t('The Android app has {0} more languages. In the browser, its own page translation helps.', OTHERS)}
      </p>}>
      {LIST.length > 20 && <input type="search" aria-label={t('Search')} placeholder={t('Search')} value={wanted} onChange={(e) => setWanted(e.target.value)} autoComplete="off" className={`${field} mb-2`} />}
      <div role="radiogroup" aria-label={t('Language')} className="h-[46vh] overflow-y-auto overscroll-contain -mx-4 px-4">
        {shown.map(({ value, label }) => (
          <button key={value} ref={value === language ? chosen : null} role="radio" aria-checked={value === language} disabled={Boolean(busy)} lang={value} onClick={() => pick(value)} className={`w-full min-h-[50px] flex items-center justify-between gap-3 text-left text-[15px] border-b border-border/60 last:border-b-0 ${value === language ? 'font-bold text-action' : ''} ${busy && busy !== value ? 'opacity-50' : ''}`}>
            {label}{busy === value ? <Loader2 size={18} className="animate-spin" /> : value === language && <Check size={18} />}
          </button>
        ))}
      </div>
    </BottomSheet>
  );
}
