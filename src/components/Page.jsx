import React from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { ArrowLeft, ChevronRight, WifiOff } from 'lucide-react';
import Ouphe from '@/components/mtg/Ouphe';
import BottomSheet, { Primary } from '@/components/mtg/BottomSheet';
import { Switch } from '@/components/ui/switch';
import { t } from '@/lib/i18n';

/** Every screen: the slanted header with the Ouphe on it, what scrolls, one big action and maybe tabs. */
export default function Page({ title, line, left, back = '/', move = 'wave', temper = false, offline = false, action, tabs, tab, onTab, bare = false, lifted = false, children }) {
  const navigate = useNavigate();
  const { key } = useLocation();
  return (
    <div className={`page flex flex-col overflow-hidden ${lifted ? (tabs ? 'lifted-tabs' : 'lifted') : ''}`}>
      <header className="banner banner-tall flex-shrink-0 flex items-center gap-1 pl-1 pr-28 pt-2">
        {left || <button onClick={() => (key === 'default' ? navigate(back, { replace: true }) : navigate(-1))} aria-label={t('Back')} className="w-12 h-12 flex items-center justify-center flex-shrink-0"><ArrowLeft size={24} strokeWidth={2.4} /></button>}
        <div className="min-w-0 relative z-10">
          <h1 className={`title line-clamp-2 ${title.length > 16 ? '!text-[1.25rem]' : ''}`}>{title}</h1>
          {line && <p className="text-[13px] mt-0.5 opacity-90 line-clamp-2">{line}</p>}
        </div>
        <Ouphe section={move} temper={temper} className="banner-ouphe banner-stand !pointer-events-auto right-3 w-[96px]" />
      </header>
      {offline && <p role="status" className="flex-shrink-0 px-4 py-2 text-[13px] text-action flex items-center gap-2"><WifiOff size={15} className="flex-shrink-0" /> {offline}</p>}
      <main key={tab} className="flex-1 min-h-0 overflow-y-auto overscroll-contain"><div className={bare ? '' : 'px-4 sm:px-6 pt-3 pb-8 max-w-2xl mx-auto'}>{children}</div></main>
      {action && <div className={`flex-shrink-0 border-t border-border bg-background px-4 py-3 ${tabs ? '' : 'action-bottom'}`}><div className="max-w-2xl mx-auto flex gap-2">{action}</div></div>}
      {tabs && (
        <nav className="flex-shrink-0 border-t border-border bg-card safe-bottom"><div className="max-w-2xl mx-auto flex">
          {tabs.map(({ id, label, Icon, badge }) => (
            <button key={id} onClick={() => onTab(id)} aria-current={tab === id ? 'page' : undefined} className={`relative flex-1 min-w-0 h-[58px] flex flex-col items-center justify-center gap-1 ${tab === id ? 'text-action' : 'text-muted-foreground'}`}>
              <Icon size={21} />
              <span className="text-[11px] font-medium max-w-full truncate px-1">{label}</span>
              {badge > 0 && <b className="absolute top-1.5 left-1/2 ml-2 min-w-[17px] h-[17px] px-1 rounded-full bg-bad text-background text-[11px] leading-[17px] text-center">{badge}</b>}
            </button>
          ))}
        </div></nav>
      )}
    </div>
  );
}

export const Big = ({ className = '', ...props }) => <Primary {...props} className={`flex-1 min-w-0 !h-[52px] !text-base inline-flex items-center justify-center gap-2 ${className}`} />;
export const Second = ({ className = '', ...props }) => <button {...props} className={`h-[52px] px-4 rounded-xl bg-secondary text-base font-medium inline-flex items-center justify-center gap-2 disabled:opacity-40 ${className}`} />;

/** A line of a list, with a thin line below. */
export function Row({ Icon, title, detail, onClick, right, bad = false }) {
  return (
    <button onClick={onClick} className="w-full min-h-[60px] py-2.5 flex items-center gap-4 text-left border-b border-border/60 last:border-b-0">
      {Icon && <Icon size={20} className={`flex-shrink-0 ${bad ? 'text-bad' : 'text-action'}`} />}
      <span className="flex-1 min-w-0"><span className={`block text-[15px] font-medium ${bad ? 'text-bad' : ''}`}>{title}</span>{detail && <span className="block text-xs text-muted-foreground">{detail}</span>}</span>
      {right || (!bad && <ChevronRight size={17} className="text-muted-foreground flex-shrink-0" />)}
    </button>
  );
}

export const field = 'w-full h-12 px-3.5 rounded-xl bg-field text-field-on placeholder:text-field-muted text-base focus:outline-none focus:ring-2 focus:ring-action';
export function Field({ label, hint, ...props }) {
  return (
    <label className="block">
      <span className="text-sm font-medium mb-1.5 block">{label}</span>
      <input autoComplete="off" {...props} className={field} />
      {hint && <span className="block mt-1 text-xs text-muted-foreground">{hint}</span>}
    </label>
  );
}
export const Toggle = ({ label, hint, checked, onChange }) => (
  <label className="flex items-center gap-4 min-h-[48px]">
    <span className="flex-1 text-[15px] font-medium">{label}{hint && <span className="block text-xs font-normal text-muted-foreground">{hint}</span>}</span>
    <Switch checked={checked} onCheckedChange={onChange} />
  </label>
);
export const Note = ({ children, className = '' }) => <p className={`text-sm text-muted-foreground ${className}`}>{children}</p>;

/** Asks before something that can't be taken back. */
export const Sure = ({ title, text, yes, onYes, onClose }) => (
  <BottomSheet title={title} onClose={onClose}>
    <Note className="mb-4">{text}</Note>
    <Primary className="w-full !h-[52px] !text-base" onClick={() => { onClose(); onYes(); }}>{yes}</Primary>
  </BottomSheet>
);
