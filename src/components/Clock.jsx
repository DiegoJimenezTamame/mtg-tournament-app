import React from 'react';
import { t } from '@/lib/i18n';
import { useClockOf, useTimeUp } from '~/lib/live';
import { clockText } from '~/lib/words';

export default function Clock({ round, className = 'text-[3.4rem]', quiet = false, children }) {
  const left = useClockOf(round);
  useTimeUp(quiet ? null : left);
  if (!round?.minutes) return null;
  const up = left != null && left <= 0;
  return (
    <div className="text-center pt-2">
      <p role="timer" className={`clock font-display font-bold ${className} ${up ? 'text-bad' : left == null || round.left != null ? 'text-muted-foreground' : ''}`}>{clockText(left ?? round.minutes * 60)}</p>
      <p className={`text-muted-foreground mt-1.5 ${quiet ? 'text-[clamp(1rem,1.5vw,1.8rem)]' : 'text-sm'}`}>{up ? t('Time! Finish the turn, then five more.') : left == null ? t('The clock hasn\'t started yet') : round.left != null ? t('Paused') : t('left in this round')}</p>
      {children}
    </div>
  );
}
