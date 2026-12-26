/**
 * Aufgabenstellungen in der Zielsprache: Projektauftrag jedes Raums auf Spanisch und Französisch.
 * Die Beispielprojekte (rooms.ts) bringen ES/FR selbst mit; `tasks` nimmt Übersetzungen für
 * Aufgaben ohne eigene ES/FR-Felder auf (Titel, Aufgabe, Tipp). Deutsch und Englisch stehen in rooms.ts.
 * Der Raum zeigt die Aufgaben in der gewählten Zielsprache; ein Knopf blendet sie auf Deutsch ein.
 */
import type { L, RoomId, RoomInfo, RoomTask } from "./rooms";
import type { TargetLang } from "./vocab";

type ES_FR = { es: string; fr: string };
type TaskES_FR = { title?: ES_FR; body: ES_FR; hint?: ES_FR };

const T: Record<RoomId, { brief: ES_FR; tasks: Record<string, TaskES_FR> }> = {
  job: {
    brief: {
      es: "Descubre qué trabajo encaja de verdad contigo y convence en una entrevista de trabajo en español.",
      fr: "Découvre quel métier te correspond vraiment et convaincs lors d’un entretien d’embauche en français.",
    },
    tasks: {},
  },
  frieden: {
    brief: {
      es: "El partido A quiere construir un centro de tenis cubierto, el partido B un nuevo campo de césped artificial y el partido C quiere crear instalaciones deportivas públicas en un parque.",
      fr: "Le parti A veut construire une halle de tennis, le parti B un nouveau terrain synthétique, et le parti C veut créer des équipements sportifs publics dans un parc.",
    },
    tasks: {},
  },
  zukunft: {
    brief: {
      es: "Muy por encima de la ciudad hay una maqueta de la ciudad tal como es hoy: carbón, atascos, casi nada de verde. Construye en español una ciudad que funcione e inventa lo que todavía le falta.",
      fr: "Bien au-dessus de la ville se trouve une maquette de la ville telle qu’elle est aujourd’hui : du charbon, des embouteillages, presque pas de verdure. Construis en français une ville qui fonctionne – et invente ce qui lui manque encore.",
    },
    tasks: {},
  },
  bestseller: {
    brief: {
      es: "Bajo el tejado, a la luz de la luna y al calor de la estufa, escribes en español las primeras páginas de tu novela. Por la habitación hay hallazgos que despiertan historias: una carta sellada, un baúl cerrado, una ventana a la noche, una caja llena de cartas de ideas.",
      fr: "Sous le toit, au clair de lune et à la chaleur du poêle, tu écris en français les premières pages de ton roman. Dans la pièce se trouvent des objets qui font naître des histoires : une lettre cachetée, un coffre fermé à clé, une fenêtre ouverte sur la nuit, une boîte pleine de cartes à idées.",
    },
    tasks: {},
  },
  studio: {
    brief: {
      es: "Ruedas tu serie en el plató 1 de Lenguini Film Studios. Sobre el escenario montas tu propio decorado: el escenario de Shakespeare, un bosque encantado, Florencia, la Quinta Avenida de Nueva York o las Montañas Rocosas. Siempre hay tres papeles en el plató: decides quién los interpreta, eliges su vestuario y colocas a cada personaje en su sitio. A través del visor de la cámara eliges el objetivo y el plano y capturas tu escena. Desarrollas la serie en español y escribes el guion del primer episodio.",
      fr: "Tu tournes ta série sur le plateau 1 des Lenguini Film Studios. Sur la scène, tu installes ton propre décor : la scène de Shakespeare, une forêt enchantée, Florence, la Cinquième Avenue à New York ou les Montagnes Rocheuses. Trois rôles sont toujours sur le plateau : tu décides qui les joue, choisis leurs costumes et places chacun à sa marque. Dans le viseur de la caméra, tu choisis l’objectif et la valeur de plan, et tu enregistres ta scène. Tu développes la série en français et tu écris le scénario du premier épisode.",
    },
    tasks: {},
  },
  business: {
    brief: {
      es: "Inventa junto con tu tutor un producto nuevo y funda con él tu primer pequeño negocio. El taller del patio trasero te sirve de inspiración: una pared llena de ideas, un aparato cotidiano desmontado, muestras de materiales, prototipos de cartón y un pequeño escenario de pitch donde presentas tu idea por primera vez.",
      fr: "Invente avec ton tuteur un nouveau produit et crée grâce à lui ta première petite entreprise. L’atelier de l’arrière-cour t’inspire : un mur plein d’idées, un appareil du quotidien démonté, des échantillons de matériaux, des prototypes en carton – et une petite scène de pitch où tu présentes ton idée pour la première fois.",
    },
    tasks: {},
  },
};

/** Text in der Zielsprache (bei `german` auf Deutsch). Leere Felder bleiben leer. */
function pick(l: L, extra: ES_FR | undefined, lang: TargetLang, german: boolean): string {
  if (!l.de && !l.en) return "";
  if (german || lang === "de") return l.de;
  if (lang === "en") return l.en;
  return extra?.[lang] ?? l[lang] ?? l.en;
}

export function briefIn(room: RoomInfo, lang: TargetLang, german = false): string {
  return pick(room.brief, T[room.id].brief, lang, german);
}

export function taskIn(room: RoomId, task: RoomTask, field: "title" | "body" | "hint", lang: TargetLang, german = false): string {
  return pick(task[field], T[room].tasks[task.id]?.[field], lang, german);
}
