import React, { useId } from 'react';
import { PICTURES } from '@/lib/pictures';

const Art = ({ thing, className }) => (thing ? <g className={className} dangerouslySetInnerHTML={{ __html: thing.art }} /> : null);

/** What he has on his face, neck and head. Goes over his eyes. */
export const OupheWear = ({ outfit }) => <><Art thing={outfit.face} /><Art thing={outfit.neck} /><Art thing={outfit.head} /></>;
export const OupheThing = Art;

/** His body without the hair that is under a hat. */
export function UnderHat({ outfit, children }) {
  const id = useId();
  if (!outfit.cut) return children;
  return <><clipPath id={id}><rect x="-50" y={outfit.cut} width="500" height="400" /></clipPath><g clipPath={`url(#${id})`}>{children}</g></>;
}

/** His body with the cards in his hands, or with what he holds instead of them. path: of his palette. */
export function OupheBody({ outfit, path }) {
  const image = (file) => <image href={`${path}/${file}.png`} width="400" height="355" />;
  if (!outfit.hands) return <UnderHat outfit={outfit}>{image('body')}</UnderHat>;
  return <><UnderHat outfit={outfit}>{image('body-free')}</UnderHat><Art thing={outfit.hands} />{image('hand1')}{image('hand2')}</>;
}
/** What he holds during a move: the cards or the other thing. */
export const OupheHeld = ({ outfit }) => (outfit.hands ? <Art thing={outfit.hands} /> : <image href={`${PICTURES}/fan.png`} width="400" height="355" />);
