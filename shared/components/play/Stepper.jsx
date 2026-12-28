import React from 'react';
import { Minus, Plus } from 'lucide-react';
import { t } from '@/lib/i18n';

export default function Stepper({ label, hint, value, onChange, color, className = '' }) {
  return (
    <div className={`flex items-center h-12 rounded-xl bg-secondary ${className}`}>
      {color && <i className="w-3 h-3 rounded-full ml-3 flex-shrink-0 border border-white/40" style={{ background: color }} />}
      <span className="flex-1 min-w-0 pl-3 text-sm leading-tight">
        <span className="block truncate">{label}</span>
        {hint && <span className="block text-[11px] text-muted-foreground truncate">{hint}</span>}
      </span>
      <button type="button" aria-label={t('{0}, one less', label)} onClick={() => onChange(-1)} className="w-10 h-full flex items-center justify-center text-muted-foreground active:text-foreground"><Minus size={16} /></button>
      <span className="min-w-[2ch] text-center font-bold tabular-nums">{value}</span>
      <button type="button" aria-label={t('{0}, one more', label)} onClick={() => onChange(1)} className="w-10 h-full flex items-center justify-center text-muted-foreground active:text-foreground"><Plus size={16} /></button>
    </div>
  );
}

/** A row of choices, one of them active. */
export function Choices({ label, value, options, onChange }) {
  return (
    <div role="radiogroup" aria-label={label} className="flex flex-wrap gap-2">
      {options.map((o) => (
        <button key={o.id} type="button" role="radio" aria-checked={value === o.id} onClick={() => onChange(o.id)} className={`h-10 px-3.5 rounded-xl text-sm font-medium transition-colors ${value === o.id ? 'bg-pick text-foreground' : 'bg-secondary text-muted-foreground'}`}>{o.label}</button>
      ))}
    </div>
  );
}
