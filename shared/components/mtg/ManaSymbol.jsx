import React from 'react';
import { getManaSymbols, getManaSymbolUrl } from '@/lib/scryfall';

export default function ManaSymbol({ manaCost, size = 16 }) {
  const symbols = getManaSymbols(manaCost);
  if (!symbols.length) return null;

  return (
    <span className="inline-flex items-center gap-0.5 flex-wrap">
      {symbols.map((s, i) => (
        <img
          key={i}
          src={getManaSymbolUrl(s)}
          alt={`{${s}}`}
          width={size}
          height={size}
          className="inline-block"
        />
      ))}
    </span>
  );
}