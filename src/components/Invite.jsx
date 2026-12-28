import React from 'react';
import { Plain, Primary } from '@/components/mtg/BottomSheet';
import { useToast } from '@/components/ui/use-toast';
import { t } from '@/lib/i18n';
import Qr from '~/components/Qr';
import { inviteLink } from '~/lib/api';
import { useSend } from '~/lib/send';

/** The invitation, as in Ouphe Collector: a code for whoever is at the table, and a link for everybody else. */
export default function Invite() {
  const { toast } = useToast();
  const send = useSend();
  const link = inviteLink();
  const copy = async () => {
    try { await navigator.clipboard.writeText(link); toast({ title: t('Link copied') }); } catch { toast({ title: t('Could not share it') }); }
  };
  return (
    <div className="max-w-md mx-auto">
      <p className="text-sm text-muted-foreground">{t('The link leads to a page where your friends can get the app, or open it in the browser, and create their account.')}</p>
      <Qr text={link} className="w-60 mx-auto my-4" />
      <p className="text-center text-sm text-muted-foreground mb-4">{t('Next to you? They can scan this with their camera.')}</p>
      <Primary className="w-full !h-12" onClick={() => send('Ouphe Tournaments', `${t('I run my Magic tournaments with Ouphe Tournaments: pairings, clock and standings on every phone. Get it here:')} ${link}`)}>{t('Send the link')}</Primary>
      <Plain className="w-full !h-12 mt-2" onClick={copy}>{t('Copy the link')}</Plain>
    </div>
  );
}
