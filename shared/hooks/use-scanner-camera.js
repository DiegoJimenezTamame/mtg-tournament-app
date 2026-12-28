import { useEffect, useRef, useState } from 'react';
import { CardScanner } from '@/lib/scanner';
import { t } from '@/lib/i18n';

/**
 * Runs the native camera behind the element in boxRef while `active` is true.
 * onCard is called for every recognised card. With table: true the camera only waits for CardScanner.readTable(). Returns the flashlight controls.
 */
export function useScannerCamera(boxRef, { active, continuous = false, table = false, onCard, onError }) {
  const handlers = useRef({ onCard, onError });
  handlers.current = { onCard, onError };
  const [hasTorch, setHasTorch] = useState(false);
  const [torch, setTorch] = useState(false);

  useEffect(() => {
    if (!active) return undefined;
    let closed = false;
    const box = boxRef.current;
    const bounds = () => {
      const { x, y, width, height } = box.getBoundingClientRect();
      return { x, y, width, height };
    };
    const follow = () => CardScanner.setBounds(bounds()).catch(() => {});
    const listener = CardScanner.addListener('card', (hit) => { if (!closed) handlers.current.onCard(hit); });
    const observer = new ResizeObserver(follow);
    observer.observe(box);
    window.addEventListener('scroll', follow, true);
    window.addEventListener('resize', follow);
    document.documentElement.classList.add('scanner-live');
    CardScanner.start({ ...bounds(), continuous, table }).then((info) => {
      if (!closed) setHasTorch(Boolean(info?.torch));
    }).catch((e) => {
      if (closed) return;
      handlers.current.onError(e.code === 'PERMISSION'
        ? t('The scanner needs the camera. Allow it in Android settings, or upload a photo instead.')
        : e.message || t('The camera could not be opened.'));
    });
    return () => {
      closed = true;
      observer.disconnect();
      window.removeEventListener('scroll', follow, true);
      window.removeEventListener('resize', follow);
      document.documentElement.classList.remove('scanner-live');
      listener.then((l) => l.remove());
      CardScanner.stop().catch(() => {});
      setTorch(false);
    };
  }, [active, continuous, table, boxRef]);

  const toggleTorch = () => {
    const on = !torch;
    setTorch(on);
    CardScanner.setTorch({ on }).catch(() => setTorch(false));
  };
  return { hasTorch, torch, toggleTorch };
}
