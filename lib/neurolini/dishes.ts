import { DEMOCRACY, FRAGMENT_IDS, type Lesson } from "./democracy";
import { LANG_IDS, MODE_IDS, frTypo, type Lang, type Mode, type Text } from "./lang";

/*
 * Die Gerichte: je ein Begriff und ein Projekt mit fertigem Produkt. Jede Sprache (Englisch,
 * Spanisch, Französisch) hat ihr eigenes Regal mit vier Kochbüchern. Jede Geschichte gibt es in drei
 * Schwierigkeiten, damit sie von den ersten Wörtern bis zur sicheren Sprache trägt (ohne Niveau-
 * Etiketten):
 *   Einfach        eigene kurze Fassung: Gegenwart, kurze Sätze, drei einfache Vorgaben, wenig Text
 *   Mittel         die ganze Geschichte mit vier Vorgaben
 *   Anspruchsvoll  die ganze Geschichte, dazu eine Herausforderung (Argument, Abwägung, irreale
 *                  Vergangenheit) und mehr Text
 * Alles, was die Lernenden kochen, steht in der Kochsprache; Hinweise in der Sprache der Seite.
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
  /** Gewählte Schwierigkeit: Geschichte, Vorgaben und Umfang richten sich danach. */
  mode: Mode;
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
  {
    id: "home",
    level: 1,
    gloss: ["Zuhause", "Home"],
    who: "Mila, 16",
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
    teaser: ["Ihr Opa ging 1989 mit einer Kerze durch Leipzig, damit sie wählen kann. Jetzt ist die Wahl verschoben.", "In 1989 her grandfather walked through Leipzig with a candle so she could vote. Now the election is postponed."],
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
      pantry: ["family", "kitchen", "grandmother", "safe", "warm", "hands", "soup", "table", "smell", "memory", "together", "love"],
      title: "What Rosa's hands remember",
      setting: "Rosa is Mila's grandmother. Every week she forgets more: names, days, sometimes even Mila. But when Rosa cooks her lentil soup, her hands know every step. It is Sunday. Mila stands next to her and watches.",
      conditions: ["Name the dish and three of its ingredients.", "Write one thing Rosa's hands do that no recipe explains.", "Describe one moment from this Sunday.", "End with: “It tastes like home because …”"],
      task: "You are Mila, 16. Write the recipe card, so Rosa's soup never gets lost.",
    },
    friendship: {
      word: "Friendship",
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
      opener: "Courage is …",
      prompt: "What is courage? Think of brave people, hard moments, fear and what helps – any English word.",
      pantry: ["fear", "brave", "heart", "voice", "stand", "risk", "strong", "alone", "friend", "truth", "help", "decide"],
      title: "Typed five times, deleted five times",
      setting: "At break today, Milo, who stutters, got stuck on a word in front of the whole class. Aylin's best friend filmed it. Now it is 9 p.m., the video is in the class chat, and everyone is sending laughing faces. Aylin has typed “That's not funny” five times – and deleted it five times.",
      conditions: ["Describe what happened at break.", "Write what you felt in your body when the video arrived.", "Say what you did – or did not do.", "Write what you would do tomorrow if you were braver, and why."],
      task: "You are Aylin, 13. Write tonight's diary entry.",
    },
    democracy: fromLesson(DEMOCRACY.en, "Democracy is …", "What is democracy? Think of people, rules, rights and power – any English word."),
  },
  es: {
    home: {
      word: "Hogar",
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
      opener: "La valentía es …",
      prompt: "¿Qué es la valentía? Piensa en personas valientes, momentos difíciles, el miedo y lo que ayuda – cualquier palabra en español.",
      pantry: ["miedo", "valiente", "corazón", "voz", "defender", "riesgo", "fuerte", "solo", "amigo", "verdad", "ayudar", "decidir"],
      title: "Cinco veces escrito, cinco veces borrado",
      setting: "Hoy, en el recreo, Milo, que tartamudea, se ha quedado atascado en una palabra delante de toda la clase. La mejor amiga de Aylin lo ha grabado. Ahora son las nueve de la noche, el vídeo está en el chat de la clase y todos mandan caritas riéndose. Aylin ha escrito «No tiene gracia» cinco veces, y cinco veces lo ha borrado.",
      conditions: ["Describe lo que ha pasado en el recreo.", "Escribe lo que has sentido en el cuerpo cuando ha llegado el vídeo.", "Di lo que has hecho – o lo que no has hecho.", "Escribe qué harías mañana si fueras más valiente, y por qué."],
      task: "Eres Aylin, 13 años. Escribe la entrada de tu diario de esta noche.",
    },
    democracy: fromLesson(DEMOCRACY.es, "La democracia es …", "¿Qué es la democracia? Piensa en personas, reglas, derechos y poder – cualquier palabra en español."),
  },
  fr: {
    home: {
      word: "Maison",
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
      opener: "Le courage, c’est …",
      prompt: "Qu’est-ce que le courage ? Pense à des personnes courageuses, à des moments difficiles, à la peur et à ce qui aide – n’importe quel mot en français.",
      pantry: ["peur", "courageux", "cœur", "voix", "défendre", "risque", "fort", "seul", "ami", "vérité", "aider", "décider"],
      title: "Écrit cinq fois, effacé cinq fois",
      setting: "Aujourd’hui, à la récré, Milo, qui bégaie, est resté bloqué sur un mot devant toute la classe. La meilleure amie d’Aylin a filmé la scène. Il est maintenant neuf heures du soir, la vidéo est dans le groupe de la classe et tout le monde envoie des émojis qui rient. Aylin a écrit « Ce n’est pas drôle » cinq fois, et cinq fois elle l’a effacé.",
      conditions: ["Décris ce qui s’est passé à la récré.", "Écris ce que tu as ressenti dans ton corps quand la vidéo est arrivée.", "Dis ce que tu as fait – ou pas fait.", "Écris ce que tu ferais demain si tu étais plus courageuse, et pourquoi."],
      task: "Tu es Aylin, 13 ans. Écris la page de ton journal de ce soir.",
    },
    democracy: fromLesson(DEMOCRACY.fr, "La démocratie, c’est …", "Qu’est-ce que la démocratie ? Pense aux gens, aux règles, aux droits et au pouvoir – n’importe quel mot en français."),
  },
};

