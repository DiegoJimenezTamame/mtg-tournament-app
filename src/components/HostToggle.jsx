import React from 'react';
import { useNavigate } from 'react-router-dom';
import { Heading } from '@/components/mtg/BottomSheet';
import { t } from '@/lib/i18n';
import { getSettings, saveSettings } from '@/lib/settings';
import Face from '~/components/Face';
import { Note, Toggle } from '~/components/Page';
import { faceOf } from '~/lib/faces';

/** Who I am as an organizer: name and picture of the profile. null when I'd rather not be shown, or have neither. */
export function hostNow() {
  const { playerName, playerArt, showHost = true } = getSettings();
  const face = faceOf(playerArt);
  return showHost && (playerName || face) ? { name: playerName || '', face } : null;
}
export default function HostToggle({ value, set }) {
  const navigate = useNavigate();
  const { playerName, playerArt } = getSettings();
  const face = faceOf(playerArt);
  const change = (on) => { saveSettings({ showHost: on }); set(on ? { name: playerName || '', face } : null); };
  return (
    <>
      <Heading>{t('Organizer')}</Heading>
      {playerName || face ? (
        <>
          <Toggle label={t('Show who organizes it')} checked={Boolean(value)} onChange={change} />
          {value && <p className="mt-1 flex items-center gap-3"><Face face={value.face} name={value.name} className="w-11 h-11 text-lg" /><span className="text-[15px] font-medium">{value.name || '–'}</span></p>}
          <button type="button" onClick={() => navigate('/profile')} className="mt-1 min-h-[44px] text-sm text-action text-left">{t('Name and logo come from your profile. Change them there.')}</button>
        </>
      ) : <><Note>{t('With a name and a picture in your profile, players see who organizes it, for example the logo of your shop.')}</Note><button type="button" onClick={() => navigate('/profile')} className="min-h-[44px] text-sm text-action">{t('To your profile')}</button></>}
    </>
  );
}
