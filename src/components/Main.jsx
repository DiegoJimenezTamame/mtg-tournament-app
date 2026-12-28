import React from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { HeartPulse, House, Medal, Scale, Settings2, Store, Swords } from 'lucide-react';
import { t } from '@/lib/i18n';
import Page from '~/components/Page';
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
  const { pathname, state } = useLocation();
  if (state?.back) return <Page title={title} {...props} />;
  return (
    <Page
      title={title}
      left={<button onClick={() => navigate('/settings')} aria-label={t('Settings')} className="w-12 h-12 flex items-center justify-center flex-shrink-0"><Settings2 size={23} strokeWidth={2.2} /></button>}
      tabs={TABS[side]}
      tab={pathname}
      onTab={(to) => to !== pathname && navigate(to, { replace: true })}
      {...props}
    />
  );
}
