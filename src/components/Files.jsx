import React, { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Eye, FileDown, FileInput, HardDriveDownload, Loader2, Trash2 } from 'lucide-react';
import BottomSheet, { Primary } from '@/components/mtg/BottomSheet';
import { useToast } from '@/components/ui/use-toast';
import { onPhone, saveFile, share } from '@/lib/device';
import { t } from '@/lib/i18n';
import { Note, Row, Second, Sure } from '~/components/Page';
import { backupFile, copyFile, dropCopy, keepCopy, readFile, restore } from '~/lib/files';
import { day } from '~/lib/words';

const bytes = (text) => new TextEncoder().encode(text);
/** Send or save. record: the organizer's, with the choice of a backup; state: what somebody else may see, or a promise of it. */
export function FileSheet({ record, state, onClose }) {
  const { toast } = useToast();
  const [kind, setKind] = useState(record ? '' : 'copy');
  const [busy, setBusy] = useState(false);
  const go = async (how) => {
    setBusy(true);
    try {
      const { name, type, text } = kind === 'backup' ? backupFile(record) : copyFile(record ? record.state : await (typeof state === 'function' ? state() : state));
      if (how === 'save') { if (await saveFile(name, type, onPhone ? bytes(text) : text)) toast({ title: t('Saved') }); } else {
        const file = !onPhone && new File([text], name, { type });
        if (file && navigator.canShare?.({ files: [file] })) await navigator.share({ files: [file], title: name }); else await share({ title: name, name, type, bytes: bytes(text) });
      }
      onClose();
    } catch (e) { if (e.name !== 'AbortError') { console.error(e); toast({ title: e.offline ? t('No connection. Try again.') : t('Could not share it') }); } } finally { setBusy(false); }
  };
  return (
    <BottomSheet title={t('Save as a file')} onClose={onClose}>
      {!kind ? (
        <>
          <Row Icon={Eye} title={t('A copy to look at')} detail={t('For everybody. It holds only what everybody may see, and also opens without a connection.')} onClick={() => setKind('copy')} />
          <Row Icon={HardDriveDownload} title={t('A backup for organizers')} detail={t('Everything, to bring it back on another phone or after deleting it.')} onClick={() => setKind('backup')} />
        </>
      ) : (
        <>
          <Note className="mb-4">{kind === 'backup' ? t('Whoever has this file can see and change everything, even delete it. Only give it to someone you trust.') : t('Whoever gets the file opens it in the app or on the website with "Open a file". It stays as it is today.')}</Note>
          <div className="flex gap-2"><Second disabled={busy} onClick={() => go('save')}><FileDown size={18} /> {t('Save')}</Second><Primary disabled={busy} className="flex-1 !h-[52px] !text-base" onClick={() => go('send')}>{t('Send it')}</Primary></div>
        </>
      )}
    </BottomSheet>
  );
}

const waiting = { text: '', listeners: new Set() };
/** A file that Android gave to the app: opened from WhatsApp, Drive or the files. */
export function fileArrived(text) { waiting.text = text; waiting.listeners.forEach((f) => f()); }

/** Says what is in a file and opens it after a yes. */
function Opened({ text, onClose }) {
  const navigate = useNavigate();
  const { toast } = useToast();
  const [found] = useState(() => readFile(text));
  const [busy, setBusy] = useState(false);
  if (!found) return <BottomSheet title={t('Open a file')} onClose={onClose}><Note>{t('This is not a file of Ouphe Tournaments, or it is damaged.')}</Note></BottomSheet>;
  const full = found.kind === 'backup';
  const go = async () => {
    setBusy(true);
    try {
      if (full) { const { path, how } = await restore(found); onClose(); navigate(path); toast({ title: { here: t('It is already on this phone.'), live: t('It is back, with the newest results from the server.'), new: t('It is back. It has a new code, share it again.') }[how] }); } else { const code = await keepCopy(found); onClose(); navigate(`/${found.what === 'league' ? 'l' : 'p'}/${code}`); }
    } catch (e) { console.error(e); toast({ title: e.offline ? t('No connection. Try again.') : t('That did not work. Look again.') }); setBusy(false); }
  };
  return (
    <BottomSheet title={found.name} onClose={() => !busy && onClose()}>
      <p className="text-sm text-muted-foreground">{[found.what === 'league' ? t('League') : t('Tournament'), full ? t('A backup for organizers') : t('A copy to look at'), found.made > 0 && day(found.made)].filter(Boolean).join(' · ')}</p>
      <Note className="mt-3 mb-4">{full ? t('It comes back with everything in it, and you can change it.') : t('It opens as it was that day. Nothing you do changes the original.')}</Note>
      <Primary disabled={busy} className="w-full !h-[52px] !text-base inline-flex items-center justify-center gap-2" onClick={go}>{busy && <Loader2 size={18} className="animate-spin" />}{full ? t('Bring it back') : t('Open here')}</Primary>
    </BottomSheet>
  );
}
/** Listens for files from outside. Once in the app. */
export function FilesFromOutside() {
  const [text, setText] = useState('');
  useEffect(() => { const f = () => { if (waiting.text) { setText(waiting.text); waiting.text = ''; } }; waiting.listeners.add(f); f(); return () => waiting.listeners.delete(f); }, []);
  return text ? <Opened key={text.length + text.slice(0, 60)} text={text} onClose={() => setText('')} /> : null;
}
/** The row that opens one. */
export function OpenFile() {
  const input = useRef(null);
  const take = async (e) => { const file = e.target.files?.[0]; e.target.value = ''; if (file) fileArrived(file.size > 6e6 ? '?' : await file.text().catch(() => '?') || '?'); };
  return <><Row Icon={FileInput} title={t('Open a file')} detail={t('A league or tournament that somebody sent you, or your backup')} onClick={() => input.current.click()} /><input ref={input} type="file" accept=".json,application/json" aria-label={t('Open a file')} onChange={take} className="hidden" /></>;
}
/** On a page that came from a file. */
export function CopyNote({ made, code }) {
  const navigate = useNavigate();
  const [sure, setSure] = useState(false);
  return (
    <div data-copy className="mt-6">
      <Note className="mb-1">{t('From a file, as it was on {0}.', day(made))}</Note>
      <Row Icon={Trash2} bad title={t('Remove this copy')} onClick={() => setSure(true)} />
      {sure && <Sure title={t('Remove this copy')} text={t('It goes away from this phone. The file itself stays.')} yes={t('Remove')} onYes={async () => { await dropCopy(code); navigate('/', { replace: true }); }} onClose={() => setSure(false)} />}
    </div>
  );
}
