import React from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { HeartPulse, House, Medal, Scale, Settings2, Store, Swords, UserRound } from 'lucide-react';
import { t } from '@/lib/i18n';
import Avatar from '~/components/Avatar';
import Page from '~/components/Page';
import { useAccount, useArt } from '~/lib/account';
import { useSide } from '~/lib/side';

const RULES = { id: '/rules', label: t('Rules'), Icon: Scale };
const LIFE = { id: '/play', label: t('Life'), Icon: HeartPulse };
const TABS = {
  play: [{ id: '/', label: t('Home'), Icon: House }, { id: '/stores', label: t('Shops'), Icon: Store }, { id: '/played', label: t('History'), Icon: Medal }, RULES, LIFE],
  organize: [{ id: '/', label: t('Tournaments'), Icon: Swords }, RULES, LIFE],
};

/** The main screens of both sides. Opened from inside a tournament, they have a way back instead of tabs. */
export default function Main({ title, ...props }) {
  const navigate = useNavigate();
  const side = useSide() || 'play';
  const { user } = useAccount();
  const art = useArt();
  const { pathname, state } = useLocation();
  if (state?.back) return <Page title={title} {...props} />;
  return (
    <Page
      title={title}
      left={(
        <span className="flex flex-shrink-0 mr-1">
          <button onClick={() => navigate('/profile')} aria-label={t('Profile')} className="relative w-11 h-12 flex items-center justify-center">{art ? <Avatar art={art} className="w-8 h-8 ring-2 ring-white/40" /> : <UserRound size={23} strokeWidth={2.2} />}{user && <i data-in className="absolute right-1.5 top-2.5 w-2.5 h-2.5 rounded-full bg-action ring-2 ring-header" />}</button>
          <button onClick={() => navigate('/settings')} aria-label={t('Settings')} className="w-11 h-12 flex items-center justify-center"><Settings2 size={23} strokeWidth={2.2} /></button>
        </span>
      )}
      tabs={TABS[side]}
      tab={pathname}
      onTab={(to) => to !== pathname && navigate(to, { replace: true })}
      {...props}
    />
  );
}
