// Stands in for the Collector's profile: this app has no accounts.
import { getSettings } from '@/lib/settings';

const profile = { username: getSettings().playerName || '' };
export const useProfile = () => ({ profile, name: profile.username });
