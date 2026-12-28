import React from 'react';
import { OupheBody, OupheWear } from '@/components/mtg/OupheWear';
import { useOupheSkin } from '@/lib/oupheSkins';
import { useOutfit } from '@/lib/wardrobe';

/** The Ouphe as a picture that doesn't move, in the colors and with the things the user chose. skin, outfit: others than his own. */
export default function OuphePicture({ skin, outfit, className = '', ...props }) {
  const own = useOupheSkin();
  const worn = useOutfit();
  const { path } = skin || own;
  const on = outfit || worn;
  const image = (file) => <image href={`${path}/${file}.png`} width="400" height="355" />;
  const plain = !on.cut && !on.hands;
  return (
    <svg viewBox={`0 ${-on.up} 400 ${355 + on.up}`} preserveAspectRatio="xMidYMax meet" aria-hidden="true" className={`overflow-visible ${className}`} {...props}>
      {plain ? image('full') : <>{image('sparks')}{image('ear1')}{image('ear2')}<OupheBody outfit={on} path={path} /><Eyes /></>}
      <OupheWear outfit={on} />
    </svg>
  );
}
const Eyes = () => [157.4, 237.7].map((x) => <g key={x}><circle cx={x} cy="149.4" r="24" fill="#101735" /><circle cx={x} cy="149.4" r="15.4" fill="#91F8F3" /></g>);
