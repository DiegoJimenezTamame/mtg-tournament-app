import React, { lazy, Suspense, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { KeyRound, LogOut, Camera, ChartNoAxesCombined, Pencil, ShieldCheck, Trash2 } from 'lucide-react';
import BottomSheet, { Heading, Plain, Primary } from '@/components/mtg/BottomSheet';
import { useToast } from '@/components/ui/use-toast';
import { t } from '@/lib/i18n';
import Avatar, { AvatarSheet } from '~/components/Avatar';
import Page, { Big, Field, Note, Row, Sure } from '~/components/Page';
import { elsewhere, logOut, saveArt, saveName, useAccount, useArt, useName } from '~/lib/account';
import { totals } from '~/lib/history';
import { useMine, usePlays } from '~/lib/store';

const Change = lazy(() => import('~/pages/Account').then((m) => ({ default: m.Change })));
const Delete = lazy(() => import('~/pages/Account').then((m) => ({ default: m.Delete })));

/** Who uses the app, and everything about the account. It works without one too. */
export default function Profile() {
  const navigate = useNavigate();
  const { toast } = useToast();
  const account = useAccount();
  const { user, history } = account;
  const mine = useMine();
  const made = mine.length + elsewhere(account, mine, usePlays()).filter((x) => !x.player && !/^league/.test(x.status || '')).length;
  const name = useName();
  const art = useArt();
  const [draft, setDraft] = useState(name);
  const [sheet, setSheet] = useState('');
  const [busy, setBusy] = useState(false);
  const close = () => setSheet('');
  const sum = totals(history);
  const keep = (e) => {
    e.preventDefault();
    const next = draft.trim().replace(/\s+/g, ' ');
    saveName(next).catch(() => toast({ title: t('No connection. Your name is saved on this phone.') }));
    close();
  };
  const leave = async (force) => {
    setBusy(true);
    try { await logOut({ force }); toast({ title: t('Logged out') }); } catch (e) { if (e.unsaved) setSheet('unsaved'); else { console.error(e); toast({ title: t('That did not work. Look again.') }); } }
    setBusy(false);
  };
  return (
    <Page title={t('Profile')} move="comb">
      <div className="flex items-center gap-4 pt-1">
        <button data-avatar onClick={() => setSheet('art')} aria-label={t('Change your picture')} className="relative flex-shrink-0 rounded-full"><Avatar art={art} /><span className="absolute -right-1 -bottom-1 w-9 h-9 rounded-full bg-action text-action-on ring-4 ring-background grid place-items-center"><Camera size={16} /></span></button>
        <div className="min-w-0 flex-1">
          <button data-name onClick={() => { setDraft(name); setSheet('name'); }} className="max-w-full min-h-[40px] flex items-center gap-2 text-left"><span className="title !text-[1.5rem] truncate">{name || t('Your name')}</span><Pencil size={16} className="text-action flex-shrink-0" /></button>
          {user ? <p data-email className="text-sm text-muted-foreground break-all">{user.email}</p> : <p className="text-sm text-muted-foreground">{t('Not logged in')}</p>}
        </div>
      </div>
      {art?.card && <p className="mt-3 text-xs text-muted-foreground">{art.card}{t(', art by {0}', art.artist)}</p>}
      {!user && (
        <section data-login className="mt-5 p-4 rounded-2xl bg-secondary">
          <p className="text-sm">{t('With an Ouphe account your tournaments open on every phone, and what you play stays with you. It is the same one as in Ouphe Collector.')}</p>
          <div className="flex gap-2 mt-4"><Plain className="!h-[52px] flex-1 !bg-background !text-[15px]" onClick={() => navigate('/account', { state: { mode: 'register' } })}>{t('Create an account')}</Plain><Big onClick={() => navigate('/account')}>{t('Log in')}</Big></div>
        </section>
      )}
      <div className="mt-5 grid grid-cols-3 gap-2 text-center">
        {[[t('Organized'), made], [t('Played'), sum.tournaments], [t('Matches won'), sum.share == null ? '–' : `${Math.round(sum.share * 100)} %`]].map(([k, v]) => <div key={k} className="py-3 px-1 rounded-xl bg-secondary"><b className="title block">{v}</b><span className="text-xs text-muted-foreground">{k}</span></div>)}
      </div>
      <div className="flex mt-3"><Big data-tracker onClick={() => navigate('/results')}><ChartNoAxesCombined size={20} /> {t('My results')}</Big></div>
      <div className="mt-4">
        <Row Icon={ShieldCheck} title={t('Privacy')} onClick={() => navigate('/privacy')} />
      </div>
      {user && (
        <>
          <Heading>{t('Account')}</Heading>
          {user.password && <Row Icon={KeyRound} title={t('Change Password')} onClick={() => setSheet('password')} />}
          <Row Icon={LogOut} title={busy ? t('One moment...') : t('Log out')} detail={t('Your account\'s tournaments leave this phone and stay in your account')} onClick={() => !busy && leave(false)} />
          <Row Icon={Trash2} bad title={t('Delete Account')} onClick={() => setSheet('delete')} />
        </>
      )}
      {sheet === 'art' && <AvatarSheet art={art} onClose={close} onSave={async (next) => { if (next?.data) { await saveArt(next); close(); return; } saveArt(next).catch(() => toast({ title: t('No connection. Your picture is saved on this phone.') })); close(); }} />}
      {sheet === 'name' && <BottomSheet title={t('Your name')} onClose={close}><form onSubmit={keep} className="grid gap-4"><Field label={t('Your name')} value={draft} onChange={(e) => setDraft(e.target.value)} maxLength={40} autoComplete="name" autoCapitalize="words" autoFocus hint={t('It is filled in when you join a tournament.')} /><Primary type="submit" className="!h-[52px] !text-base">{t('Save')}</Primary></form></BottomSheet>}
      <Suspense fallback={null}>
        {user && sheet === 'password' && <BottomSheet title={t('Change Password')} onClose={close}><Change user={user} onDone={() => { close(); toast({ title: t('Password changed'), description: t('Other devices have been logged out') }); }} /></BottomSheet>}
        {user && sheet === 'delete' && <Delete user={user} onClose={close} onDone={() => { close(); toast({ title: t('Your account is deleted') }); }} />}
      </Suspense>
      {user && sheet === 'unsaved' && <Sure title={t('Log out anyway?')} text={t('Something hasn\'t reached the server yet. Those tournaments stay on this phone.')} yes={t('Log out')} onYes={() => leave(true)} onClose={close} />}
      {!user && <Note className="mt-5 text-center">{t('Without an account, everything else works the same.')}</Note>}
    </Page>
  );
}
