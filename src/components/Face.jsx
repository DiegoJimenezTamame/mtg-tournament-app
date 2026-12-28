import React from 'react';
import { t } from '@/lib/i18n';
import { useFace } from '~/lib/faces';

const TINTS = ['#0E6A63', '#6B5786', '#8A4A27', '#27608A', '#3F7A3A', '#8A2F4F'];
const tint = (name) => TINTS[[...(name || '?')].reduce((n, c) => (n * 31 + c.codePointAt(0)) % 997, 7) % TINTS.length];
/** The picture of a player, or his first letter. */
export default function Face({ face, name = '', className = 'w-8 h-8 text-sm' }) {
  const src = useFace(face);
  return (
    <span aria-hidden="true" data-face={src ? 'picture' : 'letter'} className={`inline-grid place-items-center flex-shrink-0 rounded-full overflow-hidden font-bold leading-none text-white align-middle ${className}`} style={src ? undefined : { background: tint(name) }}>
      {src ? <img src={src} alt="" loading="lazy" decoding="async" className="w-full h-full object-cover object-[50%_30%]" /> : [...name.trim()][0]?.toUpperCase() || '?'}
    </span>
  );
}
/** Who organizes it, with the logo. */
export function Host({ host, className = '', size = 'w-9 h-9 text-base' }) {
  if (!host?.name && !host?.face) return null;
  return <p data-host className={`flex items-center gap-2.5 ${className}`}><Face face={host.face} name={host.name} className={size} /><span className="min-w-0"><span className="block text-xs opacity-80">{t('Organized by')}</span><span className="block text-[15px] font-medium truncate">{host.name || '–'}</span></span></p>;
}
/** Faces with names, for a list of who is there. */
export const Crowd = ({ people }) => <span className="mt-3 flex flex-wrap justify-center gap-x-3 gap-y-2">{people.map(({ id, name, face }) => <span key={id} className="inline-flex items-center gap-1.5 text-sm max-w-[45vw]"><Face face={face} name={name} className="w-6 h-6 text-[11px]" /><span className="truncate">{name}</span></span>)}</span>;
