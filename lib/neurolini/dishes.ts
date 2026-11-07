import { DEMOCRACY, FRAGMENT_IDS, type Lesson } from "./democracy";
import { LANG_IDS, frTypo, type Lang, type Text } from "./lang";

/*
 * Die Gerichte: je ein Begriff und ein Projekt mit fertigem Produkt. Jede Sprache (Englisch,
 * Spanisch, Französisch) hat ihr eigenes Regal mit vier Kochbüchern, von einfach bis anspruchsvoll:
 * Die Stufe zeigt sich im Text der Geschichte, in den Vorgaben, in der Wortzahl und im Sprachziel
 * (Stufe 1 nur Gegenwart, Stufe 4 irreale Vergangenheit und Argumentation). Alles, was die
 * Lernenden kochen, steht in der Kochsprache; Hinweise in der Sprache der Seite.
 *
 * Jedes Gericht ist ein eigenes Kochbuch (components/neurolini/Cookbooks.tsx) mit einer Figur, die
 * etwas zu verlieren hat – kein Rollenspiel „Du bist Krankenpfleger:in“, sondern eine Lage, in
 * die man sich hineinfühlt:
 *   Mila, 16     Oma Rosa vergisst immer mehr. Nur ihre Hände erinnern sich an die Suppe.
 *   Tariq, 15    Hat sich versteckt, als sein bester Freund wegzog. Der Brief ist zwei Jahre überfällig.
 *   Aylin, 13    „Das ist nicht lustig“: fünfmal getippt, fünfmal gelöscht. Gefilmt hat ihre beste Freundin.
 *   Nele, 18     Ihr Opa ging 1989 mit einer Kerze durch Leipzig, damit sie wählen kann. Die Wahl ist verschoben.
 *
 * „Democracy“ ist zugleich das Beispiel der Vorschau (components/neurolini/NeuroliniDemo.tsx), mit
 * demselben Projekt und denselben Grundpfeilern als Vorrat.
 */

export type Product = "recipe" | "letter" | "diary";

export interface Dish {
  id: string;
  lang: Lang;
  level: 1 | 2 | 3;
  word: string;
  gloss: Text;
  /** Die Figur des Kochbuchs: Name und Alter. */
  who: string;
  /** Sprachniveau, zur Orientierung. */
  cefr: string;
  /** Was sprachlich geübt wird, mit den Begriffen der Kochsprache. */
  focus: string;
  teaser: Text;
  /** Satzanfang als Platzhalter beim Erklären („Home is …“). */
  opener: string;
  /** Impuls für die freie Assoziation. */
  prompt: string;
  /** Vorrat, falls nichts mehr einfällt. */
  pantry: string[];
  project: {
    title: string;
    product: Product;
    minutes: string;
    setting: string;
    conditions: string[];
    task: string;
    words: [number, number];
  };
}

export const COURSES: Record<1 | 2 | 3, Text> = {
  1: ["Vorspeise", "Starter"],
  2: ["Hauptgang", "Main course"],
  3: ["Dessert", "Dessert"],
};

export const PRODUCTS: Record<Product, Text> = {
  recipe: ["Rezeptkarte", "Recipe card"],
  letter: ["Brief", "Letter"],
  diary: ["Tagebucheintrag", "Diary entry"],
};

/** Was in allen Sprachen gleich ist: Gang, Produkt, Umfang. */
interface Base {
  id: string;
  level: 1 | 2 | 3;
  gloss: Text;
  who: string;
  cefr: string;
  teaser: Text;
  product: Product;
  minutes: string;
  words: [number, number];
}

/** Was in der Kochsprache steht. */
interface Cooked {
  word: string;
  focus: string;
  opener: string;
  prompt: string;
  pantry: string[];
  title: string;
  setting: string;
  conditions: string[];
  task: string;
}

