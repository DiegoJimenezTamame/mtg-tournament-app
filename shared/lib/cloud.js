// Accounts (Supabase Auth): email with a password, or Google.
import { createClient } from '@supabase/supabase-js';
import { cloudConfig } from '@/lib/cloudConfig';
import { googleToken, onPhone, secureStorage } from '@/lib/device';
import { t } from '@/lib/i18n';

export const cloudReady = Boolean(cloudConfig.url && cloudConfig.key);

const SESSION = 'ouphe-session';
const KEEP = 'ouphe_keep_login';   // 'no': the login is forgotten when the app closes

/** Whether the login survives closing the app. Set before logging in. */
export const keepsLogin = () => localStorage.getItem(KEEP) !== 'no';
export function keepLogin(on) {
  if (on) localStorage.removeItem(KEEP);
  else localStorage.setItem(KEEP, 'no');
}
const memory = new Map();
const storage = {
  getItem: async (key) => memory.get(key) ?? (keepsLogin() ? secureStorage.getItem(key) : null),
  setItem: async (key, value) => {
    if (keepsLogin()) { memory.delete(key); return secureStorage.setItem(key, value); }
    memory.set(key, value);
    return secureStorage.removeItem(key);
  },
  removeItem: async (key) => { memory.delete(key); return secureStorage.removeItem(key); },
};

export const supabase = cloudReady
  ? createClient(cloudConfig.url, cloudConfig.key, {
      auth: { storage, storageKey: SESSION, persistSession: true, autoRefreshToken: true, detectSessionInUrl: false, flowType: 'implicit' },
      global: { fetch: (url, options = {}) => fetch(url, { ...options, signal: options.signal || AbortSignal.timeout(20000) }) },
    })
  : null;

/** Who is logged in on this phone, also when there is no connection to renew the session. */
export async function rememberedUser() {
  try {
    return JSON.parse(await storage.getItem(SESSION))?.user || null;
  } catch {
    return null;
  }
}
export const accountName = (user) => user?.email || '';
/** Whether an account has a password of its own, or only logs in with Google. */
export const hasPassword = (user) => (user?.app_metadata?.providers || ['email']).includes('email');

export const forgetSession = () => storage.removeItem(SESSION);

// Plain messages that never reveal whether an email address has an account.
const MESSAGES = {
  invalid_credentials: t('Wrong email or password.'),
  email_not_confirmed: t('Confirm your email first with the code we sent you.'),
  over_email_send_rate_limit: t('Too many emails were requested. Try again in an hour.'),
  over_request_rate_limit: t('Too many attempts. Wait a few minutes and try again.'),
  weak_password: t('That password is too weak.'),
  same_password: t('The new password must be different from the old one.'),
  email_address_not_authorized: t('Emails can\'t be sent right now. Try again later or continue with Google.'),
  otp_expired: t('That code is wrong or too old. Check it or ask for a new one.'),
  too_many: t('Too many attempts. Wait an hour and try again.'),
  validation_failed: t('That email address doesn\'t look right.'),
  email_address_invalid: t('That email address doesn\'t look right.'),
  wrong_password: t('Wrong password.'),
  failed: t('Something went wrong. Try again.'),
  session_expired: t('Your session has expired. Log in again.'),
};

export function check({ data, error }) {
  if (!error) return data;
  if (error.name === 'AuthRetryableFetchError' || /fetch|network|timed? ?out|abort/i.test(error.message || '')) {
    throw new Error(t('No connection. Check your internet and try again.'));
  }
  const friendly = new Error(MESSAGES[error.code] || error.message || t('Something went wrong. Try again.'));
  friendly.code = error.code;
  throw friendly;
}

export const logIn = async (email, password) => check(await supabase.auth.signInWithPassword({ email: email.trim(), password }));

/** Whether this phone can offer "Continue with Google". */
export const googleReady = cloudReady && onPhone && Boolean(cloudConfig.googleClientId);
const hex = (bytes) => [...bytes].map((b) => b.toString(16).padStart(2, '0')).join('');

/** Android shows the Google accounts of this phone. Returns false if the user closes that. */
export async function logInWithGoogle() {
  // Google signs the scrambled nonce into its answer, so an answer can't be used twice.
  const nonce = hex(crypto.getRandomValues(new Uint8Array(24)));
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(nonce));
  const { token, problem } = await googleToken(cloudConfig.googleClientId, hex(new Uint8Array(digest)));
  if (problem === 'cancelled') return false;
  if (problem === 'none') throw new Error(t('No Google account was found on this phone. Add one in Android\'s settings, or use your email.'));
  if (!token) throw new Error(t('Google login did not work. Try again, or use your email.'));
  check(await supabase.auth.signInWithIdToken({ provider: 'google', token, nonce }));
  return true;
}

/** What needs more rights than the app has: supabase/functions/account. */
export async function accountAction(action, values = {}, { signedIn = false } = {}) {
  const headers = { apikey: cloudConfig.key, 'Content-Type': 'application/json' };
  if (signedIn) {
    const { data } = await supabase.auth.getSession();
    if (!data.session) return check({ error: { code: 'session_expired' } });
    headers.Authorization = `Bearer ${data.session.access_token}`;
  }
  let answer;
  try {
    const response = await fetch(`${cloudConfig.url}/functions/v1/account`, { method: 'POST', headers, body: JSON.stringify({ action, ...values }), signal: AbortSignal.timeout(25000) });
    answer = await response.json().catch(() => ({ error: 'failed' }));
    if (!response.ok && !answer.error) answer = { error: 'failed' };
  } catch (e) {
    return check({ error: { name: 'AuthRetryableFetchError', message: e.message } });
  }
  return check(answer.error ? { error: { code: MESSAGES[answer.error] ? answer.error : 'failed' } } : { data: answer });
}

export const MIN_PASSWORD = 10;

/** Returns what is wrong with a new password, or '' if it is fine. */
export async function passwordProblem(password, email = '') {
  if (password.length < MIN_PASSWORD) return t('Use at least {0} characters.', MIN_PASSWORD);
  if (password.length > 72) return t('Use at most 72 characters.');
  if (new Set(password).size < 5) return t('Use more different characters.');
  const own = email.split('@')[0].toLowerCase();
  if (own.length > 3 && password.toLowerCase().includes(own)) return t('Don\'t use your email address in the password.');
  // Have I Been Pwned: only the first 5 characters of the hash are sent.
  try {
    const digest = await crypto.subtle.digest('SHA-1', new TextEncoder().encode(password));
    const hash = [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, '0')).join('').toUpperCase();
    const response = await fetch(`https://api.pwnedpasswords.com/range/${hash.slice(0, 5)}`, { headers: { 'Add-Padding': 'true' } });
    const found = (await response.text()).split('\n').find((line) => line.startsWith(hash.slice(5)));
    if (response.ok && found && Number(found.split(':')[1]) > 0) return t('This password has appeared in a data leak. Choose another one.');
  } catch {
    // Offline or unavailable: the other checks still apply.
  }
  return '';
}
