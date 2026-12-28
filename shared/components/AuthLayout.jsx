import React, { useId, useState } from 'react';
import { Link } from 'react-router-dom';
import { Eye, EyeOff, Loader2 } from 'lucide-react';
import Ouphe from '@/components/mtg/Ouphe';
import { Primary } from '@/components/mtg/BottomSheet';
import { t } from '@/lib/i18n';

/** The pages before the app itself: Ouphe, a title and a form, without a card around it. */
export default function AuthLayout({ title, subtitle, footer, children }) {
  return (
    <div className="min-h-screen flex flex-col items-center bg-background px-6 pt-[8vh] pb-6">
      <div className="w-full max-w-sm flex-1">
        <Ouphe className="w-32 mb-4" />
        <h1 className="title !text-[2rem] !whitespace-normal">{title}</h1>
        {subtitle && <p className="text-sm leading-6 text-muted-foreground mt-1.5">{subtitle}</p>}
        <div className="mt-6">{children}</div>
        {footer && <div className="mt-6 text-sm text-muted-foreground space-y-1">{footer}</div>}
      </div>
      <Link to="/privacy" className="mt-8 h-11 px-4 flex items-center text-xs text-muted-foreground hover:underline">{t('Privacy and about this app')}</Link>
    </div>
  );
}

/** A labelled input. Passwords can be shown, so they only have to be typed once. */
export function Field({ label, hint, type = 'text', onChange, ...props }) {
  const id = useId();
  const [shown, setShown] = useState(false);
  const secret = type === 'password';
  return (
    <div>
      <label htmlFor={id} className="block text-sm font-medium mb-1.5">{label}</label>
      <div className="relative">
        <input
          id={id} required type={secret && shown ? 'text' : type} onChange={(e) => onChange(e.target.value)} aria-describedby={hint ? `${id}h` : undefined}
          autoCapitalize="none" autoCorrect="off" spellCheck={false} {...props}
          className={`w-full h-12 pl-4 rounded-xl bg-secondary text-base focus:outline-none focus:ring-2 focus:ring-action/60 ${secret ? 'pr-12' : 'pr-4'} ${props.className || ''}`}
        />
        {secret && (
          <button type="button" aria-label={shown ? t('Hide password') : t('Show password')} aria-pressed={shown} onClick={() => setShown(!shown)} className="absolute right-0 top-0 w-12 h-12 flex items-center justify-center text-muted-foreground">
            {shown ? <EyeOff size={19} /> : <Eye size={19} />}
          </button>
        )}
      </div>
      {hint && <p id={`${id}h`} className="text-xs text-muted-foreground mt-1.5">{hint}</p>}
    </div>
  );
}

/** A form that shows what went wrong and can't be sent twice. */
export function AuthForm({ onSubmit, label, busyLabel, danger = false, disabled = false, children }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const submit = async (e) => {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    setError('');
    try { await onSubmit(); } catch (problem) { setError(problem.message || t('Something went wrong. Try again.')); }
    setBusy(false);
  };
  return (
    <form onSubmit={submit} className="space-y-4">
      {children}
      {error && <p role="alert" className="text-sm text-bad">{error}</p>}
      <Primary type="submit" disabled={busy || disabled} className={`w-full !h-12 flex items-center justify-center gap-2 ${danger ? '!bg-bad hover:!bg-bad/90 !text-background' : ''}`}>
        {busy && <Loader2 size={17} className="animate-spin" />}{busy ? busyLabel || t('One moment...') : label}
      </Primary>
    </form>
  );
}
