import React, { useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { BellRing, ClipboardList, Languages, Palette, PawPrint, ShieldCheck, Swords, UserPlus, UserRound, Volume2 } from 'lucide-react';
import { Heading } from '@/components/mtg/BottomSheet';
import OuphePicture from '@/components/mtg/OuphePicture';
import OupheSkins from '@/components/mtg/OupheSkins';
import { onPhone } from '@/lib/device';
import { language, PRINTED, t } from '@/lib/i18n';
import { FONTS, SKINS } from '@/lib/look';
import { oupheSkin } from '@/lib/oupheSkins';
import { getSettings, saveSettings } from '@/lib/settings';
import { nameOfLanguage } from '@/lib/translate';
import Invite from '~/components/Invite';
import LanguageSheet from '~/components/LanguageSheet';
import Page, { Row, Toggle } from '~/components/Page';
import { GROUPS } from '~/lib/news';
import { isOff, toggleGroup, turnOff, turnOn, wantsNews } from '~/lib/watch';
import { useToast } from '@/components/ui/use-toast';
import { useAccount } from '~/lib/account';

const SKIN_NAMES = { plum: t('Plum and gold'), ink: t('Ouphe ink'), teal: t('Teal workbench'), frame: t('Old card frame') };
const FONT_NAMES = { classic: t('Classic'), magic: t('Old Magic cards'), plain: t('Neutral') };

const SIDES = [['play', t('When I play'), Swords], ['organize', t('When I organize'), ClipboardList]];
const NEWS = { rounds: t('Pairings, seats and the end'), clock: t('Clock, time out and extra turns'), match: t('Results and the organizer'), lists: t('Decklists'), calls: t('Calls and disagreements'), people: t('People who join or leave'), results: t('All results are in') };

/** Which news somebody wants. Each side has its own page, so that few switches are visible at once. */
function Notifications({ open }) {
  const { toast } = useToast();
  const [on, setOn] = useState(wantsNews() === true);
  const flip = async (next) => {
    if (!next) { turnOff(); setOn(false); return; }
    try { if (await turnOn() === 'on') setOn(true); else toast({ title: t('Notifications are blocked'), description: t('Allow them for this app in your phone\'s settings.') }); } catch (e) { console.error(e); }
  };
  return (
    <>
      <Toggle label={t('Notifications')} hint={onPhone ? t('Also with the screen off, while a tournament is going on') : t('While this page is open. In the Android app also with the screen off')} checked={on} onChange={flip} />
      {on && <Menu className="mt-4">{SIDES.map(([side, title, Icon]) => <Row key={side} Icon={Icon} title={title} detail={t('{0} of {1}', GROUPS[side].filter((g) => !isOff(side, g)).length, GROUPS[side].length)} onClick={() => open(`news-${side}`)} />)}</Menu>}
    </>
  );
}
function NewsOf({ side }) {
  const [, again] = useState(0);
  return GROUPS[side].map((g) => <Toggle key={g} label={NEWS[g]} checked={!isOff(side, g)} onChange={() => { toggleGroup(side, g); again((n) => n + 1); }} />);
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

/** The rows of a menu on one card, as in Ouphe Collector. */
const Menu = ({ children, className = '' }) => <div className={`rounded-xl bg-card px-4 ${className}`}>{children}</div>;

export default function Settings() {
  const [settings, setSettings] = useState(getSettings());
  const [params, setParams] = useSearchParams();
  const navigate = useNavigate();
  const { user } = useAccount();
  const [languages, setLanguages] = useState(false);
  const set = (changes) => setSettings(saveSettings(changes));
  const open = (page) => setParams({ page });   // part of the address, so that Android's back button returns to the list
  const effects = [settings.sound && t('Sound effects'), settings.vibrate && t('Vibration'), settings.mascot && t('Animations')].filter(Boolean);
  const pages = {
    invite: { title: t('Invite a friend'), detail: t('Link and QR code to get the app'), Icon: UserPlus, move: 'wave', body: () => <Invite /> },
    news: { title: t('Notifications'), detail: wantsNews() === true ? t('Turned on') : t('Turned off'), Icon: BellRing, move: 'wave', body: () => <Notifications open={open} /> },
    look: { title: t('Appearance'), detail: `${SKIN_NAMES[settings.skin] || ''}, ${FONT_NAMES[settings.font] || ''}`, Icon: Palette, move: 'comb', body: () => (
      <>
        <div className="grid grid-cols-2 gap-3" role="radiogroup" aria-label={t('Appearance')}>{Object.keys(SKINS).map((id) => <SkinChoice key={id} id={id} chosen={settings.skin === id} onClick={() => set({ skin: id })} />)}</div>
        <Heading>{t('Font')}</Heading>
        <div className="space-y-2" role="radiogroup" aria-label={t('Font')}>
          {Object.entries(FONTS).map(([id, font]) => (
            <button key={id} role="radio" aria-checked={settings.font === id} onClick={() => set({ font: id })} className={`w-full min-h-[60px] px-4 py-2 rounded-xl flex items-center justify-between gap-3 text-left bg-secondary ${settings.font === id ? 'ring-2 ring-action' : ''}`}>
              <span className="min-w-0 text-sm font-medium">{FONT_NAMES[id]}</span>
              <span className="text-xl leading-tight whitespace-nowrap" style={{ fontFamily: font.display, fontSizeAdjust: 'none' }}>Counterspell</span>
            </button>
          ))}
        </div>
      </>
    ) },
    ouphe: { title: t('Customize your Ouphe'), detail: oupheSkin().name, Icon: PawPrint, move: 'comb', body: () => <OupheSkins /> },
    effects: { title: t('Sounds and animations'), detail: effects.join(', ') || t('Turned off'), Icon: Volume2, move: 'gear', body: () => (
      <>
        <Toggle label={t('Sound effects')} hint={t('When the time is up and when a round starts')} checked={settings.sound} onChange={(sound) => set({ sound })} />
        <Toggle label={t('Vibration')} checked={settings.vibrate} onChange={(vibrate) => set({ vibrate })} />
        <Toggle label={t('Animations')} hint={t('The Ouphe moves, and confetti falls for the winner')} checked={settings.mascot} onChange={(mascot) => set({ mascot })} />
      </>
    ) },
  };
  const page = params.get('page');
  const side = SIDES.find(([id]) => page === `news-${id}`);
  if (side) return <Page title={side[1]} back="/settings" move="wave"><NewsOf side={side[0]} /></Page>;
  if (pages[page]) return <Page key={page} title={pages[page].title} back="/settings" move={pages[page].move}>{pages[page].body()}</Page>;
  const row = (key) => <Row key={key} Icon={pages[key].Icon} title={pages[key].title} detail={pages[key].detail} onClick={() => open(key)} />;
  return (
    <Page title={t('Settings')} move="gear">
      <Menu>
        <Row Icon={UserRound} title={t('Profile')} detail={user ? user.email : t('Your name and your Ouphe account')} onClick={() => navigate('/profile')} />
        {row('invite')}
        {row('news')}
        <Row Icon={Languages} title={t('Language')} detail={nameOfLanguage(language)} onClick={() => setLanguages(true)} />
        {row('look')}
        {row('ouphe')}
        {row('effects')}
        <Row Icon={ShieldCheck} title={t('Privacy')} detail={`Ouphe Tournaments ${__VERSION__}${__BUILD__ && ` (${__BUILD__})`}`} onClick={() => navigate('/privacy')} />
      </Menu>
      <p className="mt-6 text-xs text-muted-foreground text-center">{t('Unofficial fan content, not approved by Wizards of the Coast.')}{!PRINTED[language] && ' Translated by Google.'}</p>
      {languages && <LanguageSheet onClose={() => setLanguages(false)} />}
    </Page>
  );
}
