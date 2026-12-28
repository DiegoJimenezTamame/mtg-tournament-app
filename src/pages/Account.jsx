import React, { useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { KeyRound, LogOut, ShieldCheck, Trash2 } from 'lucide-react';
import { base44 } from '@/api/base44Client';
import { AuthForm, Field } from '@/components/AuthLayout';
import EmailCode from '@/components/EmailCode';
import GoogleButton from '@/components/GoogleButton';
import BottomSheet, { Plain } from '@/components/mtg/BottomSheet';
import { useToast } from '@/components/ui/use-toast';
import { MIN_PASSWORD, passwordProblem } from '@/lib/cloud';
import { t } from '@/lib/i18n';
import Page, { Big, Note, Row, Sure } from '~/components/Page';
import { deleteAccount, logOut, startAccount, useAccount } from '~/lib/account';

const Link = ({ children, ...props }) => <button type="button" {...props} className="block h-11 text-sm text-action">{children}</button>;
const good = async (password, email) => { const problem = await passwordProblem(password, email); if (problem) throw new Error(problem); };

function Out({ go, mode }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const mail = <Field label={t('Email')} type="email" value={email} onChange={setEmail} autoComplete="email" />;
  if (mode === 'confirm' || mode === 'recover') {
    return (
      <>
        <Note className="mb-5">{mode === 'confirm' ? t('We sent a code to {0}. If that address already has an account, no email comes: log in instead.', email.trim()) : t('If {0} has an account, a code is on its way.', email.trim())}</Note>
        <EmailCode email={email} type={mode === 'confirm' ? 'signup' : 'recovery'} onDone={() => mode === 'recover' && go('new')} />
        <Link onClick={() => go('login')}>{t('Back to log in')}</Link>
      </>
    );
  }
  if (mode === 'forgot') {
    return (
      <>
        <Note className="mb-5">{t('We email you a code to choose a new one.')}</Note>
        <AuthForm label={t('Send the code')} busyLabel={t('Sending...')} onSubmit={async () => { await base44.auth.resetPasswordRequest(email); go('recover'); }}>{mail}</AuthForm>
        <Link onClick={() => go('login')}>{t('Back to log in')}</Link>
      </>
    );
  }
  const make = mode === 'register';
  const enter = async () => {
    if (make) {
      await good(password, email.trim());
      const { session } = await base44.auth.register(email, password);
      if (!session) go('confirm');
      return;
    }
    try { await base44.auth.login(email, password); } catch (e) {
      if (e.code !== 'email_not_confirmed') throw e;
      await base44.auth.resend(email).catch(console.error);
      go('confirm');
    }
  };
  return (
    <>
      <Note className="mb-5">{t('One account for every Ouphe app: if you have one in Ouphe Collector, it works here too. With it, your tournaments open on every phone, what you play stays with you, and you can hand in the decks you keep there.')}</Note>
      <GoogleButton />
      <AuthForm label={make ? t('Create account') : t('Log in')} busyLabel={make ? t('Creating account...') : t('Logging in...')} onSubmit={enter}>
        {mail}
        <Field key={mode} label={t('Password')} type="password" value={password} onChange={setPassword} autoComplete={make ? 'new-password' : 'current-password'} hint={make ? t('At least {0} characters', MIN_PASSWORD) : undefined} />
      </AuthForm>
      {!make && <Link onClick={() => go('forgot')}>{t('Forgot password?')}</Link>}
      <Plain className="w-full !h-12 mt-3" onClick={() => go(make ? 'login' : 'register')}>{make ? t('I already have an account') : t('Create an account')}</Plain>
      <Note className="mt-5 text-center">{t('Without an account, everything else works the same.')}</Note>
    </>
  );
}

function NewPassword({ user, onDone }) {
  const [password, setPassword] = useState('');
  return (
    <AuthForm label={t('Set new password')} onSubmit={async () => { await good(password, user?.email); await base44.auth.resetPassword(password); onDone(); }}>
      <Field label={t('New password')} type="password" value={password} onChange={setPassword} autoComplete="new-password" hint={t('At least {0} characters', MIN_PASSWORD)} />
    </AuthForm>
  );
}
function Change({ user, onDone }) {
  const [old, setOld] = useState('');
  const [next, setNext] = useState('');
  return (
    <AuthForm label={t('Change Password')} busyLabel={t('Changing...')} onSubmit={async () => { await good(next, user.email); await base44.auth.changePassword(user.email, old, next); onDone(); }}>
      <Field label={t('Current password')} type="password" value={old} onChange={setOld} autoComplete="current-password" />
      <Field label={t('New password')} type="password" value={next} onChange={setNext} autoComplete="new-password" hint={t('At least {0} characters', MIN_PASSWORD)} />
    </AuthForm>
  );
}
function Delete({ user, onDone, onClose }) {
  const [password, setPassword] = useState('');
  const [sure, setSure] = useState(false);
  return (
    <BottomSheet title={t('Delete your account?')} onClose={onClose}>
      <p className="mb-3 text-sm font-medium text-bad">{t('It is the same account as in Ouphe Collector: your collections, decks and wishlist there are deleted too.')}</p>
      <Note className="mb-5">{t('Your history of played tournaments goes as well. Tournaments you made on this phone stay here. It can\'t be brought back.')}</Note>
      <AuthForm danger disabled={!user.password && !sure} label={t('Delete account for good')} onSubmit={async () => { await deleteAccount(password); onDone(); }}>
        {user.password
          ? <Field label={t('Your password')} type="password" value={password} onChange={setPassword} autoComplete="current-password" />
          : <label className="flex items-center gap-3 min-h-[48px] text-sm font-medium"><input type="checkbox" checked={sure} onChange={(e) => setSure(e.target.checked)} className="w-5 h-5" />{t('Yes, delete everything')}</label>}
      </AuthForm>
    </BottomSheet>
  );
}

/** The Ouphe account: logging in, and everything about it. */
export default function Account() {
  const navigate = useNavigate();
  const from = useLocation().state?.back;
  const { toast } = useToast();
  const { user } = useAccount();
  const [mode, go] = useState('login');
  const [sheet, setSheet] = useState('');
  const [busy, setBusy] = useState(false);
  useEffect(() => { startAccount(); }, []);
  const leave = async (force) => {
    setBusy(true);
    try { await logOut({ force }); toast({ title: t('Logged out') }); } catch (e) { if (e.unsaved) setSheet('unsaved'); else { console.error(e); toast({ title: t('That did not work. Look again.') }); } }
    setBusy(false);
  };
  if (user && mode === 'new') return <Page title={t('Choose a new password')} move="gear"><NewPassword user={user} onDone={() => { go('login'); toast({ title: t('Password changed') }); }} /></Page>;
  if (!user) {
    const title = { login: t('Log in'), register: t('Create your account'), confirm: t('Confirm your email'), forgot: t('Forgot password?'), recover: t('Look in your email'), new: t('Choose a new password') }[mode];
    return <Page title={title} back="/settings" move="wave"><div className="max-w-sm mx-auto pt-1"><Out mode={mode} go={go} /><Link onClick={() => navigate('/privacy')}>{t('Privacy')}</Link></div></Page>;
  }
  return (
    <Page title={t('Ouphe account')} back="/settings" move="wave" action={<Big onClick={() => navigate(from || '/', { replace: true })}>{from ? t('Continue') : t('To my tournaments')}</Big>}>
      <p className="text-sm text-muted-foreground">{t('Logged in as')}</p>
      <p data-email className="title !text-[1.25rem] break-all">{user.email}</p>
      <Note className="mt-3 mb-4">{t('Tournaments you make or join now belong to your account. Log in on another phone, and they are there.')}</Note>
      {user.password && <Row Icon={KeyRound} title={t('Change Password')} onClick={() => setSheet('password')} />}
      <Row Icon={ShieldCheck} title={t('Privacy')} onClick={() => navigate('/privacy')} />
      <Row Icon={LogOut} title={busy ? t('One moment...') : t('Log out')} detail={t('Your account\'s tournaments leave this phone and stay in your account')} onClick={() => !busy && leave(false)} />
      <Row Icon={Trash2} bad title={t('Delete Account')} onClick={() => setSheet('delete')} />
      {sheet === 'password' && <BottomSheet title={t('Change Password')} onClose={() => setSheet('')}><Change user={user} onDone={() => { setSheet(''); toast({ title: t('Password changed'), description: t('Other devices have been logged out') }); }} /></BottomSheet>}
      {sheet === 'delete' && <Delete user={user} onClose={() => setSheet('')} onDone={() => { setSheet(''); toast({ title: t('Your account is deleted') }); }} />}
      {sheet === 'unsaved' && <Sure title={t('Log out anyway?')} text={t('Something hasn\'t reached the server yet. Those tournaments stay on this phone.')} yes={t('Log out')} onYes={() => leave(true)} onClose={() => setSheet('')} />}
    </Page>
  );
}