/** Einfach: eigene kurze Fassung. Anspruchsvoll: eine zusätzliche Herausforderung. */
interface Versions {
  easy: { setting: string; conditions: string[]; task: string };
  challenge: string;
}

const VERSIONS: Record<Lang, Record<string, Versions>> = {
  en: {
    home: {
      easy: {
        setting: "Rosa is Mila's grandmother. Rosa forgets many things. But she can still cook her soup. Today Mila cooks with her.",
        conditions: ["Name the soup and three ingredients.", "Write what Rosa does.", "End with: “It tastes like home.”"],
        task: "You are Mila. Write the recipe for Rosa's soup.",
      },
      challenge: "Contrast what Rosa forgets with what her hands remember, in at least two sentences.",
    },
    friendship: {
      easy: {
        setting: "Tariq and Ben are best friends. Ben moves to Canada. Tariq is sad. He does not say goodbye. Now he writes a letter.",
        conditions: ["Say sorry to Ben.", "Write one thing you like to do together.", "Ask Ben one question."],
        task: "You are Tariq. Write a short letter to Ben.",
      },
      challenge: "Explain what you would have said that morning if you had come out.",
    },
    courage: {
      easy: {
        setting: "Milo speaks slowly. Today a girl films him. The video is in the class chat. Everybody laughs. Aylin does not laugh.",
        conditions: ["Write what happens at school.", "Write how Aylin feels.", "Write what Aylin does tomorrow."],
        task: "You are Aylin. Write in your diary.",
      },
      challenge: "Weigh loyalty to your best friend against fairness to Milo, and justify your decision.",
    },
    democracy: {
      easy: {
        setting: "This is a story. In this Germany, there are no free elections. There is only one TV channel. Nele is 18. She wants to vote, but she cannot.",
        conditions: ["Write what Nele cannot do.", "Write how Nele feels.", "Write what Nele wants."],
        task: "You are Nele. Write in your diary about one day.",
      },
      challenge: "Argue which pillar a democracy could least afford to lose, and answer one counter-argument.",
    },
  },
  es: {
    home: {
      easy: {
        setting: "Rosa es la abuela de Mila. Rosa olvida muchas cosas. Pero todavía sabe cocinar su sopa. Hoy Mila cocina con ella.",
        conditions: ["Escribe el nombre de la sopa y tres ingredientes.", "Escribe qué hace Rosa.", "Termina con: «Sabe a hogar.»"],
        task: "Eres Mila. Escribe la receta de la sopa de Rosa.",
      },
      challenge: "Contrasta lo que Rosa olvida con lo que sus manos recuerdan, en al menos dos frases.",
    },
    friendship: {
      easy: {
        setting: "Tariq y Ben son mejores amigos. Ben se va a vivir a México. Tariq está triste. No dice adiós. Ahora escribe una carta.",
        conditions: ["Pide perdón a Ben.", "Escribe una cosa que os gusta hacer juntos.", "Hazle una pregunta a Ben."],
        task: "Eres Tariq. Escribe una carta corta a Ben.",
      },
      challenge: "Explica qué le habrías dicho aquella mañana si hubieras salido.",
    },
    courage: {
      easy: {
        setting: "Milo habla despacio. Hoy una chica lo graba. El vídeo está en el chat de la clase. Todos se ríen. Aylin no se ríe.",
        conditions: ["Escribe qué pasa en el colegio.", "Escribe cómo se siente Aylin.", "Escribe qué hace Aylin mañana."],
        task: "Eres Aylin. Escribe en tu diario.",
      },
      challenge: "Sopesa la lealtad a tu mejor amiga frente a la justicia hacia Milo, y justifica tu decisión.",
    },
    democracy: {
      easy: {
        setting: "Esto es una historia. En esta Alemania no hay elecciones libres. Solo hay un canal de televisión. Nele tiene 18 años. Quiere votar, pero no puede.",
        conditions: ["Escribe qué no puede hacer Nele.", "Escribe cómo se siente Nele.", "Escribe qué quiere Nele."],
        task: "Eres Nele. Escribe en tu diario sobre un día.",
      },
      challenge: "Argumenta qué pilar podría permitirse perder menos una democracia, y responde a un contraargumento.",
    },
  },
  fr: {
    home: {
      easy: {
        setting: "Rosa est la grand-mère de Mila. Rosa oublie beaucoup de choses. Mais elle sait encore faire sa soupe. Aujourd’hui, Mila cuisine avec elle.",
        conditions: ["Écris le nom de la soupe et trois ingrédients.", "Écris ce que fait Rosa.", "Termine par : « Ça a le goût de la maison. »"],
        task: "Tu es Mila. Écris la recette de la soupe de Rosa.",
      },
      challenge: "Oppose ce que Rosa oublie à ce dont ses mains se souviennent, en au moins deux phrases.",
    },
    friendship: {
      easy: {
        setting: "Tariq et Ben sont meilleurs amis. Ben part vivre à Montréal. Tariq est triste. Il ne dit pas au revoir. Maintenant, il écrit une lettre.",
        conditions: ["Dis pardon à Ben.", "Écris une chose que vous aimez faire ensemble.", "Pose une question à Ben."],
        task: "Tu es Tariq. Écris une petite lettre à Ben.",
      },
      challenge: "Explique ce que tu lui aurais dit ce matin-là si tu étais sorti.",
    },
    courage: {
      easy: {
        setting: "Milo parle lentement. Aujourd’hui, une fille le filme. La vidéo est dans le groupe de la classe. Tout le monde rit. Aylin ne rit pas.",
        conditions: ["Écris ce qui se passe à l’école.", "Écris ce que ressent Aylin.", "Écris ce que fait Aylin demain."],
        task: "Tu es Aylin. Écris dans ton journal.",
      },
      challenge: "Mets en balance la loyauté envers ta meilleure amie et la justice envers Milo, et justifie ta décision.",
    },
    democracy: {
      easy: {
        setting: "C’est une histoire. Dans cette Allemagne, il n’y a pas d’élections libres. Il y a une seule chaîne de télévision. Nele a 18 ans. Elle veut voter, mais elle ne peut pas.",
        conditions: ["Écris ce que Nele ne peut pas faire.", "Écris ce que ressent Nele.", "Écris ce que veut Nele."],
        task: "Tu es Nele. Écris dans ton journal sur une journée.",
      },
      challenge: "Défends le pilier qu’une démocratie peut le moins se permettre de perdre, et réponds à un contre-argument.",
    },
  },
};

