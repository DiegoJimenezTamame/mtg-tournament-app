import React, { useMemo } from 'react';
import qrcode from 'qrcode-generator';

export default function Qr({ text, className = '' }) {
  const { path, size } = useMemo(() => {
    const code = qrcode(0, 'M');
    code.addData(text);
    code.make();
    const n = code.getModuleCount();
    let d = '';
    for (let y = 0; y < n; y += 1) for (let x = 0; x < n; x += 1) if (code.isDark(y, x)) d += `M${x} ${y}h1v1h-1z`;
    return { path: d, size: n };
  }, [text]);
  return <svg viewBox={`-3 -3 ${size + 6} ${size + 6}`} shapeRendering="crispEdges" data-qr={text} role="img" aria-label="QR" className={`rounded-xl bg-white ${className}`}><path d={path} fill="#000" /></svg>;
}
