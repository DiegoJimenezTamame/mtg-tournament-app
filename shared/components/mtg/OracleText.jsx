import React from 'react';
import { getManaSymbolUrl } from '@/lib/scryfall';

export default function OracleText({ text, className = '' }) {
  if (!text) return null;

  const parts = text.split(/(\{[^}]+\})/g);

  return (
    <p className={`leading-relaxed ${className}`}>
      {parts.map((part, i) => {
        const match = part.match(/^\{(.+)\}$/);
        if (match) {
          return (
            <img
              key={i}
              src={getManaSymbolUrl(match[1])}
              alt={part}
              className="inline-block w-4 h-4 mx-0.5 align-text-bottom"
            />
          );
        }
        return <span key={i}>{part}</span>;
      })}
    </p>
  );
}