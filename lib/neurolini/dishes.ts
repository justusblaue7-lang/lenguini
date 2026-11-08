import { DEMOCRACY, FRAGMENT_IDS, type Lesson } from "./democracy";
import { LANG_IDS, MODE_IDS, frTypo, type Lang, type Mode, type Text } from "./lang";

/*
 * Die Kochbücher: acht Begriffe, je ein eigenes Buch – „On Nature“, „On Loyalty“ … Der Begriff steht
 * in der Mitte der Mindmap, und alles danach dreht sich um ihn: Erst sammelt man frei, was einem
 * zum Begriff einfällt, dann erklärt man ihn, und im Projekt schreibt man einen echten Text, in dem
 * genau dieser Begriff das Thema ist – ein Brief, um eine Eiche zu retten (Natur), eine Rede, um das
 * Mädchenteam zu retten (Sport). Die eigenen Assoziationen gehören dort also ganz natürlich hinein.
 *
 * Jede Geschichte hat eine Figur mit etwas zu verlieren und gibt es in drei Schwierigkeiten (ohne
 * Niveau-Etiketten):
 *   Einfach        eigene kurze Fassung: Gegenwart, kurze Sätze, drei einfache Vorgaben, wenig Text
 *   Mittel         die ganze Geschichte mit vier Vorgaben
 *   Anspruchsvoll  die ganze Geschichte, dazu eine Herausforderung (abwägen, argumentieren) und mehr Text
 * Englisch, Spanisch und Französisch, jeweils gleich anspruchsvoll. Alles, was die Lernenden kochen,
 * steht in der Kochsprache; Hinweise in der Sprache der Seite. „Democracy“ ist zugleich das Beispiel
 * der Vorschau (components/neurolini/NeuroliniDemo.tsx).
 */

export type Product = "letter" | "diary" | "post" | "speech" | "story" | "postcard";

