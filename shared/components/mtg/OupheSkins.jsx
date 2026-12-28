import React, { useState } from 'react';
import { Choices } from '@/components/play/Stepper';
import { Plain } from '@/components/mtg/BottomSheet';
import ManaSymbol from '@/components/mtg/ManaSymbol';
import OuphePicture from '@/components/mtg/OuphePicture';
import { t } from '@/lib/i18n';
import { ouphe } from '@/lib/mascot';
import { OUPHE_SKINS, useOupheSkin, wearSkin } from '@/lib/oupheSkins';
import { outfitOf, PLACES, undress, useOutfit, WARDROBE, wear } from '@/lib/wardrobe';

const all = Object.values(OUPHE_SKINS);
const count = (n) => all.filter((s) => s.colors.length === n);
const GROUPS = [[t('Just for fun'), count(0)], [t('One color'), count(1)], [t('Two colors'), count(2)], [t('Three colors'), count(3)], [t('Four and five colors'), [...count(4), ...count(5)]]];
const THINGS = PLACES.map(([place, title]) => [place, title, Object.values(WARDROBE).filter((thing) => thing.place === place).map((thing) => ({ ...thing, alone: outfitOf({ [place]: thing.key }) }))]);

const hop = () => setTimeout(() => ouphe('hop'), 60);
const Tile = ({ on, name, children, ...props }) => (
  <button {...props} className={`ouphe-tile min-w-0 rounded-xl px-1.5 pt-2 pb-2.5 text-center ${on ? 'bg-secondary ring-2 ring-action' : ''}`}>
    {children}
    <span className="block mt-1.5 text-[13px] font-medium leading-tight">{name}</span>
  </button>
);

/** Where the user picks the colors of the Ouphe and what he wears. */
export default function OupheSkins() {
  const [part, setPart] = useState('things');
  const chosen = useOupheSkin();
  const outfit = useOutfit();
  return (
    <div>
      <div className="mb-4"><Choices label={t('Customize your Ouphe')} value={part} onChange={setPart} options={[{ id: 'things', label: t('Accessories') }, { id: 'colors', label: t('Colors') }]} /></div>
      {part === 'things' ? (
        <>
          <p className="text-sm text-muted-foreground">{t('One for each place, all at once if you like. Tap again to take it off.')}</p>
          {THINGS.map(([place, title, things]) => (
            <section key={place}>
              <h3 className="group-name mt-6 mb-2">{title}</h3>
              <div className="grid grid-cols-3 gap-2 items-end">
                {things.map(({ key, name, alone }) => (
                  <Tile key={key} name={name} on={outfit[place]?.key === key} aria-pressed={outfit[place]?.key === key} onClick={() => { wear(key); hop(); }}>
                    <OuphePicture outfit={alone} className="w-full" />
                  </Tile>
                ))}
              </div>
            </section>
          ))}
          <Plain className="w-full mt-6" disabled={!PLACES.some(([place]) => outfit[place])} onClick={() => { undress(); hop(); }}>{t('Take everything off')}</Plain>
        </>
      ) : (
        <div role="radiogroup" aria-label={t('Colors')}>
          <p className="text-sm text-muted-foreground">{t('He wears these colors everywhere, also on the app\'s icon. That one changes when you leave the app.')}</p>
          {GROUPS.map(([title, skins]) => (
            <section key={title}>
              <h3 className="group-name mt-6 mb-2">{title}</h3>
              <div className="grid grid-cols-3 gap-2">
                {skins.map((skin) => (
                  <Tile key={skin.key} role="radio" aria-checked={chosen.key === skin.key} on={chosen.key === skin.key} onClick={() => { wearSkin(skin.key); hop(); }} name={<>{skin.name}{skin.colors.length > 1 && <span className="flex justify-center mt-1"><ManaSymbol manaCost={[...skin.colors].map((c) => `{${c}}`).join('')} size={14} /></span>}</>}>
                    <OuphePicture skin={skin} className="w-full" />
                  </Tile>
                ))}
              </div>
            </section>
          ))}
        </div>
      )}
    </div>
  );
}
