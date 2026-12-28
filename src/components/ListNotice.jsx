import React from 'react';
import { ScrollText } from 'lucide-react';
import { t } from '@/lib/i18n';

/** Stands wherever the code or its QR code is shown. */
export const ListNotice = ({ big = false, className = '' }) => <p data-list-notice className={`inline-flex items-center gap-2 rounded-lg bg-pick font-bold ${big ? 'px-4 py-2 text-[clamp(1rem,1.5vw,1.8rem)]' : 'px-3 py-1.5 text-sm'} ${className}`}><ScrollText className="flex-shrink-0" size={big ? 26 : 17} /> {t('Decklist required')}</p>;
