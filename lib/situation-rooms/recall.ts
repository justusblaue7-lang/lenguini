/**
 * Active-Recall-Fragen der Situation Rooms: je Raum vier Fragen, die das Projekt aus dem
 * Gedächtnis zurückholen – keine Wiederholung von Vokabeln, sondern Denkanstöße, die man in der
 * Zielsprache und in eigenen Worten beantwortet. Sie stehen zusammen mit den angeklickten und
 * notierten Wörtern im Fragenkatalog des Raums (components/situation-rooms/RecallPanel.tsx).
 * `words` sind Hilfswörter aus dem Raum, die beim Aufdecken erscheinen.
 */
import type { RoomId } from "./rooms";
import type { TargetLang, VocabKey } from "./vocab";

export type RecallQuestion = Record<TargetLang, string> & { words: VocabKey[] };

export const RECALL: Record<RoomId, RecallQuestion[]> = {
  job: [
    {
      de: "In welchen Situationen bist du wirklich in deinem Element – und woran merkst du das?",
      en: "In which situations are you really in your element – and how do you notice it?",
      es: "¿En qué situaciones estás realmente en tu elemento y cómo lo notas?",
      fr: "Dans quelles situations es-tu vraiment dans ton élément, et à quoi le remarques-tu ?",
      words: ["book", "notebook"],
    },
    {
      de: "Was macht einen Job für dich spannend, und welche deiner Stärken passt dazu?",
      en: "What makes a job exciting for you, and which of your strengths fits it?",
      es: "¿Qué hace que un trabajo sea emocionante para ti y cuál de tus puntos fuertes encaja con él?",
      fr: "Qu’est-ce qui rend un métier passionnant pour toi, et laquelle de tes forces y correspond ?",
      words: ["pinboard", "document"],
    },
    {
      de: "Von welcher Erfahrung aus der Arbeitswelt würdest du im Gespräch erzählen – und was hast du dabei gelernt?",
      en: "Which experience from the world of work would you talk about in an interview – and what did it teach you?",
      es: "¿De qué experiencia laboral hablarías en una entrevista y qué aprendiste de ella?",
      fr: "De quelle expérience professionnelle parlerais-tu lors d’un entretien, et qu’est-ce qu’elle t’a appris ?",
      words: ["cv", "letter"],
    },
    {
      de: "Wie überzeugst du jemanden in einer Minute davon, dass du für deinen Traumjob die richtige Person bist?",
      en: "How would you convince someone in one minute that you are the right person for your dream job?",
      es: "¿Cómo convencerías a alguien en un minuto de que eres la persona adecuada para el trabajo de tus sueños?",
      fr: "Comment convaincrais-tu quelqu’un en une minute que tu es la bonne personne pour le métier de tes rêves ?",
      words: ["armchair", "desk"],
    },
  ],
  frieden: [
    {
      de: "Welches Interesse steckt hinter den Forderungen der drei Parteien – Tennishalle, Kunstrasenplatz und Park?",
      en: "What interest lies behind the demands of the three parties – the tennis centre, the artificial pitch and the park?",
      es: "¿Qué interés hay detrás de las demandas de los tres partidos: el centro de tenis, el campo de césped artificial y el parque?",
      fr: "Quel intérêt se cache derrière les revendications des trois partis : la halle de tennis, le terrain synthétique et le parc ?",
      words: ["poster", "map"],
    },
    {
      de: "Warum ist eine Mehrheitsentscheidung allein nicht immer fair für alle?",
      en: "Why is a majority vote alone not always fair to everyone?",
      es: "¿Por qué una votación por mayoría no siempre es justa para todos?",
      fr: "Pourquoi un vote à la majorité n’est-il pas toujours juste pour tout le monde ?",
      words: ["roundTable", "flag"],
    },
    {
      de: "Wie könnte ein Kompromiss aussehen, bei dem jede Partei etwas gewinnt?",
      en: "What could a compromise look like in which every party gains something?",
      es: "¿Cómo podría ser un compromiso en el que cada partido gane algo?",
      fr: "À quoi pourrait ressembler un compromis où chaque parti gagne quelque chose ?",
      words: ["treaty", "pen"],
    },
    {
      de: "Was passiert, wenn Parteien nicht mehr miteinander verhandeln?",
      en: "What happens when parties stop negotiating with each other?",
      es: "¿Qué ocurre cuando los partidos dejan de negociar entre sí?",
      fr: "Que se passe-t-il quand les partis arrêtent de négocier entre eux ?",
      words: ["hourglass", "conferenceTable"],
    },
  ],
  zukunft: [
    {
      de: "Welche drei Dinge stören dich in deiner eigenen Stadt am meisten – und warum?",
      en: "Which three things bother you most in your own city – and why?",
      es: "¿Qué tres cosas te molestan más de tu propia ciudad y por qué?",
      fr: "Quelles sont les trois choses qui te dérangent le plus dans ta ville, et pourquoi ?",
      words: ["street", "car"],
    },
    {
      de: "Was braucht eine Stadt, damit Menschen gut zusammenleben?",
      en: "What does a city need so that people live well together?",
      es: "¿Qué necesita una ciudad para que la gente conviva bien?",
      fr: "De quoi une ville a-t-elle besoin pour que les gens vivent bien ensemble ?",
      words: ["park", "school", "tram"],
    },
    {
      de: "Was passiert in einer Stadt ohne Grünflächen, wenn eine Hitzewelle kommt?",
      en: "What happens in a city without green spaces when a heatwave hits?",
      es: "¿Qué pasa en una ciudad sin zonas verdes cuando llega una ola de calor?",
      fr: "Que se passe-t-il dans une ville sans espaces verts quand arrive une canicule ?",
      words: ["tree", "greenWall"],
    },
    {
      de: "Wie sieht ein Morgen in Lengione im Jahr 2050 aus – was hörst, siehst und riechst du?",
      en: "What is a morning in Lengione like in 2050 – what do you hear, see and smell?",
      es: "¿Cómo es una mañana en Lengione en 2050? ¿Qué oyes, ves y hueles?",
      fr: "À quoi ressemble un matin à Lengione en 2050 ? Qu’entends-tu, que vois-tu, que sens-tu ?",
      words: ["telescope", "windTurbine", "solarPanel"],
    },
  ],
  bestseller: [
    {
      de: "Wer ist die Hauptfigur deiner Geschichte – und was wünscht sie sich am meisten?",
      en: "Who is the main character of your story – and what do they want most?",
      es: "¿Quién es el personaje principal de tu historia y qué es lo que más desea?",
      fr: "Qui est le personnage principal de ton histoire, et que désire-t-il le plus ?",
      words: ["letter", "manuscript"],
    },
    {
      de: "Was liegt in der verschlossenen Truhe – und wie verändert es deine Geschichte?",
      en: "What is inside the locked chest – and how does it change your story?",
      es: "¿Qué hay dentro del baúl cerrado y cómo cambia tu historia?",
      fr: "Qu’y a-t-il dans le coffre fermé à clé, et comment cela change-t-il ton histoire ?",
      words: ["chest", "key"],
    },
    {
      de: "Beschreibe die Nacht vor dem runden Fenster mit drei verschiedenen Sinnen.",
      en: "Describe the night outside the round window using three different senses.",
      es: "Describe la noche que se ve por la ventana redonda con tres sentidos distintos.",
      fr: "Décris la nuit derrière la fenêtre ronde avec trois sens différents.",
      words: ["roundWindow", "candle"],
    },
    {
      de: "Welche Wendung würde deine Leserinnen und Leser am meisten überraschen?",
      en: "Which twist would surprise your readers most?",
      es: "¿Qué giro sorprendería más a tus lectores?",
      fr: "Quel rebondissement surprendrait le plus tes lecteurs ?",
      words: ["ideaCards", "raven"],
    },
  ],
  studio: [
    {
      de: "Worum geht es in deiner Serie – in einem einzigen Satz?",
      en: "What is your series about – in a single sentence?",
      es: "¿De qué trata tu serie, en una sola frase?",
      fr: "De quoi parle ta série, en une seule phrase ?",
      words: ["script", "storyboard"],
    },
    {
      de: "Woran glaubt deine Hauptfigur – und wovor hat sie Angst?",
      en: "What does your protagonist believe in – and what are they afraid of?",
      es: "¿En qué cree tu protagonista y a qué le tiene miedo?",
      fr: "En quoi croit ton personnage principal, et de quoi a-t-il peur ?",
      words: ["costume", "makeupMirror"],
    },
    {
      de: "Wo wird die erste Folge gedreht, und warum genau dort?",
      en: "Where is the first episode filmed, and why exactly there?",
      es: "¿Dónde se rueda el primer episodio y por qué justo allí?",
      fr: "Où tourne-t-on le premier épisode, et pourquoi exactement là ?",
      words: ["set", "camera"],
    },
    {
      de: "Wie beginnt die erste Szene – und wer sagt den ersten Satz?",
      en: "How does the first scene begin – and who says the first line?",
      es: "¿Cómo empieza la primera escena y quién dice la primera frase?",
      fr: "Comment commence la première scène, et qui prononce la première réplique ?",
      words: ["clapperboard", "microphone"],
    },
  ],
  business: [
    {
      de: "Was fehlt dir im Alltag – und wer hat dasselbe Problem?",
      en: "What is missing in your everyday life – and who else has the same problem?",
      es: "¿Qué te falta en el día a día y quién más tiene el mismo problema?",
      fr: "Qu’est-ce qui te manque au quotidien, et qui d’autre a le même problème ?",
      words: ["stickyNote", "whiteboard"],
    },
    {
      de: "Welchen Alltagsgegenstand würdest du zerlegen, und was könntest du aus seinen Teilen bauen?",
      en: "Which everyday object would you take apart, and what could you build from its parts?",
      es: "¿Qué objeto cotidiano desmontarías y qué podrías construir con sus piezas?",
      fr: "Quel objet du quotidien démonterais-tu, et que pourrais-tu construire avec ses pièces ?",
      words: ["parts", "tools"],
    },
    {
      de: "Wer würde dein Produkt kaufen, und welcher Preis ist fair?",
      en: "Who would buy your product, and what is a fair price?",
      es: "¿Quién compraría tu producto y cuál es un precio justo?",
      fr: "Qui achèterait ton produit, et quel est un prix juste ?",
      words: ["priceTag", "prototype"],
    },
    {
      de: "Wie überzeugst du eine skeptische Kundin oder einen skeptischen Kunden am Marktstand?",
      en: "How would you win over a sceptical customer at the market stall?",
      es: "¿Cómo convencerías a un cliente escéptico en el puesto del mercado?",
      fr: "Comment convaincrais-tu un client sceptique devant l’étal du marché ?",
      words: ["marketStall", "till"],
    },
  ],
};