/** Wie viel Text in der einfachen Fassung. */
const EASY_WORDS: Record<string, [number, number]> = { home: [30, 60], friendship: [40, 70], courage: [40, 70], democracy: [50, 80] };
const more = ([a, b]: [number, number]): [number, number] => [Math.round((a * 1.4) / 10) * 10, Math.round((b * 1.4) / 10) * 10];

function build(b: Base, c: Cooked, lang: Lang, mode: Mode): Dish {
  const ty = lang === "fr" ? frTypo : (s: string) => s;
  const v = VERSIONS[lang][b.id];
  const setting = mode === "easy" ? v.easy.setting : c.setting;
  const conditions = mode === "easy" ? v.easy.conditions : mode === "hard" ? [...c.conditions, v.challenge] : c.conditions;
  const task = mode === "easy" ? v.easy.task : c.task;
  const words = mode === "easy" ? EASY_WORDS[b.id] : mode === "hard" ? more(b.words) : b.words;
  return {
    id: b.id,
    lang,
    level: b.level,
    word: c.word,
    gloss: b.gloss,
    who: b.who,
    mode,
    teaser: b.teaser,
    opener: ty(c.opener),
    prompt: ty(c.prompt),
    pantry: c.pantry,
    project: { title: ty(c.title), product: b.product, minutes: b.minutes, setting: ty(setting), conditions: conditions.map(ty), task: ty(task), words },
  };
}

export const DISHES: Record<Lang, Record<Mode, Dish[]>> = Object.fromEntries(
  LANG_IDS.map((l) => [l, Object.fromEntries(MODE_IDS.map((m) => [m, BASES.map((b) => build(b, TEXTS[l][b.id], l, m))]))]),
) as Record<Lang, Record<Mode, Dish[]>>;

export const findDish = (lang: Lang, id: string, mode: Mode = "medium"): Dish | undefined => DISHES[lang][mode].find((d) => d.id === id);
