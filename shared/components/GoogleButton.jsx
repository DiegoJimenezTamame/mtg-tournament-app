import React, { useState } from 'react';
import { Loader2 } from 'lucide-react';
import { base44 } from '@/api/base44Client';
import { googleReady } from '@/lib/cloud';
import { t } from '@/lib/i18n';

/** The quickest way in, above the form. Nothing where Google can't be used. */
export default function GoogleButton({ before }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  if (!googleReady) return null;
  const go = async () => {
    setBusy(true);
    setError('');
    before?.();
    try { await base44.auth.google(); } catch (e) { setError(e.message); }
    setBusy(false);
  };
  return (
    <>
      <button type="button" disabled={busy} onClick={go} className="w-full h-12 rounded-xl bg-white text-[#1f1f1f] text-[15px] font-semibold flex items-center justify-center gap-2 disabled:opacity-60">
        {busy && <Loader2 size={17} className="animate-spin" />}{t('Continue with Google')}
      </button>
      {error && <p role="alert" className="mt-3 text-sm text-bad">{error}</p>}
      <p className="my-5 flex items-center gap-3 text-xs text-muted-foreground"><span className="flex-1 h-px bg-border" />{t('or with your email')}<span className="flex-1 h-px bg-border" /></p>
    </>
  );
}
