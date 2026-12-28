// Stands in for the Collector's profile. The picture is put on the life counter by dressLife (src/lib/life.js).
import { getSettings } from '@/lib/settings';

export const useProfile = () => { const name = getSettings().playerName || ''; return { profile: { username: name }, name }; };
