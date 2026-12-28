import React, { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ChevronRight, Plus, Trophy } from 'lucide-react';
import BottomSheet, { Heading, Primary } from '@/components/mtg/BottomSheet';
import OuphePicture from '@/components/mtg/OuphePicture';
import { Choices } from '@/components/play/Stepper';
import { useToast } from '@/components/ui/use-toast';
import { t } from '@/lib/i18n';
import { ListSheet, Table, Tiles } from '~/components/LeagueStats';
import Page, { Big, Field, field, Note, Row } from '~/components/Page';
import { addResult, useAccount } from '~/lib/account';
import { resultOf } from '~/lib/history';
import { add, by, drawn, noDraws, rate } from '~/lib/league';
import { useFollows } from '~/lib/store';
import { day, FORMATS, formatName, KINDS, pointsText, share, whatName, wld } from '~/lib/words';
import { Detail } from '~/pages/Played';

const ALL = [...new Set(KINDS.flatMap((k) => FORMATS[k]))].filter((f) => f !== 'Constructed');
const two = (n) => String(n).padStart(2, '0');
const today = () => { const d = new Date(); return `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}`; };
const Short = ({ name, small }) => <span className="block max-w-[44vw] sm:max-w-xs"><span className="block text-[15px] truncate">{name}</span>{small && <span className="block text-[11px] font-normal text-muted-foreground truncate">{small}</span>}</span>;

/** A tournament that was played somewhere else. */
function AddSheet({ onClose }) {
  const { toast } = useToast();
  const [v, setV] = useState({ name: '', date: today(), format: 'Standard', place: '', n: '', w: '', l: '', d: '', deck: '' });
  const [busy, setBusy] = useState(false);
  const set = (key) => (e) => setV({ ...v, [key]: e.target.value });
  const num = (x) => Math.min(9999, Math.max(0, Math.floor(Number(x) || 0)));
  const played = num(v.w) + num(v.l) + num(v.d);
  const good = played > 0 && played <= 40 && num(v.place) > 0 && num(v.n) >= num(v.place) && v.date;
  const save = async (e) => {
    e.preventDefault();
    setBusy(true);
    const [y, m, d] = v.date.split('-').map(Number);
    const kind = v.format === 'Commander' ? 'commander' : v.format === 'Sealed' ? 'sealed' : ['Draft', 'Cube'].includes(v.format) ? 'limited' : 'constructed';
    try {
      await addResult({ name: v.name.trim() || formatName(v.format), kind, format: v.format, at: new Date(y, m - 1, d, 12).getTime(), n: num(v.n), place: num(v.place), record: [num(v.w), num(v.l), num(v.d)], deck: v.deck.trim(), list: null, rounds: [], own: true });
      onClose();
    } catch (err) { console.error(err); toast({ title: t('No connection. Try again.') }); setBusy(false); }
  };
  const number = (key, label) => <Field label={label} value={v[key]} onChange={set(key)} type="number" inputMode="numeric" min={0} />;
  return (
    <BottomSheet title={t('Add a result')} tall onClose={onClose}>
      <Note className="mb-4">{t('For tournaments you played without this app.')}</Note>
      <form onSubmit={save} className="grid gap-4">
        <Field label={t('Name')} value={v.name} onChange={set('name')} placeholder={t('Friday Night Magic')} maxLength={60} />
        <div className="grid grid-cols-2 gap-3">
          <Field label={t('Date')} type="date" value={v.date} max={today()} onChange={set('date')} />
          <label className="block"><span className="text-sm font-medium mb-1.5 block">{t('Format')}</span><select value={v.format} onChange={set('format')} className={field}>{ALL.map((f) => <option key={f} value={f}>{formatName(f)}</option>)}</select></label>
        </div>
        <div className="grid grid-cols-3 gap-3">{number('w', t('Wins'))}{number('l', t('Losses'))}{number('d', t('Draws'))}</div>
        <div className="grid grid-cols-2 gap-3">{number('place', t('Your place'))}{number('n', t('How many played'))}</div>
        <Field label={t('Deck')} value={v.deck} onChange={set('deck')} maxLength={60} />
        <Primary type="submit" className="!h-[52px] !text-base" disabled={!good || busy}>{t('Save')}</Primary>
      </form>
    </BottomSheet>
  );
}

const TOPS = [[t('Winner'), (r) => r.place === 1], [t('Finalist'), (r) => r.place === 2], [t('Semifinalist'), (r) => r.place > 2 && r.place <= 4], [t('Quarterfinalist'), (r) => r.place > 4 && r.place <= 8]];

