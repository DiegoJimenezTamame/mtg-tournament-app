import React, { useEffect, useState } from 'react';
import { Check } from 'lucide-react';
import ArtPicker from '@/components/mtg/ArtPicker';
import { Input } from '@/components/ui/input';
import { Switch } from '@/components/ui/switch';
import { COLORS } from '@/lib/game';
import { entities } from '@/lib/localStore';
import { t } from '@/lib/i18n';

const Label = ({ children }) => <span className="text-xs text-muted-foreground font-medium mb-1.5 block">{children}</span>;

/** Text box with things to tap underneath while it has the focus. */
function Suggest({ label, value, onChange, onPick, options, placeholder }) {
  const [open, setOpen] = useState(false);
  const text = value.trim().toLowerCase();
  const shown = options.filter((o) => onPick || (o.toLowerCase().includes(text) && o !== value)).slice(0, 6);
  return (
    <div>
      <Label>{label}</Label>
      <Input aria-label={label} value={value} maxLength={40} placeholder={placeholder} autoComplete="off" onChange={(e) => onChange(e.target.value)} onFocus={() => setOpen(true)} onBlur={() => setOpen(false)} />
      {open && shown.length > 0 && (
        <div className="flex flex-wrap gap-1.5 mt-2">
          {shown.map((o) => <button key={o} type="button" onPointerDown={(e) => e.preventDefault()} onClick={() => (onPick || onChange)(o)} className="h-9 px-3 rounded-lg bg-secondary text-sm truncate max-w-full">{o}</button>)}
        </div>
      )}
    </div>
  );
}

/** Name, deck, colour and background of someone at the table. */
export default function PlayerForm({ player, commander, known = [], onChange }) {
  const [decks, setDecks] = useState([]);
  useEffect(() => { entities.Deck.list().then(setDecks).catch(() => {}); }, []);

  const set = (changes) => onChange({ ...player, ...changes });
  const pickDeck = (name) => {
    const deck = decks.find((d) => d.name === name);
    set({ deck: name, ...(deck?.cover ? { art: deck.cover, artist: '', artName: deck.name } : {}) });
  };
  return (
    <div className="space-y-4">
      <Suggest label={t('Name')} value={player.name} onChange={(name) => set({ name })} options={known} placeholder={t('Player name')} />
      <Suggest label={t('Deck')} value={player.deck || ''} onChange={(deck) => set({ deck })} onPick={pickDeck} options={decks.map((d) => d.name).filter((n) => n.toLowerCase().includes((player.deck || '').trim().toLowerCase()) && !(player.deck === n && player.art))} placeholder={t('One of yours, or any name')} />
      <div>
        <Label>{t('Color')}</Label>
        <div role="radiogroup" aria-label={t('Color')} className="flex flex-wrap gap-2">
          {COLORS.map((c, i) => (
            <button key={c} type="button" role="radio" aria-checked={player.color === c} aria-label={t('Color {0}', i + 1)} onClick={() => set({ color: c })} style={{ background: c }} className="w-10 h-10 rounded-xl flex items-center justify-center text-white">
              {player.color === c && <Check size={20} />}
            </button>
          ))}
        </div>
      </div>
      <div>
        <Label>{t('Background from a card')}</Label>
        <ArtPicker value={player} onChange={set} />
      </div>
      {commander && (
        <label className="flex items-center gap-4 min-h-[44px]">
          <span className="flex-1 text-sm">{t('Two commanders')}<span className="block text-xs text-muted-foreground">{t('Partner, Background, Doctor. Damage and tax are counted apart')}</span></span>
          <Switch checked={!!player.partner} onCheckedChange={(partner) => set({ partner })} />
        </label>
      )}
    </div>
  );
}
