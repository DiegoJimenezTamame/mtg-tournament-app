import React from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import { X } from 'lucide-react';
import { t } from '@/lib/i18n';

/** Turns its content towards a player and still fills the parent, which must have a size. */
export default function Facing({ turn = 0, className = '', children }) {
  return (
    <div className="facing-place absolute inset-0 overflow-hidden">
      <div className={`facing ${className}`} data-side={turn % 180 !== 0} style={{ transform: `translate(-50%, -50%) rotate(${turn}deg)` }}>{children}</div>
    </div>
  );
}

/** A panel over the table, turned towards whoever opened it. */
export function TablePanel({ title, turn = 0, onClose, children }) {
  return (
    <Dialog.Root open onOpenChange={(open) => !open && onClose()}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-black/70" />
        <Dialog.Content onOpenAutoFocus={(e) => e.preventDefault()} aria-describedby={undefined} className="fixed inset-0 z-50 outline-none">
          <Facing turn={turn}>
            <div className="h-full p-3 flex items-center justify-center" onClick={(e) => e.target === e.currentTarget && onClose()}>
              <div className="w-full max-w-lg max-h-full flex flex-col rounded-2xl bg-card border border-border overflow-hidden">
                <div className="flex items-center gap-2 pl-4 pr-1 pt-2 pb-1 flex-shrink-0">
                  <Dialog.Title className="title !text-[1.35rem] flex-1 min-w-0 line-clamp-2 py-1">{title}</Dialog.Title>
                  <Dialog.Close aria-label={t('Close')} className="w-11 h-11 flex items-center justify-center text-muted-foreground"><X size={20} /></Dialog.Close>
                </div>
                <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain px-4 pb-5">{children}</div>
              </div>
            </div>
          </Facing>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
