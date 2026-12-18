/**
 * Vorlesen mit der Sprachausgabe des Browsers. Im Schulserver nur mit Stimmen, die auf dem Gerät
 * selbst laufen (localService): Chrome schickt den Text bei seinen „Google“-Stimmen sonst an
 * Google. Gibt es keine Gerätestimme für die Sprache, bleibt es dort still.
 */
import { SCHULE } from "../schule/typen";
import { TARGET_LANGS, type TargetLang } from "./vocab";

export function speak(text: string, lang: TargetLang, rate = 0.92) {
  try {
    const synth = window.speechSynthesis;
    if (!synth) return;
    synth.cancel();
    const u = new SpeechSynthesisUtterance(text);
    u.lang = TARGET_LANGS.find((l) => l.id === lang)?.speech ?? "en-GB";
    u.rate = rate;
    if (SCHULE) {
      const kurz = u.lang.slice(0, 2).toLowerCase();
      const stimmen = synth.getVoices().filter((v) => v.localService && v.lang.toLowerCase().replace("_", "-").startsWith(kurz));
      const genau = stimmen.find((v) => v.lang.toLowerCase().replace("_", "-") === u.lang.toLowerCase()) ?? stimmen[0];
      if (!genau) return;
      u.voice = genau;
    }
    synth.speak(u);
  } catch {
    // keine Sprachausgabe verfügbar
  }
}
