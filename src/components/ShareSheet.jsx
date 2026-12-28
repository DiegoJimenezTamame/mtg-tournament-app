import React, { useEffect, useState } from 'react';
import { Link2, Share2 } from 'lucide-react';
import BottomSheet, { Plain, Primary } from '@/components/mtg/BottomSheet';
import LoadingOuphe from '@/components/mtg/LoadingOuphe';
import { useToast } from '@/components/ui/use-toast';
import { onPhone, share } from '@/lib/device';
import { t } from '@/lib/i18n';
import { invitation } from '~/lib/invite';
import { useSend } from '~/lib/send';

/** Sends a picture with the QR code, and the link beside it. { title, when, what, code, link, notice, kind: 'tournament' | 'league' } */
export default function ShareSheet({ title, host, when = '', what = '', code, link, notice = '', kind = 'tournament', onClose }) {
  const { toast } = useToast();
  const send = useSend();
  const [picture, setPicture] = useState(null);   // { bytes, url }
  const [failed, setFailed] = useState(false);
  const league = kind === 'league';
  useEffect(() => {
    let url = '';
    let here = true;
    invitation({ title, host, when, what, code, link, app: t('Ouphe Tournaments'), call: league ? t('Scan to see the league') : t('Scan to join'), codeLabel: t('or type the code in the app') })
      .then((bytes) => { if (!here) return; url = URL.createObjectURL(new Blob([bytes], { type: 'image/png' })); setPicture({ bytes, url }); }, (e) => { console.error(e); if (here) setFailed(true); });
    return () => { here = false; if (url) URL.revokeObjectURL(url); };
  }, [title, when, what, code, link, league, host]);
  const text = [`*${title}*`, host?.name, when, what, notice, `${league ? t('See the league:') : t('Join here:')} ${link}`, t('Code: {0}', code)].filter(Boolean).join('\n');
  const go = async () => {
    const name = `${title.replace(/[^\p{L}\p{N} _-]/gu, '').trim().slice(0, 40) || code}.png`;
    try {
      if (onPhone) { await share({ title, text, name, type: 'image/png', bytes: picture.bytes }); return; }
      const file = new File([picture.bytes], name, { type: 'image/png' });
      if (navigator.canShare?.({ files: [file] })) { await navigator.share({ files: [file], title, text }); return; }
      await share({ title, name, type: 'image/png', bytes: picture.bytes });   // a computer: the picture is saved, the text copied
      await navigator.clipboard?.writeText(text);
      toast({ title: t('The picture is saved and the text is copied') });
    } catch (e) { if (e.name !== 'AbortError') toast({ title: t('Could not share it') }); }
  };
  return (
    <BottomSheet title={league ? t('Share the league') : t('Share the tournament')} onClose={onClose}>
      <div className="flex justify-center mb-4 min-h-[180px]">{picture ? <img data-invitation src={picture.url} alt={`${title}, ${code}`} className="w-[min(58vw,15rem)] max-h-[48vh] object-contain rounded-xl" /> : !failed && <LoadingOuphe />}</div>
      <div className="grid gap-2">
        <Primary disabled={!picture} className="!h-[52px] !text-base inline-flex items-center justify-center gap-2" onClick={go}><Share2 size={19} /> {t('Send it')}</Primary>
        <Plain className="!h-12 inline-flex items-center justify-center gap-2" onClick={() => send(title, text)}><Link2 size={17} /> {t('Only the text and the link')}</Plain>
      </div>
      <p className="mt-3 text-xs text-muted-foreground text-center break-all select-text">{link}</p>
    </BottomSheet>
  );
}