const BASES: Base[] = [
  {
    id: "home",
    level: 1,
    gloss: ["Zuhause", "Home"],
    who: "Mila, 16",
    cefr: "A2",
    teaser: ["Oma Rosa vergisst immer mehr. Nur ihre Hände erinnern sich noch an die Suppe.", "Grandma Rosa forgets more every week. Only her hands still remember the soup."],
    product: "recipe",
    minutes: "20–30",
    words: [80, 130],
  },
  {
    id: "friendship",
    level: 2,
    gloss: ["Freundschaft", "Friendship"],
    who: "Tariq, 15",
    cefr: "B1",
    teaser: ["Als Ben wegzog, versteckte er sich im Treppenhaus. Der Brief ist zwei Jahre überfällig.", "When Ben moved away, he hid in the stairwell. The letter is two years late."],
    product: "letter",
    minutes: "25–35",
    words: [120, 180],
  },
  {
    id: "courage",
    level: 2,
    gloss: ["Mut", "Courage"],
    who: "Aylin, 13",
    cefr: "B1–B2",
    teaser: ["„Das ist nicht lustig.“ Fünfmal getippt, fünfmal gelöscht. Gefilmt hat ihre beste Freundin.", "“That's not funny.” Typed five times, deleted five times. Her best friend filmed it."],
    product: "diary",
    minutes: "25–35",
    words: [150, 200],
  },
  {
    id: "democracy",
    level: 3,
    gloss: ["Demokratie", "Democracy"],
    who: "Nele, 18",
    cefr: "B2–C1",
    teaser: ["Ihr Opa ging 1989 mit einer Kerze durch Leipzig, damit sie wählen kann. Jetzt ist die Wahl verschoben.", "In 1989 her grandfather walked through Leipzig with a candle so she could vote. Now the election is postponed."],
    product: "diary",
    minutes: DEMOCRACY.en.project.minutes,
    words: [200, 250],
  },
];

/** Das Gericht „Democracy“ übernimmt Grundpfeiler und Projekt aus der Lektion. */
const fromLesson = (l: Lesson, focus: string, opener: string, prompt: string): Cooked => ({
  word: l.word,
  focus,
  opener,
  prompt,
  pantry: FRAGMENT_IDS.map((id) => l.fragments[id]),
  title: l.project.title,
  setting: l.project.setting,
  conditions: l.project.conditions,
  task: l.project.task,
});

