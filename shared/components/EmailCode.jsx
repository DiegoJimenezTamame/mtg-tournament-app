import React, { useEffect, useState } from 'react';
import { base44 } from '@/api/base44Client';
import { AuthForm, Field } from '@/components/AuthLayout';
import { t } from '@/lib/i18n';

const PAUSE = 60;   // seconds between two emails, the server's limit

/** Asks for the code from an email. `type` is 'signup' or 'recovery'; a right code logs in. */
export default function EmailCode({ email, type, onDone }) {
  const [code, setCode] = useState('');
  const [wait, setWait] = useState(PAUSE);
  const [note, setNote] = useState('');
  useEffect(() => {
    const timer = setInterval(() => setWait((n) => Math.max(0, n - 1)), 1000);
    return () => clearInterval(timer);
  }, []);
  const again = async () => {
    setWait(PAUSE);
    try {
      await (type === 'signup' ? base44.auth.resend(email) : base44.auth.resetPasswordRequest(email));
      setNote(t('A new code is on its way.'));
    } catch (e) { setNote(e.message); }
  };
  return (
    <>
      <AuthForm label={t('Continue')} disabled={code.replace(/\D/g, '').length < 6} onSubmit={async () => { await base44.auth.enterCode(email, code, type); onDone?.(); }}>
        <Field label={t('Code from the email')} value={code} onChange={setCode} inputMode="numeric" autoComplete="one-time-code" maxLength={12} autoFocus hint={t('Nothing there? Look in your spam folder too.')} className="text-center !text-xl tracking-[0.3em] tabular-nums" />
      </AuthForm>
      <button type="button" disabled={wait > 0} onClick={again} className="h-11 mt-2 text-sm text-action disabled:text-muted-foreground">{wait > 0 ? t('Send a new code in {0} s', wait) : t('Send a new code')}</button>
      {note && <p role="status" className="text-sm text-muted-foreground">{note}</p>}
    </>
  );
}
