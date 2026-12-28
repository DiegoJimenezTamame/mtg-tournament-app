import React from 'react';
import { orbsOf } from '@/lib/orbs';
import Real from '../../shared/components/mtg/ManaSymbol.jsx';

/** Takes the place of the Collector's: our own drawings for plain colors, so that the palettes also show without a connection. */
export default function ManaSymbol({ manaCost, size = 16 }) {
  if (!/^(\{[WUBRG]\})+$/.test(manaCost || '')) return <Real manaCost={manaCost} size={size} />;
  const colors = manaCost.replace(/[^WUBRG]/g, '');
  return <span className="inline-flex items-center gap-0.5">{orbsOf({ colors }).map((art, i) => <span key={i} style={{ width: size, height: size }} dangerouslySetInnerHTML={{ __html: art }} />)}</span>;
}
