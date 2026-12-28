import { useToast } from '@/components/ui/use-toast';
import { onPhone, share } from '@/lib/device';
import { t } from '@/lib/i18n';

/** Android's share menu, the browser's, or the clipboard. */
export function useSend() {
  const { toast } = useToast();
  return async (title, text) => {
    try {
      await share({ title, text });
      if (!onPhone && !navigator.share) toast({ title: t('Copied') });
    } catch (e) {
      if (e.name !== 'AbortError') toast({ title: t('Could not share it') });
    }
  };
}
