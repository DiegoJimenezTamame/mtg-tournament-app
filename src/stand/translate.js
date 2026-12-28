// Stands in for the Collector's translate.js, which also makes whole new languages.
import { PRINTED } from '@/lib/i18n';

export const nameOfLanguage = (code) => PRINTED[code] || code;
