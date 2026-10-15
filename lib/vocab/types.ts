/**
 * Gemeinsames Format der neuen Vokabelreihen (Englisch, Spanisch, Französisch teilen sich
 * pro Niveau dieselbe deutsche Wortliste, genau wie die ersten 30 Karten in
 * lib/tennis-game-data.ts): [deutsches Wort, englisch, spanisch, französisch, Varianten].
 *
 * Varianten (`alts`) sind echte Synonyme oder regionale Formen, die ebenfalls als richtig
 * gelten. Ein führendes "to " bei englischen Verben, Akzente und Satzzeichen ignoriert die
 * Prüfung ohnehin (siehe normalizeTypingAnswer), die müssen hier nicht stehen.
 */
export type ForeignRow = [
  de: string,
  en: string,
  es: string,
  fr: string,
  alts?: { en?: string[]; es?: string[]; fr?: string[] },
];

/** Deutsch-Reihe: [Frage, Antwort, Varianten]. */
export type GermanRow = [question: string, answer: string, alternates?: string[]];
