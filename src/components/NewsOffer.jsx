import React, { useState } from 'react';
import { Bell } from 'lucide-react';
import { Plain, Primary } from '@/components/mtg/BottomSheet';
import { useToast } from '@/components/ui/use-toast';
import { t } from '@/lib/i18n';
import { canOffer, turnOff, turnOn } from '~/lib/watch';

/** Offers notifications once, where they start to matter. */
export default function NewsOffer({ organizer = false, league = false }) {
  const { toast } = useToast();
  const [on, setOn] = useState(canOffer);
  if (!on) return null;
  const yes = async () => {
    try { if (await turnOn() === 'blocked') toast({ title: t('Notifications are blocked'), description: t('Allow them for this app in your phone\'s settings.') }); } catch (e) { console.error(e); }
    setOn(false);
  };
  return (
    <section data-news-offer className="mb-5 p-4 rounded-2xl bg-secondary text-left">
      <p className="flex items-center gap-2.5 font-semibold"><Bell size={19} className="text-action" /> {t('Get a notification?')}</p>
      <p className="mt-1 text-sm text-muted-foreground">{league ? t('When a date of the league is moved or called off.') : organizer ? t('When somebody joins, calls you or doesn\'t agree, and when the time is up.') : t('When your table is ready, the clock starts, or the time is up.')}</p>
      <div className="flex gap-2 mt-3"><Plain className="!h-11 flex-1 !bg-background" onClick={() => { turnOff(); setOn(false); }}>{t('No, thanks')}</Plain><Primary className="flex-1" onClick={yes}>{t('Turn on')}</Primary></div>
    </section>
  );
}