const TEXTS: Record<Lang, Record<string, Cooked>> = {
  en: {
    home: {
      word: "Home",
      focus: "Present simple · imperatives",
      opener: "Home is …",
      prompt: "What comes to mind when you think of home? People, places, smells, sounds, feelings – any English word.",
      pantry: ["family", "kitchen", "grandmother", "safe", "warm", "hands", "soup", "table", "smell", "memory", "together", "love"],
      title: "What Rosa's hands remember",
      setting: "Rosa is Mila's grandmother. Every week she forgets more: names, days, sometimes even Mila. But when Rosa cooks her lentil soup, her hands know every step. It is Sunday. Mila stands next to her and watches.",
      conditions: ["Name the dish and three of its ingredients.", "Write one thing Rosa's hands do that no recipe explains.", "Describe one moment from this Sunday.", "End with: “It tastes like home because …”"],
      task: "You are Mila, 16. Write the recipe card, so Rosa's soup never gets lost.",
    },
    friendship: {
      word: "Friendship",
      focus: "Past simple · present perfect",
      opener: "Friendship is …",
      prompt: "What makes a friend a friend? Think of moments, promises, things you share – any English word.",
      pantry: ["trust", "laugh", "secret", "promise", "share", "miss", "help", "listen", "together", "fight", "forgive", "goodbye"],
      title: "The goodbye I never said",
      setting: "Two years ago, Ben moved to Canada. On the morning he left, his best friend Tariq hid in the stairwell and watched the car drive away. They have not spoken since. Today Tariq found his old walkie-talkie under the bed. Ben has the other one.",
      conditions: ["Say why you did not come out that morning.", "Remember one thing only the two of you know.", "Tell Ben one thing that has changed in your life.", "Ask the question you are most afraid to ask."],
      task: "You are Tariq, 15, from Hamburg. Write the letter you should have written two years ago.",
    },
    courage: {
      word: "Courage",
      focus: "Would · if-clauses",
      opener: "Courage is …",
      prompt: "What is courage? Think of brave people, hard moments, fear and what helps – any English word.",
      pantry: ["fear", "brave", "heart", "voice", "stand", "risk", "strong", "alone", "friend", "truth", "help", "decide"],
      title: "Typed five times, deleted five times",
      setting: "At break today, Milo, who stutters, got stuck on a word in front of the whole class. Aylin's best friend filmed it. Now it is 9 p.m., the video is in the class chat, and everyone is sending laughing faces. Aylin has typed “That's not funny” five times – and deleted it five times.",
      conditions: ["Describe what happened at break.", "Write what you felt in your body when the video arrived.", "Say what you did – or did not do.", "Write what you would do tomorrow if you were braver, and why."],
      task: "You are Aylin, 13. Write tonight's diary entry.",
    },
    democracy: fromLesson(DEMOCRACY.en, "Third conditional · passive · argument", "Democracy is …", "What is democracy? Think of people, rules, rights and power – any English word."),
  },
  es: {
    home: {
      word: "Hogar",
      focus: "Presente · imperativo",
      opener: "El hogar es …",
      prompt: "¿Qué te viene a la mente cuando piensas en tu hogar? Personas, lugares, olores, sonidos, sentimientos – cualquier palabra en español.",
      pantry: ["familia", "cocina", "abuela", "seguro", "cálido", "manos", "sopa", "mesa", "olor", "recuerdo", "juntos", "amor"],
      title: "Lo que recuerdan las manos de Rosa",
      setting: "Rosa es la abuela de Mila. Cada semana olvida más cosas: nombres, días, a veces incluso a Mila. Pero cuando cocina su sopa de lentejas, sus manos saben cada paso. Hoy es domingo. Mila está a su lado y mira.",
      conditions: ["Di cómo se llama el plato y nombra tres de sus ingredientes.", "Escribe algo que hacen las manos de Rosa y que ninguna receta explica.", "Describe un momento de este domingo.", "Termina con: «Sabe a hogar porque …»"],
      task: "Eres Mila, 16 años. Escribe la receta. Así la sopa de Rosa nunca se pierde.",
    },
    friendship: {
      word: "Amistad",
      focus: "Indefinido · pretérito perfecto",
      opener: "La amistad es …",
      prompt: "¿Qué hace que un amigo sea un amigo? Piensa en momentos, promesas, cosas que compartes – cualquier palabra en español.",
      pantry: ["confianza", "reír", "secreto", "promesa", "compartir", "echar de menos", "ayudar", "escuchar", "juntos", "pelea", "perdonar", "despedida"],
      title: "La despedida que nunca di",
      setting: "Hace dos años, Ben se mudó a México. La mañana en que se fue, Tariq, su mejor amigo, se escondió en la escalera y vio cómo se alejaba el coche. Desde entonces no han vuelto a hablar. Hoy Tariq ha encontrado su viejo walkie-talkie debajo de la cama. El otro lo tiene Ben.",
      conditions: ["Explica por qué no saliste aquella mañana.", "Recuerda algo que solo sabéis vosotros dos.", "Cuéntale a Ben algo que ha cambiado en tu vida.", "Hazle la pregunta que más miedo te da."],
      task: "Eres Tariq, 15 años, de Hamburgo. Escribe la carta que deberías haber escrito hace dos años.",
    },
    courage: {
      word: "Valentía",
      focus: "Condicional · si + subjuntivo",
      opener: "La valentía es …",
      prompt: "¿Qué es la valentía? Piensa en personas valientes, momentos difíciles, el miedo y lo que ayuda – cualquier palabra en español.",
      pantry: ["miedo", "valiente", "corazón", "voz", "defender", "riesgo", "fuerte", "solo", "amigo", "verdad", "ayudar", "decidir"],
      title: "Cinco veces escrito, cinco veces borrado",
      setting: "Hoy, en el recreo, Milo, que tartamudea, se ha quedado atascado en una palabra delante de toda la clase. La mejor amiga de Aylin lo ha grabado. Ahora son las nueve de la noche, el vídeo está en el chat de la clase y todos mandan caritas riéndose. Aylin ha escrito «No tiene gracia» cinco veces, y cinco veces lo ha borrado.",
      conditions: ["Describe lo que ha pasado en el recreo.", "Escribe lo que has sentido en el cuerpo cuando ha llegado el vídeo.", "Di lo que has hecho – o lo que no has hecho.", "Escribe qué harías mañana si fueras más valiente, y por qué."],
      task: "Eres Aylin, 13 años. Escribe la entrada de tu diario de esta noche.",
    },
    democracy: fromLesson(DEMOCRACY.es, "Subjuntivo · condicional compuesto · argumentar", "La democracia es …", "¿Qué es la democracia? Piensa en personas, reglas, derechos y poder – cualquier palabra en español."),
  },
  fr: {
    home: {
      word: "Maison",
      focus: "Présent · impératif",
      opener: "La maison, c’est …",
      prompt: "À quoi penses-tu quand tu penses à la maison ? Des personnes, des lieux, des odeurs, des bruits, des sentiments – n’importe quel mot en français.",
      pantry: ["famille", "cuisine", "grand-mère", "sécurité", "chaleur", "mains", "soupe", "table", "odeur", "souvenir", "ensemble", "amour"],
      title: "Ce que les mains de Rosa n’oublient pas",
      setting: "Rosa est la grand-mère de Mila. Chaque semaine, elle oublie un peu plus : des noms, des jours, parfois même Mila. Mais quand elle prépare sa soupe de lentilles, ses mains connaissent chaque geste. Aujourd’hui, c’est dimanche. Mila est à côté d’elle et regarde.",
      conditions: ["Donne le nom du plat et trois de ses ingrédients.", "Écris un geste des mains de Rosa qu’aucune recette n’explique.", "Décris un moment de ce dimanche.", "Termine par : « Ça a le goût de la maison parce que … »"],
      task: "Tu es Mila, 16 ans. Écris la fiche recette : comme ça, la soupe de Rosa ne se perd jamais.",
    },
    friendship: {
      word: "Amitié",
      focus: "Passé composé · imparfait",
      opener: "L’amitié, c’est …",
      prompt: "Qu’est-ce qui fait d’un ami un ami ? Pense à des moments, des promesses, des choses que vous partagez – n’importe quel mot en français.",
      pantry: ["confiance", "rire", "secret", "promesse", "partager", "manquer", "aider", "écouter", "ensemble", "dispute", "pardonner", "adieu"],
      title: "L’au revoir que je n’ai jamais dit",
      setting: "Il y a deux ans, Ben est parti vivre à Montréal. Le matin de son départ, Tariq, son meilleur ami, s’est caché dans l’escalier et a regardé la voiture s’éloigner. Depuis, ils ne se sont plus parlé. Aujourd’hui, Tariq a retrouvé son vieux talkie-walkie sous son lit. C’est Ben qui a l’autre.",
      conditions: ["Explique pourquoi tu n’es pas sorti ce matin-là.", "Rappelle une chose que vous êtes les seuls à connaître.", "Raconte à Ben une chose qui a changé dans ta vie.", "Pose la question qui te fait le plus peur."],
      task: "Tu es Tariq, 15 ans, de Hambourg. Écris la lettre que tu aurais dû écrire il y a deux ans.",
    },
    courage: {
      word: "Courage",
      focus: "Conditionnel · si + imparfait",
      opener: "Le courage, c’est …",
      prompt: "Qu’est-ce que le courage ? Pense à des personnes courageuses, à des moments difficiles, à la peur et à ce qui aide – n’importe quel mot en français.",
      pantry: ["peur", "courageux", "cœur", "voix", "défendre", "risque", "fort", "seul", "ami", "vérité", "aider", "décider"],
      title: "Écrit cinq fois, effacé cinq fois",
      setting: "Aujourd’hui, à la récré, Milo, qui bégaie, est resté bloqué sur un mot devant toute la classe. La meilleure amie d’Aylin a filmé la scène. Il est maintenant neuf heures du soir, la vidéo est dans le groupe de la classe et tout le monde envoie des émojis qui rient. Aylin a écrit « Ce n’est pas drôle » cinq fois, et cinq fois elle l’a effacé.",
      conditions: ["Décris ce qui s’est passé à la récré.", "Écris ce que tu as ressenti dans ton corps quand la vidéo est arrivée.", "Dis ce que tu as fait – ou pas fait.", "Écris ce que tu ferais demain si tu étais plus courageuse, et pourquoi."],
      task: "Tu es Aylin, 13 ans. Écris la page de ton journal de ce soir.",
    },
    democracy: fromLesson(DEMOCRACY.fr, "Subjonctif · conditionnel passé · argumenter", "La démocratie, c’est …", "Qu’est-ce que la démocratie ? Pense aux gens, aux règles, aux droits et au pouvoir – n’importe quel mot en français."),
  },
};

function build(b: Base, c: Cooked, lang: Lang): Dish {
  const ty = lang === "fr" ? frTypo : (s: string) => s;
  return {
    id: b.id,
    lang,
    level: b.level,
    word: c.word,
    gloss: b.gloss,
    who: b.who,
    cefr: b.cefr,
    focus: c.focus,
    teaser: b.teaser,
    opener: ty(c.opener),
    prompt: ty(c.prompt),
    pantry: c.pantry,
    project: { title: ty(c.title), product: b.product, minutes: b.minutes, setting: ty(c.setting), conditions: c.conditions.map(ty), task: ty(c.task), words: b.words },
  };
}

export const DISHES: Record<Lang, Dish[]> = Object.fromEntries(LANG_IDS.map((l) => [l, BASES.map((b) => build(b, TEXTS[l][b.id], l))])) as Record<Lang, Dish[]>;

export const findDish = (lang: Lang, id: string): Dish | undefined => DISHES[lang].find((d) => d.id === id);
