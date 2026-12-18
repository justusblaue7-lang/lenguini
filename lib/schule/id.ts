/** Zufällige ID im Browser (12 Zeichen, URL-sicher) – für neue Aufgaben im Editor */
export function neueIdBrowser() {
  const b = new Uint8Array(9);
  crypto.getRandomValues(b);
  return btoa(String.fromCharCode(...b)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}