export interface Dish {
  id: string;
  lang: Lang;
  /** Titel des Kochbuchs („On Nature“). */
  book: string;
  /** Der Begriff in der Mitte der Mindmap. */
  word: string;
  gloss: Text;
  /** Die Figur des Kochbuchs: Name und Alter. */
  who: string;
  /** Gewählte Schwierigkeit: Geschichte, Vorgaben und Umfang richten sich danach. */
  mode: Mode;
  teaser: Text;
  /** Satzanfang als Platzhalter beim Erklären („Nature is …“). */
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

export const PRODUCTS: Record<Product, Text> = {
  letter: ["Brief", "Letter"],
  diary: ["Tagebucheintrag", "Diary entry"],
  post: ["Post", "Post"],
  speech: ["Rede", "Speech"],
  story: ["Kurzgeschichte", "Short story"],
  postcard: ["Postkarte", "Postcard"],
};

/** Was in allen Sprachen gleich ist: Figur, Produkt, Umfang. */
interface Base {
  id: string;
  gloss: Text;
  who: string;
  teaser: Text;
  product: Product;
  minutes: string;
  words: [number, number];
  /** Umfang in der einfachen Fassung. */
  easyWords: [number, number];
}

/** Was in der Kochsprache steht. */
interface Cooked {
  book: string;
  word: string;
  opener: string;
  prompt: string;
  pantry: string[];
  title: string;
  setting: string;
  conditions: string[];
  task: string;
  easy: { setting: string; conditions: string[]; task: string };
  challenge: string;
}

const BASES: Base[] = [
  {
    id: "nature",
    gloss: ["Natur", "Nature"],
    who: "Ida, 15",
    teaser: ["Unter der 200 Jahre alten Eiche sitzt Idas Opa jeden Tag. Jetzt soll sie einem Parkplatz weichen.", "Ida's grandfather sits under the 200-year-old oak every day. Now it is to make way for a car park."],
    product: "letter",
    minutes: "25–35",
    words: [120, 180],
    easyWords: [40, 70],
  },
  {
    id: "loyalty",
    gloss: ["Loyalität", "Loyalty"],
    who: "Aylin, 13",
    teaser: ["Ihre beste Freundin hat Milo gefilmt. „Das ist nicht lustig“: fünfmal getippt, fünfmal gelöscht.", "Her best friend filmed Milo. “That's not funny”: typed five times, deleted five times."],
    product: "diary",
    minutes: "25–35",
    words: [150, 200],
    easyWords: [40, 70],
  },
  {
    id: "materialism",
    gloss: ["Materialismus", "Materialism"],
    who: "Sofia, 16",
    teaser: ["Eine Modemarke bietet Sofia 800 Euro für ein Video. Am selben Abend weint ihre kleine Schwester wegen alter Schuhe.", "A fashion brand offers Sofia 800 euros for one video. The same evening her little sister cries over old trainers."],
    product: "post",
    minutes: "20–30",
    words: [80, 130],
    easyWords: [30, 60],
  },
  {
    id: "addiction",
    gloss: ["Sucht", "Addiction"],
    who: "Emre, 16",
    teaser: ["Sein großer Bruder war sein Held. Jetzt wettet Can jede Nacht – mit Emres Erspartem.", "His big brother used to be his hero. Now Can bets every night – with Emre's savings."],
    product: "letter",
    minutes: "25–35",
    words: [120, 180],
    easyWords: [40, 70],
  },
  {
    id: "democracy",
    gloss: ["Demokratie", "Democracy"],
    who: "Nele, 18",
    teaser: ["Ihr Opa ging 1989 mit einer Kerze durch Leipzig, damit sie wählen kann. Jetzt ist die Wahl verschoben.", "In 1989 her grandfather walked through Leipzig with a candle so she could vote. Now the election is postponed."],
    product: "diary",
    minutes: DEMOCRACY.en.project.minutes,
    words: [200, 250],
    easyWords: [50, 80],
  },
  {
    id: "sports",
    gloss: ["Sport", "Sports"],
    who: "Lina, 15",
    teaser: ["Der Verein will Linas Mädchenteam streichen, um Geld zu sparen. Sie hat drei Minuten, um es zu retten.", "The club wants to cut Lina's girls' team to save money. She has three minutes to save it."],
    product: "speech",
    minutes: "25–35",
    words: [150, 220],
    easyWords: [40, 70],
  },
  {
    id: "adrenalin",
    gloss: ["Adrenalin", "Adrenalin"],
    who: "Malik, 17",
    teaser: ["Zehn Meter. Unten ruft sein kleiner Bruder: „Du hast es versprochen!“ Maliks Beine zittern.", "Ten metres. Below, his little brother shouts: “You promised!” Malik's legs are shaking."],
    product: "story",
    minutes: "25–35",
    words: [150, 220],
    easyWords: [40, 70],
  },
  {
    id: "adventure",
    gloss: ["Abenteuer", "Adventure"],
    who: "Paula, 16",
    teaser: ["Oma Elsa ist 78 und hat noch nie das Meer gesehen. Paula fährt mit ihr im Nachtzug nach Lissabon.", "Grandma Elsa is 78 and has never seen the sea. Paula takes her on a night train to Lisbon."],
    product: "postcard",
    minutes: "20–30",
    words: [80, 130],
    easyWords: [30, 60],
  },
];

/** Das Buch „Democracy“ übernimmt Grundpfeiler und Projekt aus der Lektion der Vorschau. */
const fromLesson = (l: Lesson, rest: Pick<Cooked, "book" | "opener" | "prompt" | "easy" | "challenge">): Cooked => ({
  ...rest,
  word: l.word,
  pantry: FRAGMENT_IDS.map((id) => l.fragments[id]),
  title: l.project.title,
  setting: l.project.setting,
  conditions: l.project.conditions,
  task: l.project.task,
});

const TEXTS: Record<Lang, Record<string, Cooked>> = {
  en: {
    nature: {
      book: "On Nature",
      word: "Nature",
      opener: "Nature is …",
      prompt: "What comes to mind when you think of nature? Places, animals, sounds, smells, feelings – any English word.",
      pantry: ["tree", "forest", "birds", "air", "quiet", "green", "river", "seasons", "protect", "breathe", "wild", "life"],
      title: "A letter for the old oak",
      setting: "Behind the care home where Ida's grandfather lives stands an oak tree that is 200 years old. Every afternoon he sits under it and listens to the birds. Last week the town decided to cut it down for a car park. The town council meets on Friday.",
      conditions: ["Describe the oak and what happens under it.", "Explain what nature gives people like your grandfather.", "Answer one argument for the car park.", "End with one clear request to the council."],
      task: "You are Ida, 15. Write a letter to the town council.",
      easy: {
        setting: "Ida's grandfather lives in a care home. Behind the home is a big old tree. He sits under it every day. Now the town wants to cut it down.",
        conditions: ["Describe the tree.", "Write why your grandfather loves it.", "Ask the town to keep the tree."],
        task: "You are Ida. Write a short letter to the town.",
      },
      challenge: "Weigh the town's need for parking against what would be lost, and propose a compromise.",
    },
    loyalty: {
      book: "On Loyalty",
      word: "Loyalty",
      opener: "Loyalty is …",
      prompt: "What does loyalty mean to you? Think of friends, family, promises and secrets – any English word.",
      pantry: ["friend", "trust", "promise", "secret", "stand by", "betray", "honest", "together", "fair", "choose", "support", "forgive"],
      title: "Typed five times, deleted five times",
      setting: "At break today, Milo, who stutters, got stuck on a word in front of the whole class. Aylin's best friend filmed it. Now it is 9 p.m., the video is in the class chat, and everyone is sending laughing faces. Aylin has typed “That's not funny” five times – and deleted it five times.",
      conditions: ["Describe what happened at break.", "Explain why you still feel loyal to your best friend.", "Write what you owe Milo.", "Decide what you will do tomorrow, and why."],
      task: "You are Aylin, 13. Write tonight's diary entry.",
      easy: {
        setting: "Aylin's best friend films Milo at school. Milo speaks slowly. The video is in the class chat. Everybody laughs. Aylin does not laugh.",
        conditions: ["Write what happens at school.", "Write how Aylin feels about her friend.", "Write what Aylin does tomorrow."],
        task: "You are Aylin. Write in your diary.",
      },
      challenge: "Explain where loyalty ends, with an example from your own life or from history.",
    },
    materialism: {
      book: "On Materialism",
      word: "Materialism",
      opener: "Materialism is …",
      prompt: "What comes to mind when you think of materialism? Things, money, shopping, happiness – any English word.",
      pantry: ["money", "buy", "brand", "things", "need", "want", "happy", "enough", "new", "shopping", "share", "value"],
      title: "Haul or no haul",
      setting: "Sofia, 16, posts shopping videos and has 20,000 followers. Yesterday a fast-fashion brand offered her 800 euros for one more haul. Then her little sister, 9, cried because her classmates laughed at her old trainers. Sofia has to post something tonight.",
      conditions: ["Tell your followers about the offer.", "Describe what happened with your sister.", "Say what things can and cannot give us.", "End with your decision about the money."],
      task: "You are Sofia, 16. Write tonight's post for your followers.",
      easy: {
        setting: "Sofia is 16. She makes shopping videos. A brand wants to pay her a lot of money. Her little sister is sad because her shoes are old.",
        conditions: ["Write about the money.", "Write about your sister.", "Write your answer to the brand."],
        task: "You are Sofia. Write a short post.",
      },
      challenge: "Distinguish between needs and wants, and question whether buying can make anyone happy for long.",
    },
    addiction: {
      book: "On Addiction",
      word: "Addiction",
      opener: "Addiction is …",
      prompt: "What comes to mind when you think of addiction? Habits, feelings, people, help – any English word.",
      pantry: ["habit", "control", "stop", "phone", "gambling", "money", "lie", "help", "alone", "family", "hope", "strength"],
      title: "A letter to my brother",
      setting: "Emre's big brother Can is 20 and used to be his hero. For a year now, Can has been betting online every night. Last month he took the money Emre had saved for a bike and promised to pay it back. He has not. Tonight Can is sitting alone in his room again.",
      conditions: ["Remember one moment when Can was your hero.", "Describe what the betting has changed in your family.", "Tell Can how you feel – without hating him.", "Suggest one step he could take, and offer your help."],
      task: "You are Emre, 16. Write a letter to your brother.",
      easy: {
        setting: "Emre is 16. His big brother Can plays betting games on his phone every night. Can takes Emre's money. Emre is sad and worried.",
        conditions: ["Write what Can does.", "Write how you feel.", "Write how you can help."],
        task: "You are Emre. Write a short letter to Can.",
      },
      challenge: "Explain why addiction is an illness rather than a weakness, and what that means for how a family should react.",
    },
    democracy: fromLesson(DEMOCRACY.en, {
      book: "On Democracy",
      opener: "Democracy is …",
      prompt: "What is democracy? Think of people, rules, rights and power – any English word.",
      easy: {
        setting: "This is a story. In this Germany, there are no free elections. There is only one TV channel. Nele is 18. She wants to vote, but she cannot.",
        conditions: ["Write what Nele cannot do.", "Write how Nele feels.", "Write what Nele wants."],
        task: "You are Nele. Write in your diary about one day.",
      },
      challenge: "Argue which pillar a democracy could least afford to lose, and answer one counter-argument.",
    }),
    sports: {
      book: "On Sports",
      word: "Sports",
      opener: "Sports are …",
      prompt: "What comes to mind when you think of sports? Games, bodies, teams, feelings – any English word.",
      pantry: ["team", "win", "lose", "training", "fair", "body", "healthy", "friends", "goal", "effort", "coach", "together"],
      title: "Don't take our team away",
      setting: "Lina, 15, is the captain of the girls' football team in her small town. For many girls in the team, it is the only place where they feel strong. Now the club wants to stop the girls' team to save money for the men's team. On Monday the members will vote, and Lina may speak for three minutes.",
      conditions: ["Describe what the team means to the girls.", "Explain what sport teaches that school cannot.", "Answer the money argument.", "End with a sentence the members will remember."],
      task: "You are Lina, 15. Write your speech for the club meeting.",
      easy: {
        setting: "Lina is 15. She plays football in a girls' team. The club has little money. Now the club wants to stop the girls' team.",
        conditions: ["Write why you love your team.", "Write what you learn in sport.", "Ask the club to keep the team."],
        task: "You are Lina. Write a short speech.",
      },
      challenge: "Argue whether sport should be judged by results or by what it does for people, and answer one counter-argument.",
    },
    adrenalin: {
      book: "On Adrenalin",
      word: "Adrenalin",
      opener: "Adrenalin is …",
      prompt: "What comes to mind when you think of adrenalin? Body, danger, fear, speed, joy – any English word.",
      pantry: ["heart", "fear", "jump", "fast", "rush", "breath", "danger", "brave", "scream", "high", "shaking", "alive"],
      title: "Ten metres",
      setting: "Malik, 17, has always been afraid of heights. Today at the outdoor pool, his little brother Sami, 8, shouted from below: “You promised!” Now Malik is standing at the edge of the ten-metre tower. The water looks very small. Twenty people are watching, and his legs are shaking.",
      conditions: ["Tell the moment in the present tense, second by second.", "Describe what happens in your body.", "Show what you think while Sami is watching.", "End with the moment you hit the water – or step back."],
      task: "You are Malik, 17. Write the story of these thirty seconds.",
      easy: {
        setting: "Malik is 17. He is on a very high diving tower. His little brother is watching. Malik is afraid. His heart beats fast.",
        conditions: ["Write what Malik sees.", "Write what Malik feels in his body.", "Write: does he jump?"],
        task: "You are Malik. Write a short story.",
      },
      challenge: "Explain why some people look for adrenalin while others avoid it, and connect it to your story.",
    },
    adventure: {
      book: "On Adventure",
      word: "Adventure",
      opener: "Adventure is …",
      prompt: "What comes to mind when you think of adventure? Places, journeys, risks, people – any English word.",
      pantry: ["journey", "train", "unknown", "map", "sea", "night", "lost", "explore", "courage", "freedom", "stranger", "home"],
      title: "A postcard from the end of the line",
      setting: "Paula's grandmother Elsa is 78 and has never seen the sea. This summer, Paula, 16, takes her on a night train from Munich to Lisbon. Halfway, they miss a connection and spend a night in a small town in Spain where nobody speaks German. In the morning, Elsa laughs like a child.",
      conditions: ["Say where you are and how you got there.", "Describe one thing that went wrong.", "Describe your grandmother in one moment.", "Write what adventure means to you now."],
      task: "You are Paula, 16. Write a postcard to your parents.",
      easy: {
        setting: "Paula is 16. She travels with her grandmother Elsa. They take a train to the sea. Elsa is 78. She sees the sea for the first time.",
        conditions: ["Write where you are.", "Write what you see.", "Write how Elsa feels."],
        task: "You are Paula. Write a postcard home.",
      },
      challenge: "Reflect on whether adventure needs danger, or whether doing something for the first time is enough.",
    },
  },
  es: {
    nature: {
      book: "Sobre la naturaleza",
      word: "Naturaleza",
      opener: "La naturaleza es …",
      prompt: "¿Qué te viene a la mente cuando piensas en la naturaleza? Lugares, animales, sonidos, olores, sentimientos – cualquier palabra en español.",
      pantry: ["árbol", "bosque", "pájaros", "aire", "silencio", "verde", "río", "estaciones", "proteger", "respirar", "salvaje", "vida"],
      title: "Carta por el viejo roble",
      setting: "Detrás de la residencia donde vive el abuelo de Ida hay un roble de 200 años. Cada tarde, él se sienta debajo y escucha a los pájaros. La semana pasada, el ayuntamiento decidió talarlo para hacer un aparcamiento. El pleno se reúne el viernes.",
      conditions: ["Describe el roble y lo que pasa debajo de él.", "Explica lo que la naturaleza da a personas como tu abuelo.", "Responde a un argumento a favor del aparcamiento.", "Termina con una petición clara al ayuntamiento."],
      task: "Eres Ida, 15 años. Escribe una carta al ayuntamiento.",
      easy: {
        setting: "El abuelo de Ida vive en una residencia. Detrás hay un árbol grande y viejo. Él se sienta debajo todos los días. Ahora la ciudad quiere cortarlo.",
        conditions: ["Describe el árbol.", "Escribe por qué tu abuelo lo quiere.", "Pide a la ciudad que no corte el árbol."],
        task: "Eres Ida. Escribe una carta corta a la ciudad.",
      },
      challenge: "Sopesa la necesidad de aparcamiento frente a lo que se perdería, y propón un compromiso.",
    },
    loyalty: {
      book: "Sobre la lealtad",
      word: "Lealtad",
      opener: "La lealtad es …",
      prompt: "¿Qué significa para ti la lealtad? Piensa en amigos, familia, promesas y secretos – cualquier palabra en español.",
      pantry: ["amiga", "confianza", "promesa", "secreto", "apoyar", "traicionar", "sincera", "juntas", "justo", "elegir", "defender", "perdonar"],
      title: "Cinco veces escrito, cinco veces borrado",
      setting: "Hoy, en el recreo, Milo, que tartamudea, se ha quedado atascado en una palabra delante de toda la clase. La mejor amiga de Aylin lo ha grabado. Ahora son las nueve de la noche, el vídeo está en el chat de la clase y todos mandan caritas riéndose. Aylin ha escrito «No tiene gracia» cinco veces, y cinco veces lo ha borrado.",
      conditions: ["Describe lo que ha pasado en el recreo.", "Explica por qué todavía te sientes leal a tu mejor amiga.", "Escribe lo que le debes a Milo.", "Decide qué harás mañana, y por qué."],
      task: "Eres Aylin, 13 años. Escribe la entrada de tu diario de esta noche.",
      easy: {
        setting: "La mejor amiga de Aylin graba a Milo en el colegio. Milo habla despacio. El vídeo está en el chat de la clase. Todos se ríen. Aylin no se ríe.",
        conditions: ["Escribe qué pasa en el colegio.", "Escribe qué siente Aylin por su amiga.", "Escribe qué hace Aylin mañana."],
        task: "Eres Aylin. Escribe en tu diario.",
      },
      challenge: "Explica dónde termina la lealtad, con un ejemplo de tu vida o de la historia.",
    },
    materialism: {
      book: "Sobre el materialismo",
      word: "Materialismo",
      opener: "El materialismo es …",
      prompt: "¿Qué te viene a la mente cuando piensas en el materialismo? Cosas, dinero, compras, felicidad – cualquier palabra en español.",
      pantry: ["dinero", "comprar", "marca", "cosas", "necesitar", "querer", "feliz", "suficiente", "nuevo", "compras", "compartir", "valor"],
      title: "¿Haul o no haul?",
      setting: "Sofía, 16 años, sube vídeos de compras y tiene 20 000 seguidores. Ayer, una marca de moda rápida le ofreció 800 euros por un haul más. Luego su hermana pequeña, de 9 años, lloró porque sus compañeros se rieron de sus zapatillas viejas. Sofía tiene que publicar algo esta noche.",
      conditions: ["Cuenta a tus seguidores lo de la oferta.", "Describe lo que pasó con tu hermana.", "Di lo que las cosas pueden darnos y lo que no.", "Termina con tu decisión sobre el dinero."],
      task: "Eres Sofía, 16 años. Escribe la publicación de esta noche para tus seguidores.",
      easy: {
        setting: "Sofía tiene 16 años. Hace vídeos de compras. Una marca quiere pagarle mucho dinero. Su hermana pequeña está triste porque sus zapatos son viejos.",
        conditions: ["Escribe sobre el dinero.", "Escribe sobre tu hermana.", "Escribe tu respuesta a la marca."],
        task: "Eres Sofía. Escribe una publicación corta.",
      },
      challenge: "Distingue entre necesidades y deseos, y cuestiona si comprar puede hacer feliz a alguien por mucho tiempo.",
    },
    addiction: {
      book: "Sobre la adicción",
      word: "Adicción",
      opener: "La adicción es …",
      prompt: "¿Qué te viene a la mente cuando piensas en la adicción? Hábitos, sentimientos, personas, ayuda – cualquier palabra en español.",
      pantry: ["hábito", "control", "parar", "móvil", "apuestas", "dinero", "mentira", "ayuda", "solo", "familia", "esperanza", "fuerza"],
      title: "Carta a mi hermano",
      setting: "Can, el hermano mayor de Emre, tiene 20 años y antes era su héroe. Desde hace un año apuesta en internet todas las noches. El mes pasado cogió el dinero que Emre había ahorrado para una bici y prometió devolverlo. No lo ha hecho. Esta noche Can está otra vez solo en su habitación.",
      conditions: ["Recuerda un momento en que Can era tu héroe.", "Describe lo que las apuestas han cambiado en tu familia.", "Dile a Can cómo te sientes, sin odiarlo.", "Propón un paso que podría dar, y ofrécele tu ayuda."],
      task: "Eres Emre, 16 años. Escribe una carta a tu hermano.",
      easy: {
        setting: "Emre tiene 16 años. Su hermano mayor, Can, juega a apuestas con el móvil todas las noches. Can coge el dinero de Emre. Emre está triste y preocupado.",
        conditions: ["Escribe qué hace Can.", "Escribe cómo te sientes.", "Escribe cómo puedes ayudar."],
        task: "Eres Emre. Escribe una carta corta a Can.",
      },
      challenge: "Explica por qué la adicción es una enfermedad y no una debilidad, y qué significa eso para la reacción de una familia.",
    },
    democracy: fromLesson(DEMOCRACY.es, {
      book: "Sobre la democracia",
      opener: "La democracia es …",
      prompt: "¿Qué es la democracia? Piensa en personas, reglas, derechos y poder – cualquier palabra en español.",
      easy: {
        setting: "Esto es una historia. En esta Alemania no hay elecciones libres. Solo hay un canal de televisión. Nele tiene 18 años. Quiere votar, pero no puede.",
        conditions: ["Escribe qué no puede hacer Nele.", "Escribe cómo se siente Nele.", "Escribe qué quiere Nele."],
        task: "Eres Nele. Escribe en tu diario sobre un día.",
      },
      challenge: "Argumenta qué pilar podría permitirse perder menos una democracia, y responde a un contraargumento.",
    }),
    sports: {
      book: "Sobre el deporte",
      word: "Deporte",
      opener: "El deporte es …",
      prompt: "¿Qué te viene a la mente cuando piensas en el deporte? Juegos, cuerpo, equipos, sentimientos – cualquier palabra en español.",
      pantry: ["equipo", "ganar", "perder", "entrenar", "justo", "cuerpo", "sano", "amigas", "gol", "esfuerzo", "entrenadora", "juntas"],
      title: "No nos quitéis el equipo",
      setting: "Lina, 15 años, es la capitana del equipo de fútbol femenino de su pueblo. Para muchas chicas del equipo, es el único lugar donde se sienten fuertes. Ahora el club quiere cerrar el equipo femenino para ahorrar dinero para el equipo masculino. El lunes votan los socios, y Lina puede hablar tres minutos.",
      conditions: ["Describe lo que el equipo significa para las chicas.", "Explica lo que el deporte enseña y la escuela no.", "Responde al argumento del dinero.", "Termina con una frase que los socios recuerden."],
      task: "Eres Lina, 15 años. Escribe tu discurso para la reunión del club.",
      easy: {
        setting: "Lina tiene 15 años. Juega al fútbol en un equipo de chicas. El club tiene poco dinero. Ahora el club quiere cerrar el equipo de chicas.",
        conditions: ["Escribe por qué quieres a tu equipo.", "Escribe qué aprendes en el deporte.", "Pide al club que no cierre el equipo."],
        task: "Eres Lina. Escribe un discurso corto.",
      },
      challenge: "Argumenta si el deporte debe juzgarse por los resultados o por lo que hace por las personas, y responde a un contraargumento.",
    },
    adrenalin: {
      book: "Sobre la adrenalina",
      word: "Adrenalina",
      opener: "La adrenalina es …",
      prompt: "¿Qué te viene a la mente cuando piensas en la adrenalina? Cuerpo, peligro, miedo, velocidad, alegría – cualquier palabra en español.",
      pantry: ["corazón", "miedo", "saltar", "rápido", "subidón", "respirar", "peligro", "valiente", "gritar", "alto", "temblar", "vivo"],
      title: "Diez metros",
      setting: "Malik, 17 años, siempre ha tenido miedo a las alturas. Hoy, en la piscina, su hermano pequeño Sami, de 8 años, le ha gritado desde abajo: «¡Me lo prometiste!». Ahora Malik está en el borde del trampolín de diez metros. El agua parece muy pequeña. Veinte personas miran, y le tiemblan las piernas.",
      conditions: ["Cuenta el momento en presente, segundo a segundo.", "Describe lo que pasa en tu cuerpo.", "Muestra lo que piensas mientras Sami mira.", "Termina con el momento en que tocas el agua – o das un paso atrás."],
      task: "Eres Malik, 17 años. Escribe la historia de estos treinta segundos.",
      easy: {
        setting: "Malik tiene 17 años. Está en un trampolín muy alto. Su hermano pequeño mira. Malik tiene miedo. Su corazón late rápido.",
        conditions: ["Escribe qué ve Malik.", "Escribe qué siente Malik en el cuerpo.", "Escribe: ¿salta o no?"],
        task: "Eres Malik. Escribe una historia corta.",
      },
      challenge: "Explica por qué algunas personas buscan la adrenalina y otras la evitan, y relaciónalo con tu historia.",
    },
    adventure: {
      book: "Sobre la aventura",
      word: "Aventura",
      opener: "La aventura es …",
      prompt: "¿Qué te viene a la mente cuando piensas en la aventura? Lugares, viajes, riesgos, personas – cualquier palabra en español.",
      pantry: ["viaje", "tren", "desconocido", "mapa", "mar", "noche", "perdidas", "explorar", "valor", "libertad", "extraños", "casa"],
      title: "Postal desde el final de la vía",
      setting: "Elsa, la abuela de Paula, tiene 78 años y nunca ha visto el mar. Este verano, Paula, de 16, la lleva en un tren nocturno de Múnich a Lisboa. A mitad de camino pierden un enlace y pasan la noche en un pueblo de España donde nadie habla alemán. Por la mañana, Elsa se ríe como una niña.",
      conditions: ["Di dónde estás y cómo has llegado.", "Describe una cosa que salió mal.", "Describe a tu abuela en un momento.", "Escribe qué significa ahora para ti la aventura."],
      task: "Eres Paula, 16 años. Escribe una postal a tus padres.",
      easy: {
        setting: "Paula tiene 16 años. Viaja con su abuela Elsa. Van en tren al mar. Elsa tiene 78 años. Ve el mar por primera vez.",
        conditions: ["Escribe dónde estás.", "Escribe qué ves.", "Escribe cómo se siente Elsa."],
        task: "Eres Paula. Escribe una postal a casa.",
      },
      challenge: "Reflexiona sobre si la aventura necesita peligro o si basta con hacer algo por primera vez.",
    },
  },
  fr: {
    nature: {
      book: "De la nature",
      word: "Nature",
      opener: "La nature, c’est …",
      prompt: "À quoi penses-tu quand tu penses à la nature ? Des lieux, des animaux, des bruits, des odeurs, des sentiments – n’importe quel mot en français.",
      pantry: ["arbre", "forêt", "oiseaux", "air", "silence", "vert", "rivière", "saisons", "protéger", "respirer", "sauvage", "vie"],
      title: "Lettre pour le vieux chêne",
      setting: "Derrière la maison de retraite où vit le grand-père d’Ida se dresse un chêne de 200 ans. Chaque après-midi, il s’assoit dessous et écoute les oiseaux. La semaine dernière, la mairie a décidé de l’abattre pour construire un parking. Le conseil municipal se réunit vendredi.",
      conditions: ["Décris le chêne et ce qui se passe sous ses branches.", "Explique ce que la nature apporte à des gens comme ton grand-père.", "Réponds à un argument en faveur du parking.", "Termine par une demande claire au conseil."],
      task: "Tu es Ida, 15 ans. Écris une lettre au conseil municipal.",
      easy: {
        setting: "Le grand-père d’Ida vit dans une maison de retraite. Derrière, il y a un grand et vieil arbre. Il s’assoit dessous tous les jours. Maintenant, la ville veut le couper.",
        conditions: ["Décris l’arbre.", "Écris pourquoi ton grand-père l’aime.", "Demande à la ville de garder l’arbre."],
        task: "Tu es Ida. Écris une petite lettre à la ville.",
      },
      challenge: "Mets en balance le besoin de places de parking et ce qui serait perdu, et propose un compromis.",
    },
    loyalty: {
      book: "De la loyauté",
      word: "Loyauté",
      opener: "La loyauté, c’est …",
      prompt: "Que veut dire la loyauté pour toi ? Pense aux amis, à la famille, aux promesses et aux secrets – n’importe quel mot en français.",
      pantry: ["amie", "confiance", "promesse", "secret", "soutenir", "trahir", "honnête", "ensemble", "juste", "choisir", "défendre", "pardonner"],
      title: "Écrit cinq fois, effacé cinq fois",
      setting: "Aujourd’hui, à la récré, Milo, qui bégaie, est resté bloqué sur un mot devant toute la classe. La meilleure amie d’Aylin a filmé la scène. Il est maintenant neuf heures du soir, la vidéo est dans le groupe de la classe et tout le monde envoie des émojis qui rient. Aylin a écrit « Ce n’est pas drôle » cinq fois, et cinq fois elle l’a effacé.",
      conditions: ["Décris ce qui s’est passé à la récré.", "Explique pourquoi tu te sens encore loyale envers ta meilleure amie.", "Écris ce que tu dois à Milo.", "Décide ce que tu feras demain, et pourquoi."],
      task: "Tu es Aylin, 13 ans. Écris la page de ton journal de ce soir.",
      easy: {
        setting: "La meilleure amie d’Aylin filme Milo à l’école. Milo parle lentement. La vidéo est dans le groupe de la classe. Tout le monde rit. Aylin ne rit pas.",
        conditions: ["Écris ce qui se passe à l’école.", "Écris ce que ressent Aylin pour son amie.", "Écris ce que fait Aylin demain."],
        task: "Tu es Aylin. Écris dans ton journal.",
      },
      challenge: "Explique où s’arrête la loyauté, avec un exemple de ta vie ou de l’histoire.",
    },
    materialism: {
      book: "Du matérialisme",
      word: "Matérialisme",
      opener: "Le matérialisme, c’est …",
      prompt: "À quoi penses-tu quand tu penses au matérialisme ? Des objets, l’argent, les achats, le bonheur – n’importe quel mot en français.",
      pantry: ["argent", "acheter", "marque", "objets", "besoin", "envie", "heureux", "assez", "neuf", "shopping", "partager", "valeur"],
      title: "Haul ou pas haul ?",
      setting: "Sofia, 16 ans, publie des vidéos de shopping et compte 20 000 abonnés. Hier, une marque de fast fashion lui a proposé 800 euros pour un haul de plus. Puis sa petite sœur de 9 ans a pleuré parce que ses camarades se sont moqués de ses vieilles baskets. Sofia doit publier quelque chose ce soir.",
      conditions: ["Parle de l’offre à tes abonnés.", "Décris ce qui s’est passé avec ta sœur.", "Dis ce que les objets peuvent nous donner, et ce qu’ils ne peuvent pas nous donner.", "Termine par ta décision sur l’argent."],
      task: "Tu es Sofia, 16 ans. Écris la publication de ce soir pour tes abonnés.",
      easy: {
        setting: "Sofia a 16 ans. Elle fait des vidéos de shopping. Une marque veut lui donner beaucoup d’argent. Sa petite sœur est triste parce que ses chaussures sont vieilles.",
        conditions: ["Écris sur l’argent.", "Écris sur ta sœur.", "Écris ta réponse à la marque."],
        task: "Tu es Sofia. Écris une courte publication.",
      },
      challenge: "Distingue les besoins des envies, et demande-toi si acheter peut rendre heureux longtemps.",
    },
    addiction: {
      book: "De l’addiction",
      word: "Addiction",
      opener: "L’addiction, c’est …",
      prompt: "À quoi penses-tu quand tu penses à l’addiction ? Des habitudes, des sentiments, des personnes, de l’aide – n’importe quel mot en français.",
      pantry: ["habitude", "contrôle", "arrêter", "portable", "paris", "argent", "mensonge", "aide", "seul", "famille", "espoir", "force"],
      title: "Lettre à mon frère",
      setting: "Can, le grand frère d’Emre, a 20 ans et c’était son héros. Depuis un an, il parie en ligne tous les soirs. Le mois dernier, il a pris l’argent qu’Emre avait économisé pour un vélo et a promis de le rendre. Il ne l’a pas fait. Ce soir, Can est encore seul dans sa chambre.",
      conditions: ["Rappelle un moment où Can était ton héros.", "Décris ce que les paris ont changé dans ta famille.", "Dis à Can ce que tu ressens, sans le détester.", "Propose-lui une première étape, et offre-lui ton aide."],
      task: "Tu es Emre, 16 ans. Écris une lettre à ton frère.",
      easy: {
        setting: "Emre a 16 ans. Son grand frère Can fait des paris sur son portable tous les soirs. Can prend l’argent d’Emre. Emre est triste et inquiet.",
        conditions: ["Écris ce que fait Can.", "Écris ce que tu ressens.", "Écris comment tu peux aider."],
        task: "Tu es Emre. Écris une petite lettre à Can.",
      },
      challenge: "Explique pourquoi l’addiction est une maladie et non une faiblesse, et ce que cela change pour la réaction d’une famille.",
    },
    democracy: fromLesson(DEMOCRACY.fr, {
      book: "De la démocratie",
      opener: "La démocratie, c’est …",
      prompt: "Qu’est-ce que la démocratie ? Pense aux gens, aux règles, aux droits et au pouvoir – n’importe quel mot en français.",
      easy: {
        setting: "C’est une histoire. Dans cette Allemagne, il n’y a pas d’élections libres. Il y a une seule chaîne de télévision. Nele a 18 ans. Elle veut voter, mais elle ne peut pas.",
        conditions: ["Écris ce que Nele ne peut pas faire.", "Écris ce que ressent Nele.", "Écris ce que veut Nele."],
        task: "Tu es Nele. Écris dans ton journal sur une journée.",
      },
      challenge: "Défends le pilier qu’une démocratie peut le moins se permettre de perdre, et réponds à un contre-argument.",
    }),
    sports: {
      book: "Du sport",
      word: "Sport",
      opener: "Le sport, c’est …",
      prompt: "À quoi penses-tu quand tu penses au sport ? Des jeux, le corps, les équipes, des sentiments – n’importe quel mot en français.",
      pantry: ["équipe", "gagner", "perdre", "entraînement", "juste", "corps", "santé", "amies", "but", "effort", "entraîneuse", "ensemble"],
      title: "Ne nous enlevez pas notre équipe",
      setting: "Lina, 15 ans, est capitaine de l’équipe de football féminine de sa petite ville. Pour beaucoup de filles de l’équipe, c’est le seul endroit où elles se sentent fortes. Maintenant, le club veut supprimer l’équipe féminine pour économiser de l’argent pour l’équipe masculine. Lundi, les membres votent, et Lina peut parler trois minutes.",
      conditions: ["Décris ce que l’équipe représente pour les filles.", "Explique ce que le sport apprend et que l’école n’apprend pas.", "Réponds à l’argument de l’argent.", "Termine par une phrase que les membres retiendront."],
      task: "Tu es Lina, 15 ans. Écris ton discours pour l’assemblée du club.",
      easy: {
        setting: "Lina a 15 ans. Elle joue au football dans une équipe de filles. Le club a peu d’argent. Maintenant, le club veut arrêter l’équipe des filles.",
        conditions: ["Écris pourquoi tu aimes ton équipe.", "Écris ce que tu apprends dans le sport.", "Demande au club de garder l’équipe."],
        task: "Tu es Lina. Écris un petit discours.",
      },
      challenge: "Défends l’idée que le sport doit être jugé sur ses résultats ou sur ce qu’il apporte aux gens, et réponds à un contre-argument.",
    },
    adrenalin: {
      book: "De l’adrénaline",
      word: "Adrénaline",
      opener: "L’adrénaline, c’est …",
      prompt: "À quoi penses-tu quand tu penses à l’adrénaline ? Le corps, le danger, la peur, la vitesse, la joie – n’importe quel mot en français.",
      pantry: ["cœur", "peur", "sauter", "vite", "frisson", "respirer", "danger", "courageux", "crier", "haut", "trembler", "vivant"],
      title: "Dix mètres",
      setting: "Malik, 17 ans, a toujours eu peur du vide. Aujourd’hui, à la piscine, son petit frère Sami, 8 ans, lui a crié d’en bas : « Tu as promis ! » Maintenant, Malik est au bord du plongeoir de dix mètres. L’eau paraît toute petite. Vingt personnes regardent, et ses jambes tremblent.",
      conditions: ["Raconte le moment au présent, seconde par seconde.", "Décris ce qui se passe dans ton corps.", "Montre ce que tu penses pendant que Sami regarde.", "Termine par le moment où tu touches l’eau – ou où tu recules."],
      task: "Tu es Malik, 17 ans. Écris l’histoire de ces trente secondes.",
      easy: {
        setting: "Malik a 17 ans. Il est sur un plongeoir très haut. Son petit frère regarde. Malik a peur. Son cœur bat vite.",
        conditions: ["Écris ce que voit Malik.", "Écris ce que Malik ressent dans son corps.", "Écris : est-ce qu’il saute ?"],
        task: "Tu es Malik. Écris une petite histoire.",
      },
      challenge: "Explique pourquoi certaines personnes cherchent l’adrénaline et d’autres l’évitent, et fais le lien avec ton histoire.",
    },
    adventure: {
      book: "De l’aventure",
      word: "Aventure",
      opener: "L’aventure, c’est …",
      prompt: "À quoi penses-tu quand tu penses à l’aventure ? Des lieux, des voyages, des risques, des gens – n’importe quel mot en français.",
      pantry: ["voyage", "train", "inconnu", "carte", "mer", "nuit", "perdues", "explorer", "courage", "liberté", "étrangers", "maison"],
      title: "Carte postale du bout de la ligne",
      setting: "Elsa, la grand-mère de Paula, a 78 ans et n’a jamais vu la mer. Cet été, Paula, 16 ans, l’emmène en train de nuit de Munich à Lisbonne. À mi-chemin, elles ratent une correspondance et passent la nuit dans un village d’Espagne où personne ne parle allemand. Le matin, Elsa rit comme une enfant.",
      conditions: ["Dis où tu es et comment tu es arrivée.", "Décris une chose qui a mal tourné.", "Décris ta grand-mère dans un moment.", "Écris ce que l’aventure veut dire pour toi maintenant."],
      task: "Tu es Paula, 16 ans. Écris une carte postale à tes parents.",
      easy: {
        setting: "Paula a 16 ans. Elle voyage avec sa grand-mère Elsa. Elles prennent le train pour aller à la mer. Elsa a 78 ans. Elle voit la mer pour la première fois.",
        conditions: ["Écris où tu es.", "Écris ce que tu vois.", "Écris ce que ressent Elsa."],
        task: "Tu es Paula. Écris une carte postale à la maison.",
      },
      challenge: "Demande-toi si l’aventure a besoin de danger, ou s’il suffit de faire quelque chose pour la première fois.",
    },
  },
};

const more = ([a, b]: [number, number]): [number, number] => [Math.round((a * 1.4) / 10) * 10, Math.round((b * 1.4) / 10) * 10];

function build(b: Base, c: Cooked, lang: Lang, mode: Mode): Dish {
  const ty = lang === "fr" ? frTypo : (s: string) => s;
  const setting = mode === "easy" ? c.easy.setting : c.setting;
  const conditions = mode === "easy" ? c.easy.conditions : mode === "hard" ? [...c.conditions, c.challenge] : c.conditions;
  const task = mode === "easy" ? c.easy.task : c.task;
  const words = mode === "easy" ? b.easyWords : mode === "hard" ? more(b.words) : b.words;
  return {
    id: b.id,
    lang,
    book: c.book,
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
