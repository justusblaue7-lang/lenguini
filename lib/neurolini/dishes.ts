import { DEMOCRACY, FRAGMENT_IDS, type Lesson } from "./democracy";
import { LANG_IDS, frTypo, type Lang, type Text } from "./lang";

/*
 * Die Gerichte: je ein Begriff und ein Projekt mit fertigem Produkt – auf Englisch, Spanisch
 * und Französisch, in jeder Sprache dieselben vier Gänge mit demselben Anspruch (Wortzahl,
 * Vorgaben, Zeit). Alles, was die Lernenden kochen (Begriff, Impuls, Vorrat, Projekt), steht in
 * der Kochsprache; Speisekarte und Hinweise in der Sprache der Seite. „Democracy“ ist das
 * Beispiel der Vorschau (components/neurolini/NeuroliniDemo.tsx), mit demselben Projekt
 * (Alex, Leipzig) und denselben Grundpfeilern als Vorrat.
 */

export type Product = "recipe" | "letter" | "diary";

export interface Dish {
  id: string;
  lang: Lang;
  level: 1 | 2 | 3;
  word: string;
  gloss: Text;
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
  teaser: Text;
  product: Product;
  minutes: string;
  words: [number, number];
}

/** Was in der Kochsprache steht. */
interface Cooked {
  word: string;
  opener: string;
  prompt: string;
  pantry: string[];
  title: string;
  setting: string;
  conditions: string[];
  task: string;
}

const BASES: Base[] = [
  { id: "home", level: 1, gloss: ["Zuhause", "Home"], teaser: ["Was schmeckt nach Zuhause?", "What tastes like home?"], product: "recipe", minutes: "20–30", words: [80, 130] },
  { id: "friendship", level: 2, gloss: ["Freundschaft", "Friendship"], teaser: ["Ein Brief über den Ozean.", "A letter across the ocean."], product: "letter", minutes: "25–35", words: [120, 180] },
  { id: "courage", level: 2, gloss: ["Mut", "Courage"], teaser: ["Der Tag, an dem jemand etwas sagt.", "The day someone speaks up."], product: "diary", minutes: "25–35", words: [150, 200] },
  {
    id: "democracy",
    level: 3,
    gloss: ["Demokratie", "Democracy"],
    teaser: ["Das Beispiel aus der Vorschau: ein Tagebuch aus einer Dystopie.", "The example from the preview: a diary from a dystopia."],
    product: "diary",
    minutes: DEMOCRACY.en.project.minutes,
    words: [200, 250],
  },
];

