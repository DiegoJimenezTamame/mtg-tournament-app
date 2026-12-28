// This app doesn't recognise cards with the camera; the rules are looked up by name.
export const scannerAvailable = false;
export const CardScanner = { addListener: () => Promise.resolve({ remove() {} }) };
export const lookUp = () => Promise.reject(new Error());