/** Everything somebody has played: by season and format, with decks and all events. */
export default function Results() {
  const navigate = useNavigate();
  const { user, history, busy } = useAccount();
  const leagues = useFollows();
  const [year, setYear] = useState('');
  const [format, setFormat] = useState('');
  const [open, setOpen] = useState(null);
  const [adding, setAdding] = useState(false);
  const [list, setList] = useState(null);
  const all = useMemo(() => history.map(resultOf), [history]);
  const years = [...new Set(all.map((r) => new Date(r.at).getFullYear()))].sort((a, b) => b - a);
  const inYear = all.filter((r) => !year || new Date(r.at).getFullYear() === year);
  const formats = by(inYear, (r) => whatName(r)).map((x) => ({ ...x, id: x.key }));
  const rows = inYear.filter((r) => !format || whatName(r) === format).sort((a, b) => b.at - a.at);
  const sum = add(rows);
  const decks = by(rows, (r) => r.deck);
  const tops = TOPS.map(([k, is]) => [k, rows.filter((r) => r.n >= 8 && is(r)).length]);
  const columns = [[t('Record'), wld], [t('Matches won'), (x) => <b>{share(rate(x))}</b>], [t('Without draws'), (x) => share(noDraws(x))], [t('Draws'), (x) => share(drawn(x))], [t('Events'), (x) => x.n]];
  if (!user) {
    return (
      <Page title={t('My results')} back="/profile" move="star">
        <div className="pt-4 text-center"><OuphePicture className="w-28 mx-auto" /><h2 className="title mt-4">{t('Keep what you play')}</h2><Note className="mt-2 mb-4 max-w-xs mx-auto">{t('With an Ouphe account, your places, results and decklists stay with you. It is optional, and the same one as in Ouphe Collector.')}</Note><div className="flex max-w-xs mx-auto"><Big onClick={() => navigate('/account')}>{t('Log in or create an account')}</Big></div></div>
        {leagues.length > 0 && <><Heading>{t('My leagues')}</Heading>{leagues.map((l) => <Row key={l.code} Icon={Trophy} title={l.name} detail={l.as && t('You play as {0}', l.as)} onClick={() => navigate(`/l/${l.code}`)} />)}</>}
      </Page>
    );
  }
  return (
    <Page title={t('My results')} back="/profile" move="star" action={<Big onClick={() => setAdding(true)}><Plus size={20} /> {t('Add a result')}</Big>}>
      {!all.length ? <Note className="py-6 text-center">{busy ? t('One moment...') : t('Tournaments appear here once they are over. You can also add what you played elsewhere.')}</Note> : (
        <>
          {years.length > 1 && <div className="mb-2"><Choices label={t('Season')} value={year} onChange={(y) => { setYear(y); setFormat(''); }} options={[{ id: '', label: t('All years') }, ...years.map((y) => ({ id: y, label: String(y) }))]} /></div>}
          {(formats.length > 1 || format) && <div className="mb-3"><Choices label={t('Format')} value={format} onChange={setFormat} options={[{ id: '', label: t('All formats') }, ...formats.map((f) => ({ id: f.key, label: f.key }))]} /></div>}
          <div data-results><Tiles list={[[t('Points'), rows.reduce((n, r) => n + r.points, 0)], [t('Events'), rows.length], [t('Matches won'), share(rate(sum))]]} /></div>
          <p className="mt-2 text-xs text-muted-foreground">{t('Points: 3 for taking part, 3 for a win, 1 for a draw.')}</p>
          <Heading>{t('Performance by format')}</Heading>
          <Table label={t('Performance by format')} first={t('Format')} rows={[...(format ? formats.filter((f) => f.key === format) : formats), { key: t('All together'), id: 'all', n: rows.length, ...sum }]} name={(f) => <Short name={f.id === 'all' ? <b>{f.key}</b> : f.key} />} columns={columns} />
          {tops.some(([, n]) => n) && <><Heading>{t('Top 8 finishes')}</Heading><Tiles cols={2} list={tops} /><p className="mt-2 text-xs text-muted-foreground">{t('In tournaments with 8 or more people.')}</p></>}
          {decks.length > 0 && <><Heading>{t('Decks')}</Heading><Table label={t('Decks')} first={t('Deck')} rows={decks} onRow={(d) => { const r = d.rows.find((x) => x.list); if (r) setList({ title: d.key, line: `${r.name} · ${day(r.at)}`, list: r.list }); }} name={(d) => <Short name={d.key} small={d.rows.some((x) => x.list) ? t('Decklist') : ''} />} columns={columns} /></>}
          {leagues.length > 0 && <><Heading>{t('My leagues')}</Heading>{leagues.map((l) => <Row key={l.code} Icon={Trophy} title={l.name} detail={l.as && t('You play as {0}', l.as)} onClick={() => navigate(`/l/${l.code}`)} />)}</>}
          <Heading>{t('Events')}</Heading>
          {rows.map((r) => (
            <button key={r.id} data-result onClick={() => setOpen(r.row)} className="w-full min-h-[60px] py-2.5 flex items-center gap-3 text-left border-b border-border/60 last:border-b-0">
              <span className="w-11 text-center flex-shrink-0"><b className="block text-lg leading-tight tabular-nums">{r.place}</b><span className="text-[11px] text-muted-foreground">/ {r.n}</span></span>
              <span className="flex-1 min-w-0"><span className="block text-[15px] font-medium truncate">{r.name}</span><span className="block text-xs text-muted-foreground truncate">{[day(r.at), whatName(r), r.deck, r.league].filter(Boolean).join(' · ')}</span></span>
              <span className="text-right text-sm tabular-nums"><b className="block">{wld(r)}</b><span className="text-xs text-muted-foreground">{pointsText(r.points)}</span></span><ChevronRight size={16} className="text-muted-foreground flex-shrink-0" />
            </button>
          ))}
        </>
      )}
      {adding && <AddSheet onClose={() => setAdding(false)} />}
      {open && <Detail row={open} onClose={() => setOpen(null)} />}
      {list && <ListSheet {...list} onClose={() => setList(null)} />}
    </Page>
  );
}
