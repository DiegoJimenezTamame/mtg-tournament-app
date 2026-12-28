// Phone features from DevicePlugin.java. In a browser they quietly do less.
import { Capacitor, registerPlugin } from '@capacitor/core';

const Device = registerPlugin('Device');
export const onPhone = Capacitor.getPlatform() === 'android';

export async function canUnlock() {
  return onPhone && (await Device.canUnlock()).available;
}
export const unlock = () => Device.unlock();
export const setPrivate = (on) => (onPhone ? Device.setPrivate({ on }) : Promise.resolve());
/** Colour behind the page: seen around the live camera and while the app opens. */
export const setBackground = (color) => (onPhone ? Device.setBackground({ color }).catch(() => {}) : Promise.resolve());
/** The app's icon and Android's start screen in the colors of the Ouphe. The icon changes once the user leaves the app. */
export const setOupheIcon = (skin) => (onPhone ? Device.setOuphe({ skin }).catch(() => {}) : Promise.resolve());
/** Android's on-device translator, from English. Downloads the language the first time. */
export const translateTexts = async (language, texts) => (texts.length ? (await Device.translate({ language, texts })).texts : []);
export const removeTranslator = (language) => (onPhone ? Device.removeTranslator({ language }) : Promise.resolve());

let awake;
/** While a game is on the table: the screen stays on and the system bars are hidden. */
export async function setTable(on) {
  if (onPhone) return Device.setTable({ on }).catch(() => {});
  if (on) awake = await navigator.wakeLock?.request('screen').catch(() => null);
  else awake?.release();
  return undefined;
}
export const feedback = (options) => (onPhone ? Device.feedback(options).catch(() => {}) : Promise.resolve());

const PIECE = 768 * 1024;   // a multiple of 3, so that the encoded pieces can be decoded one by one
const encode = (bytes) => new Promise((resolve, reject) => {
  const reader = new FileReader();
  reader.onload = () => resolve(reader.result.slice(reader.result.indexOf(',') + 1));
  reader.onerror = () => reject(reader.error);
  reader.readAsDataURL(new Blob([bytes]));
});

/** Saves a file where the user chooses: text or bytes. Resolves false if they cancel. */
export async function saveFile(name, type, text) {
  if (onPhone && text instanceof Uint8Array) {   // too big for one message to Android
    for (let i = 0; i < text.length; i += PIECE) await Device.stash({ data: await encode(text.subarray(i, i + PIECE)), first: i === 0 });
    return (await Device.saveFile({ name, type, stashed: true })).saved;
  }
  if (onPhone) return (await Device.saveFile({ name, type, text })).saved;
  const link = document.createElement('a');
  link.href = URL.createObjectURL(new Blob([text], { type }));
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 10000);
  return true;
}

/** Opens Android's share menu with { title, text } or a file { title, name, type, bytes }, with text beside it if there is any. */
export async function share({ title, text, name, type, bytes }) {
  if (onPhone) {
    if (bytes) for (let i = 0; i < bytes.length; i += PIECE) await Device.stash({ data: await encode(bytes.subarray(i, i + PIECE)), first: i === 0 });
    return Device.share({ title, text, name, type, stashed: Boolean(bytes) });
  }
  if (bytes) return saveFile(name, type, bytes);
  return navigator.share ? navigator.share({ title, text }) : navigator.clipboard.writeText(text);
}
/** Reads one QR code with Google's own scanner. '' if the user goes back. */
export const readCode = async () => (await Device.readCode()).text;

/** Price alerts, checked by Android while the app is closed: PriceWatch.java. */
export const allowNotifications = async () => onPhone && (await Device.allowNotifications()).allowed;
export const notificationsAllowed = async () => onPhone && (await Device.notificationsAllowed()).allowed;
export const watchPrices = (config) => (onPhone ? Device.watchPrices(config) : Promise.resolve());
export const stopPrices = () => (onPhone ? Device.stopPrices() : Promise.resolve());
export const priceAlerts = async () => (onPhone ? (await Device.priceAlerts()).alerts : []);
/** The page a tapped notification leads to. */
export function onOpen(listener) {
  if (!onPhone) return () => {};
  const handle = Device.addListener('open', ({ page }) => listener(page));
  return () => { handle.then((h) => h.remove()); };
}

/** Lists that other apps share with this one: { title, text, files: [{ name, text }] }. */
export function onShared(listener) {
  if (!onPhone) return () => {};
  const handle = Device.addListener('shared', listener);
  return () => { handle.then((h) => h.remove()); };
}

/** What was copied last, '' if nothing or not allowed. */
export async function readClipboard() {
  try {
    return onPhone ? (await Device.readClipboard()).text : await navigator.clipboard.readText();
  } catch {
    return '';
  }
}

/** Lets the user pick a Google account: { token } or { problem: 'cancelled' | 'none' | a message }. */
export const googleToken = (clientId, nonce) => Device.googleSignIn({ clientId, nonce });

// Login tokens are encrypted with a key that never leaves the phone's secure hardware.
export const secureStorage = onPhone
  ? {
      getItem: async (key) => (await Device.secretGet({ key })).value ?? null,
      setItem: (key, value) => Device.secretSet({ key, value }),
      removeItem: (key) => Device.secretRemove({ key }),
    }
  : window.localStorage;
