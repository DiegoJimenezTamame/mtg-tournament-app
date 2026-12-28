// What browsers of older TVs and phones lack. First thing the page loads.
import 'abortcontroller-polyfill/dist/polyfill-patch-fetch';

if (!AbortSignal.timeout) {
  AbortSignal.timeout = (ms) => { const c = new AbortController(); setTimeout(() => c.abort(), ms); return c.signal; };
}
if (window.crypto && !crypto.randomUUID) {
  crypto.randomUUID = () => {
    const b = crypto.getRandomValues(new Uint8Array(16)); b[6] = (b[6] & 15) | 64; b[8] = (b[8] & 63) | 128;
    return Array.from(b, (x, i) => ([4, 6, 8, 10].includes(i) ? '-' : '') + (x + 256).toString(16).slice(1)).join('');
  };
}
if (!window.ResizeObserver) {   // asks again when the window changes, which is when it matters here
  window.ResizeObserver = class { constructor(f) { this.f = () => f([]); } observe() { window.addEventListener('resize', this.f); setTimeout(this.f, 300); } unobserve() {} disconnect() { window.removeEventListener('resize', this.f); } };
}
// gap in rows: only measuring tells
const row = document.createElement('div');
row.style.cssText = 'display:flex;flex-direction:column;row-gap:1px;position:absolute;visibility:hidden';
row.appendChild(document.createElement('i')); row.appendChild(document.createElement('i'));
document.body.appendChild(row);
if (row.scrollHeight !== 1) document.documentElement.classList.add('no-gap');
row.remove();