/** Das Gericht „Democracy“ übernimmt Grundpfeiler und Projekt aus der Lektion. */
const fromLesson = (l: Lesson, opener: string, prompt: string): Cooked => ({
  word: l.word,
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
      opener: "Home is …",
      prompt: "What comes to mind when you think of home? People, places, smells, sounds, feelings – any English word.",
      pantry: ["family", "kitchen", "mother", "safe", "warm", "bed", "food", "door", "garden", "smell", "together", "love"],
      title: "The recipe that tastes like home",
      setting: "Every family has one dish that means home.",
      conditions: ["Name the dish and three of its ingredients.", "Say who cooks it in your family.", "Describe one moment when you ate it.", "End with: “It tastes like home because …”"],
      task: "Write the recipe card for a dish from your family – and the story behind it.",
    },
    friendship: {
      word: "Friendship",
      opener: "Friendship is …",
      prompt: "What makes a friend a friend? Think of moments, promises, things you share – any English word.",
      pantry: ["trust", "laugh", "secret", "promise", "share", "miss", "help", "listen", "together", "fight", "forgive", "phone"],
      title: "A letter across the ocean",
      setting: "Two years ago, Sam's best friend Noah moved to Canada. They have not written to each other for months.",
      conditions: ["Say why you have not written for so long.", "Remember one thing you did together.", "Tell Noah one thing that has changed in your life.", "Ask one question you really want answered."],
      task: "You are Sam, 15, from Hamburg. Write a letter to Noah.",
    },
    courage: {
      word: "Courage",
      opener: "Courage is …",
      prompt: "What is courage? Think of brave people, hard moments, fear and what helps – any English word.",
      pantry: ["fear", "brave", "heart", "voice", "stand", "risk", "strong", "alone", "friend", "truth", "help", "decide"],
      title: "The day I spoke up",
      setting: "Lena is new in class 7b. Today at break, a group laughed at Jonas, a quiet boy, and filmed him with a phone.",
      conditions: ["Describe what happened at break.", "Write what you felt in your body.", "Say what you did – or did not do.", "Write what you would do next time, and why."],
      task: "You are Lena, 13. Write tonight's diary entry.",
    },
    democracy: fromLesson(DEMOCRACY.en, "Democracy is …", "What is democracy? Think of people, rules, rights and power – any English word."),
  },
  es: {
    home: {
      word: "Hogar",
      opener: "El hogar es …",
      prompt: "¿Qué te viene a la mente cuando piensas en tu hogar? Personas, lugares, olores, sonidos, sentimientos – cualquier palabra en español.",
      pantry: ["familia", "cocina", "madre", "seguro", "cálido", "cama", "comida", "puerta", "jardín", "olor", "juntos", "amor"],
      title: "La receta que sabe a hogar",
      setting: "Cada familia tiene un plato que significa hogar.",
      conditions: ["Di cómo se llama el plato y nombra tres de sus ingredientes.", "Di quién lo cocina en tu familia.", "Describe un momento en el que lo comiste.", "Termina con: «Sabe a hogar porque …»"],
      task: "Escribe la receta de un plato de tu familia – y la historia que hay detrás.",
    },
    friendship: {
      word: "Amistad",
      opener: "La amistad es …",
      prompt: "¿Qué hace que un amigo sea un amigo? Piensa en momentos, promesas, cosas que compartes – cualquier palabra en español.",
      pantry: ["confianza", "reír", "secreto", "promesa", "compartir", "echar de menos", "ayudar", "escuchar", "juntos", "pelea", "perdonar", "teléfono"],
      title: "Una carta al otro lado del océano",
      setting: "Hace dos años, Noah, el mejor amigo de Sam, se mudó a México. Hace meses que no se escriben.",
      conditions: ["Explica por qué llevas tanto tiempo sin escribir.", "Recuerda algo que hicisteis juntos.", "Cuéntale a Noah algo que ha cambiado en tu vida.", "Hazle una pregunta cuya respuesta de verdad quieras saber."],
      task: "Eres Sam, 15 años, de Hamburgo. Escribe una carta a Noah.",
    },
    courage: {
      word: "Valentía",
      opener: "La valentía es …",
      prompt: "¿Qué es la valentía? Piensa en personas valientes, momentos difíciles, el miedo y lo que ayuda – cualquier palabra en español.",
      pantry: ["miedo", "valiente", "corazón", "voz", "defender", "riesgo", "fuerte", "solo", "amigo", "verdad", "ayudar", "decidir"],
      title: "El día en que alcé la voz",
      setting: "Lena es nueva en la clase 7b. Hoy, en el recreo, un grupo se ha reído de Jonas, un chico callado, y lo ha grabado con el móvil.",
      conditions: ["Describe lo que ha pasado en el recreo.", "Escribe lo que has sentido en el cuerpo.", "Di lo que has hecho – o lo que no has hecho.", "Escribe qué harías la próxima vez, y por qué."],
      task: "Eres Lena, 13 años. Escribe la entrada de tu diario de esta noche.",
    },
    democracy: fromLesson(DEMOCRACY.es, "La democracia es …", "¿Qué es la democracia? Piensa en personas, reglas, derechos y poder – cualquier palabra en español."),
  },
  fr: {
    home: {
      word: "Maison",
      opener: "La maison, c’est …",
      prompt: "À quoi penses-tu quand tu penses à la maison ? Des personnes, des lieux, des odeurs, des bruits, des sentiments – n’importe quel mot en français.",
      pantry: ["famille", "cuisine", "mère", "sécurité", "chaleur", "lit", "repas", "porte", "jardin", "odeur", "ensemble", "amour"],
      title: "La recette qui a le goût de la maison",
      setting: "Chaque famille a un plat qui veut dire « maison ».",
      conditions: ["Donne le nom du plat et trois de ses ingrédients.", "Dis qui le cuisine dans ta famille.", "Décris un moment où tu l’as mangé.", "Termine par : « Ça a le goût de la maison parce que … »"],
      task: "Écris la fiche recette d’un plat de ta famille – et l’histoire qui va avec.",
    },
    friendship: {
      word: "Amitié",
      opener: "L’amitié, c’est …",
      prompt: "Qu’est-ce qui fait d’un ami un ami ? Pense à des moments, des promesses, des choses que vous partagez – n’importe quel mot en français.",
      pantry: ["confiance", "rire", "secret", "promesse", "partager", "manquer", "aider", "écouter", "ensemble", "dispute", "pardonner", "téléphone"],
      title: "Une lettre de l’autre côté de l’océan",
      setting: "Il y a deux ans, Noah, le meilleur ami de Sam, est parti vivre à Montréal. Depuis des mois, ils ne s’écrivent plus.",
      conditions: ["Explique pourquoi tu n’as pas écrit depuis si longtemps.", "Rappelle un moment que vous avez vécu ensemble.", "Raconte à Noah une chose qui a changé dans ta vie.", "Pose une question dont tu veux vraiment connaître la réponse."],
      task: "Tu es Sam, 15 ans, de Hambourg. Écris une lettre à Noah.",
    },
    courage: {
      word: "Courage",
      opener: "Le courage, c’est …",
      prompt: "Qu’est-ce que le courage ? Pense à des personnes courageuses, à des moments difficiles, à la peur et à ce qui aide – n’importe quel mot en français.",
      pantry: ["peur", "courageux", "cœur", "voix", "défendre", "risque", "fort", "seul", "ami", "vérité", "aider", "décider"],
      title: "Le jour où j’ai pris la parole",
      setting: "Lena est nouvelle en 7b. Aujourd’hui, à la récré, un groupe s’est moqué de Jonas, un garçon discret, et l’a filmé avec un portable.",
      conditions: ["Décris ce qui s’est passé à la récré.", "Écris ce que tu as ressenti dans ton corps.", "Dis ce que tu as fait – ou pas fait.", "Écris ce que tu ferais la prochaine fois, et pourquoi."],
      task: "Tu es Lena, 13 ans. Écris la page de ton journal de ce soir.",
    },
    democracy: fromLesson(DEMOCRACY.fr, "La démocratie, c’est …", "Qu’est-ce que la démocratie ? Pense aux gens, aux règles, aux droits et au pouvoir – n’importe quel mot en français."),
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
    teaser: b.teaser,
    opener: ty(c.opener),
    prompt: ty(c.prompt),
    pantry: c.pantry,
    project: { title: c.title, product: b.product, minutes: b.minutes, setting: ty(c.setting), conditions: c.conditions.map(ty), task: ty(c.task), words: b.words },
  };
}

export const DISHES: Record<Lang, Dish[]> = Object.fromEntries(LANG_IDS.map((l) => [l, BASES.map((b) => build(b, TEXTS[l][b.id], l))])) as Record<Lang, Dish[]>;

export const findDish = (lang: Lang, id: string): Dish | undefined => DISHES[lang].find((d) => d.id === id);
