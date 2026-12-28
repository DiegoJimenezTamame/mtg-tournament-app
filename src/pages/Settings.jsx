import React, { useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { ShieldCheck, UserPlus, UserRound } from 'lucide-react';
import { Heading } from '@/components/mtg/BottomSheet';
import OuphePicture from '@/components/mtg/OuphePicture';
import OupheSkins from '@/components/mtg/OupheSkins';
import { Choices } from '@/components/play/Stepper';
import { onPhone } from '@/lib/device';
import { language, PRINTED, t } from '@/lib/i18n';
import { FONTS, SKINS } from '@/lib/look';
import { oupheSkin } from '@/lib/oupheSkins';
import { getSettings, saveSettings } from '@/lib/settings';
import Invite from '~/components/Invite';
import Page, { Row, Toggle } from '~/components/Page';
import { GROUPS } from '~/lib/news';
import { isOff, toggleGroup, turnOff, turnOn, wantsNews } from '~/lib/watch';
import { useToast } from '@/components/ui/use-toast';
import { useAccount } from '~/lib/account';

const SKIN_NAMES = { plum: t('Plum and gold'), ink: t('Ouphe ink'), teal: t('Teal workbench'), frame: t('Old card frame') };
const FONT_NAMES = { classic: t('Classic'), magic: t('Old Magic cards'), plain: t('Neutral') };

const NEWS = { rounds: t('Pairings, seats and the end'), clock: t('Clock, time out and extra turns'), match: t('Results and the organizer'), lists: t('Decklists'), calls: t('Calls and disagreements'), people: t('People who join or leave'), results: t('All results are in') };

/** Which news somebody wants, for each side. */
function Notifications() {
  const { toast } = useToast();
  const [on, setOn] = useState(wantsNews() === true);
  const [, again] = useState(0);
  const flip = async (next) => {
    if (!next) { turnOff(); setOn(false); return; }
    try { if (await turnOn() === 'on') setOn(true); else toast({ title: t('Notifications are blocked'), description: t('Allow them for this app in your phone\'s settings.') }); } catch (e) { console.error(e); }
  };
  return (
    <>
      <div className="mt-5" />
      <Toggle label={t('Notifications')} hint={onPhone ? t('Also with the screen off, while a tournament is going on') : t('While this page is open. In the Android app also with the screen off')} checked={on} onChange={flip} />
      {on && [['play', t('When I play')], ['organize', t('When I organize')]].map(([side, title]) => (
        <section key={side} aria-label={title} className="mt-3"><h4 className="text-xs text-muted-foreground">{title}</h4>{GROUPS[side].map((g) => <Toggle key={g} label={NEWS[g]} checked={!isOff(side, g)} onChange={() => { toggleGroup(side, g); again((n) => n + 1); }} />)}</section>
      ))}
    </>
  );
}

/** A tiny screen in the colors and shapes of a skin. */
function SkinChoice({ id, chosen, onClick }) {
  const { colors: c, shape } = SKINS[id];
  const slant = shape === 'slant';
  const round = { slant: 5, flat: 0, plate: 4 }[shape];
  return (
    <button role="radio" aria-checked={chosen} onClick={onClick} className={`rounded-xl overflow-hidden text-left bg-secondary ${chosen ? 'ring-2 ring-action' : ''}`}>
      <span className="flow-root h-24 relative overflow-hidden" style={{ background: c.background }}>
        <span className="block" style={shape === 'plate' ? { margin: '6px 8px 0', height: 38, borderRadius: 5, border: `4px solid ${c.header}`, background: c.raised } : { height: 44, background: c.header, clipPath: slant ? 'polygon(0 0, 100% 0, 100% 70%, 0 100%)' : undefined }} />
        <OuphePicture className="absolute right-3 top-1.5 h-8" />
        {[62, 44].map((width) => <span key={width} className="flex items-center gap-1.5 px-2 mt-2"><i className="w-2.5 h-3" style={{ background: slant ? c.tag : c.action, borderRadius: slant ? 2 : 0 }} /><i className="h-1.5" style={{ width: `${width}%`, background: c.text, borderRadius: round }} /></span>)}
      </span>
      <span className="block px-3 py-2 text-sm font-medium">{SKIN_NAMES[id]}</span>
    </button>
  );
}

export default function Settings() {
  const [settings, setSettings] = useState(getSettings());
  const [params, setParams] = useSearchParams();
  const navigate = useNavigate();
  const { user } = useAccount();
  const set = (changes) => setSettings(saveSettings(changes));
  if (params.get('page') === 'ouphe') return <Page title={t('Customize your Ouphe')} back="/settings" move="comb"><OupheSkins /></Page>;
  if (params.get('page') === 'invite') return <Page title={t('Invite a friend')} back="/settings" move="wave"><Invite /></Page>;
  return (
    <Page title={t('Settings')} move="gear">
      <Row Icon={UserRound} title={t('Profile')} detail={user ? user.email : t('Your name and your Ouphe account')} onClick={() => navigate('/profile')} />
      <Row Icon={UserPlus} title={t('Invite a friend')} detail={t('Link and QR code to get the app')} onClick={() => setParams({ page: 'invite' })} />
      <Notifications />
      <Heading>{t('Language')}</Heading>
      <Choices label={t('Language')} value={language} onChange={(next) => { saveSettings({ language: next }); window.location.reload(); }} options={Object.entries(PRINTED).map(([id, label]) => ({ id, label }))} />
      <Heading>{t('Appearance')}</Heading>
      <div className="grid grid-cols-2 gap-3" role="radiogroup" aria-label={t('Appearance')}>{Object.keys(SKINS).map((id) => <SkinChoice key={id} id={id} chosen={settings.skin === id} onClick={() => set({ skin: id })} />)}</div>
      <Heading>{t('Font')}</Heading>
      <Choices label={t('Font')} value={settings.font} onChange={(font) => set({ font })} options={Object.keys(FONTS).map((id) => ({ id, label: FONT_NAMES[id] }))} />
      <div className="mt-5"><Row title={t('Customize your Ouphe')} detail={oupheSkin().name} onClick={() => setParams({ page: 'ouphe' })} /></div>
      <Toggle label={t('Animations')} hint={t('The Ouphe moves, and confetti falls for the winner')} checked={settings.mascot} onChange={(mascot) => set({ mascot })} />
      <Toggle label={t('Sound effects')} hint={t('When the time is up and when a round starts')} checked={settings.sound} onChange={(sound) => set({ sound })} />
      <Toggle label={t('Vibration')} checked={settings.vibrate} onChange={(vibrate) => set({ vibrate })} />
      <div className="mt-5"><Row Icon={ShieldCheck} title={t('Privacy')} onClick={() => navigate('/privacy')} /></div>
      <p className="mt-8 text-xs text-muted-foreground text-center">Ouphe Tournaments {__VERSION__}{__BUILD__ && ` (${__BUILD__})`}</p>
      <p className="mt-2 text-xs text-muted-foreground text-center">{t('Unofficial fan content, not approved by Wizards of the Coast.')}</p>
    </Page>
  );
}
