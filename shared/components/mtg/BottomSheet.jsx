import React from 'react';
import { ChevronLeft } from 'lucide-react';
import { Sheet, SheetContent, SheetDescription, SheetTitle } from '@/components/ui/sheet';
import { t } from '@/lib/i18n';

/** Panel from the bottom of the screen. `footer` stays visible while the rest scrolls. */
export default function BottomSheet({ open = true, onClose, title, onBack, children, footer, tall = false }) {
  return (
    <Sheet open={open} onOpenChange={(next) => !next && onClose()}>
      <SheetContent
        side="bottom"
        onOpenAutoFocus={(e) => e.preventDefault()}
        className={`bg-card border-border rounded-t-2xl p-0 flex flex-col gap-0 max-h-[90dvh] sm:max-w-2xl sm:mx-auto data-[state=open]:duration-200 data-[state=closed]:duration-150 ${tall ? 'h-[90dvh]' : ''}`}
      >
        <div className="flex items-center gap-2 px-4 pt-4 pb-3 pr-12 flex-shrink-0">
          {onBack && <button onClick={onBack} aria-label={t('Back')} className="-ml-2 p-1 text-muted-foreground"><ChevronLeft size={20} /></button>}
          <SheetTitle className="title !text-[1.35rem] truncate">{title}</SheetTitle>
          <SheetDescription className="sr-only">{title}</SheetDescription>
        </div>
        <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain px-4 pb-6">{children}</div>
        {footer && <div className="flex-shrink-0 border-t border-border px-4 py-3">{footer}</div>}
      </SheetContent>
    </Sheet>
  );
}

export const Primary = ({ className = '', ...props }) => (
  <button {...props} className={`h-11 px-4 rounded-xl bg-action text-action-on text-sm font-semibold hover:bg-action/90 disabled:opacity-40 transition-colors ${className}`} />
);
export const Plain = ({ className = '', active = false, ...props }) => (
  <button {...props} className={`h-10 px-3 rounded-xl text-sm font-medium transition-colors disabled:opacity-40 ${active ? 'bg-pick text-foreground' : 'bg-secondary hover:bg-accent'} ${className}`} />
);
export const Heading = ({ children }) => <h3 className="group-name mt-6 mb-2">{children}</h3>;
