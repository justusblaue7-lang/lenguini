/**
 * Situation Rooms – Inhalte. Ein Situation Room verbindet räumliches und situatives Denken mit
 * einem Projekt, das der lernenden Person etwas bedeutet. Keine Aufgabe ist vorgegeben: `tasks` ist der
 * Aufgabenpool des Raums, im Raum unter „Projekte“ nach Operatoren gelistet (operatoren.ts); `spot` nennt
 * das Objekt mit Material dazu. Lenguini, der Tiger, begrüßt und gibt zu jeder Aufgabe einen Tipp (`hint`).
 *
 * Reine Daten ohne three.js: die Seite liest sie für die Raumwahl, die 3D-Engine (engine/)
 * platziert die Spots über dieselben IDs.
 */
import type { VocabKey } from "./vocab";
import type { OperatorId } from "./operatoren";

export type RoomId = "job" | "frieden" | "zukunft" | "bestseller" | "studio" | "business";
/** Text auf Deutsch und Englisch; Aufgaben aus dem Pool bringen Spanisch und Französisch gleich mit */
export type L = { de: string; en: string; es?: string; fr?: string };

export interface RoomSpot {
  id: string;
  title: L;
  /** Was man am Objekt findet – Material für die Aufgabe. */
  text: L;
  vocab: VocabKey;
}

/**
 * Womit eine Aufgabe im Projektmodus bearbeitet wird (links im Splitview, rechts stehen immer
 * Schreiben und Sprechen): der begehbare Raum, das Modell des Raums (im Politik-Bankett das
 * Stadtparlament) oder das Whiteboard.
 */
export type Medium = "raum" | "modell" | "whiteboard";

export interface RoomTask {
  id: string;
  /** leer = ohne Titel (die Aufgaben im Pool stehen unter ihrem Operator) */
  title: L;
  body: L;
  /** Gegenstand mit Material dazu (fehlt bei Aufgaben, die den Raum als Ganzes nutzen) */
  spot?: string;
  /** Tipp von Lenguini (leer = keiner) */
  hint: L;
  /** KMK-Operator (operatoren.ts) */
  operator?: OperatorId;
  /** Bearbeitungsmedium im Projektmodus (ohne Angabe: das Modell, wenn die Aufgabe an ihm hängt, sonst der Raum) */
  medium?: Medium;
}

const LEER: L = { de: "", en: "" };

/** Beispielprojekt: ohne Titel und Tipp, ID aus Operator und Nummer (wie in der Textetabelle) */
const bsp = (operator: OperatorId, n: number, medium: Medium, body: L): RoomTask => ({ id: `${operator}-${n}`, operator, medium, title: LEER, body, hint: LEER });

/**
 * Beispielprojekte je Raum (öffentlich): vier Aufgaben aus der Textetabelle, von Justus geschrieben
 * (Stand 2026-12-26), mindestens zwei davon mit dem Werkzeug des Raums (Medium „modell“). Ohne
 * Titel und Tipp: Sie stehen unter ihrem Operator. Keine Aufgabe hängt an einem Gegenstand.
 * ES/FR stehen direkt an der Aufgabe.
 */
const BEISPIELE: Record<RoomId, RoomTask[]> = {
  job: [
    bsp("nennen", 1, "modell", { de: "Nenne drei Berufsfelder, die du interessant findest.", en: "Name three career fields that you find interesting.", es: "Nombra tres campos profesionales que te parezcan interesantes.", fr: "Nomme trois domaines professionnels que tu trouves intéressants." }),
    bsp("analysieren", 1, "modell", { de: "Öffne den Berufskompass und analysiere zwei Berufe deiner Wahl hinsichtlich deiner eigenen Erfahrungen.", en: "Open the Career Compass and analyse two jobs of your choice in terms of your own experiences.", es: "Abre la Brújula de profesiones y analiza dos profesiones que elijas en relación con tus propias experiencias.", fr: "Ouvre la Boussole des métiers et analyse deux métiers de ton choix au regard de tes propres expériences." }),
    bsp("erklaeren", 1, "raum", { de: "Erkläre in Form eines Kurztextes, was dich an einem bestimmten Beruf fasziniert.", en: "In a short text, explain what fascinates you about a particular job.", es: "Explica en un texto breve qué te fascina de una profesión concreta.", fr: "Explique dans un court texte ce qui te fascine dans un métier précis." }),
    bsp("entwickeln", 1, "whiteboard", { de: "Wenn du bestimmte Berufe kombinieren könntest, welche wären es? Entwickle einen neuen Beruf und visualisiere in einer Mindmap die Einsatzgebiete und den Berufsalltag.", en: "If you could combine certain jobs, which would they be? Develop a new job and use a mind map to show where it is used and what a working day looks like.", es: "Si pudieras combinar ciertas profesiones, ¿cuáles serían? Desarrolla una profesión nueva y representa en un mapa mental sus campos de aplicación y su día a día.", fr: "Si tu pouvais combiner certains métiers, lesquels choisirais-tu ? Développe un nouveau métier et représente dans une carte mentale ses domaines d’activité et son quotidien." }),
  ],
  frieden: [
    bsp("wiedergeben", 1, "modell", { de: "Öffne das Stadtparlament und gib wieder, wie die Sitzverteilung in Lengiones Stadtparlament zu Anfang der Legislaturperiode aussieht.", en: "Open the city council and restate how the seats in Lengione’s city council are distributed at the start of the term.", es: "Abre el pleno municipal y explica con tus palabras cómo se reparten los escaños del pleno municipal de Lengione al comienzo de la legislatura.", fr: "Ouvre le conseil municipal et restitue la répartition des sièges au conseil municipal de Lengione au début de la mandature." }),
    bsp("analysieren", 1, "modell", { de: "Analysiere unter Berücksichtigung der Anträge der Lenguini-Partei, in welchen Stadtteilen die Wahrscheinlichkeit für ein gesteigertes Wahlergebnis hoch ist.", en: "Taking the Lenguini Party’s motions into account, analyse in which districts it is likely to improve its election result.", es: "Teniendo en cuenta las mociones del Partido Lenguini, analiza en qué barrios es probable que mejore su resultado electoral.", fr: "En tenant compte des motions du Parti Lenguini, analyse dans quels quartiers il a de bonnes chances d’améliorer son résultat électoral." }),
    bsp("interpretieren", 1, "modell", { de: "Interpretiere das Wahlergebnis nach der 1. Legislaturperiode. Was hat zum Erfolg oder Misserfolg der Lenguini-Partei beigetragen? Was könnte man in der 2. Legislaturperiode ändern?", en: "Interpret the election result after the first term. What contributed to the Lenguini Party’s success or failure? What could be changed in the second term?", es: "Interpreta el resultado electoral tras la primera legislatura. ¿Qué contribuyó al éxito o al fracaso del Partido Lenguini? ¿Qué se podría cambiar en la segunda legislatura?", fr: "Interprète le résultat de l’élection après la première mandature. Qu’est-ce qui a contribué au succès ou à l’échec du Parti Lenguini ? Que pourrait-on changer pendant la deuxième mandature ?" }),
    bsp("gestalten", 1, "raum", { de: "Verlasse das Stadtparlament und widme dich dem Rathaus von Lengione. Wie könnte man den Saal gestalten, sodass alle Interessengruppen angesprochen werden? Nimm Designveränderungen vor und begründe diese.", en: "Leave the city council and turn to Lengione town hall. How could the hall be designed so that it appeals to all interest groups? Make design changes and justify them.", es: "Deja el pleno municipal y dedícate al ayuntamiento de Lengione. ¿Cómo se podría diseñar la sala para que se sientan interpelados todos los grupos de interés? Haz cambios de diseño y justifícalos.", fr: "Quitte le conseil municipal et occupe-toi de la mairie de Lengione. Comment pourrait-on aménager la salle pour qu’elle parle à tous les groupes d’intérêt ? Fais des modifications et justifie-les." }),
  ],
  zukunft: [
    bsp("nennen", 1, "whiteboard", { de: "Nenne drei Probleme, die viele Städte haben. Stelle diese am Whiteboard dar.", en: "Name three problems that many cities have. Show them on the whiteboard.", es: "Nombra tres problemas que tienen muchas ciudades. Represéntalos en la pizarra.", fr: "Nomme trois problèmes que connaissent beaucoup de villes. Représente-les sur le tableau blanc." }),
    bsp("erklaeren", 1, "modell", { de: "Öffne das Stadtmodell. Erkläre in eigenen Worten, wie die Stadt zu Anfang aufgebaut ist.", en: "Open the city model. Explain in your own words how the city is laid out at the start.", es: "Abre la maqueta de la ciudad. Explica con tus propias palabras cómo está organizada la ciudad al principio.", fr: "Ouvre la maquette de la ville. Explique avec tes propres mots comment la ville est organisée au départ." }),
    bsp("entwerfen", 1, "whiteboard", { de: "Nun ist es Zeit, Veränderungen vorzunehmen. Entwirf deine Vision für Lengione, indem du sechs Bauprojekte mit den erhofften Verbesserungen begründest.", en: "Now it’s time to make changes. Draft your vision for Lengione by justifying six building projects with the improvements you hope they will bring.", es: "Ahora toca hacer cambios. Esboza tu visión para Lengione justificando seis proyectos de construcción con las mejoras que esperas de ellos.", fr: "Il est temps maintenant de faire des changements. Conçois ta vision pour Lengione en justifiant six projets de construction par les améliorations que tu en attends." }),
    bsp("gestalten", 1, "modell", { de: "Gestalte nun deine Zukunftsstadt. Setze deine Bauprojekte um und analysiere in Form eines Fließtexts, wie sich diese auf die sechs Indikatoren ausgewirkt haben.", en: "Now create your city of the future. Carry out your building projects and analyse in continuous prose how they have affected the six indicators.", es: "Ahora crea tu ciudad del futuro. Lleva a cabo tus proyectos de construcción y analiza en un texto continuo cómo han influido en los seis indicadores.", fr: "Crée maintenant ta ville du futur. Réalise tes projets de construction et analyse dans un texte suivi leur effet sur les six indicateurs." }),
  ],
  bestseller: [
    bsp("nennen", 1, "raum", { de: "Nenne fünf Gegenstände in der Dachstube, die eine Geschichte anstoßen könnten.", en: "Name five objects in the attic room that could spark a story.", es: "Nombra cinco objetos de la buhardilla que podrían dar pie a una historia.", fr: "Nomme cinq objets de la mansarde qui pourraient faire naître une histoire." }),
    bsp("beschreiben", 1, "whiteboard", { de: "Beschreibe, wie man zwischen den ausgewählten Gegenständen Verbindungen herstellen könnte. Nutze dafür die Mindmap-Funktion und vernetze die Gegenstände miteinander.", en: "Describe how you could make connections between the objects you have chosen. Use the mind map function to link the objects with each other.", es: "Describe cómo podrías establecer conexiones entre los objetos que has elegido. Usa la función de mapa mental para relacionarlos entre sí.", fr: "Décris comment on pourrait créer des liens entre les objets que tu as choisis. Utilise la fonction carte mentale pour les relier entre eux." }),
    bsp("entwerfen", 1, "modell", { de: "Fang an, deine eigene Geschichte zu entwerfen. In einer Mindmap sollen zwei Charaktere sowie zwei Handlungsorte ausgestaltet werden.", en: "Start drafting your own story. In a mind map, develop two characters and two settings.", es: "Empieza a esbozar tu propia historia. En un mapa mental, desarrolla dos personajes y dos escenarios.", fr: "Commence à concevoir ta propre histoire. Dans une carte mentale, développe deux personnages et deux lieux de l’action." }),
    bsp("entwickeln", 1, "modell", { de: "Entwickle deine Geschichte weiter. Schreibe den Klappentext für dein Buch und wähle im Verlag von Legerio das Design aus.", en: "Develop your story further. Write the blurb for your book and choose the design at Legerio Publishing.", es: "Sigue desarrollando tu historia. Escribe el texto de contracubierta de tu libro y elige el diseño en la Editorial Legerio.", fr: "Développe ton histoire. Écris la quatrième de couverture de ton livre et choisis le design aux Éditions Legerio." }),
  ],
  studio: [
    bsp("nennen", 1, "raum", { de: "Nenne vier Gegenstände in der Halle, die man zum Drehen benötigt.", en: "Name four objects in the hall that you need for filming.", es: "Nombra cuatro objetos de la nave que se necesitan para rodar.", fr: "Nomme quatre objets du hangar dont on a besoin pour tourner." }),
    bsp("zusammenfassen", 1, "modell", { de: "Wähle ein Bühnenbild aus und schaue durch den Sucher. Fasse zusammen, was du siehst.", en: "Choose a set and look through the viewfinder. Summarise what you see.", es: "Elige un decorado y mira por el visor. Resume lo que ves.", fr: "Choisis un décor et regarde dans le viseur. Résume ce que tu vois." }),
    bsp("erklaeren", 1, "whiteboard", { de: "Wähle nun zwei Charaktere aus und ordne diesen am Whiteboard Charakterzüge und Gefühlslagen zu.", en: "Now choose two characters and, on the whiteboard, assign character traits and moods to them.", es: "Ahora elige dos personajes y, en la pizarra, asígnales rasgos de carácter y estados de ánimo.", fr: "Choisis maintenant deux personnages et attribue-leur, sur le tableau blanc, des traits de caractère et des états d’âme." }),
    bsp("entwerfen", 1, "modell", { de: "Entwirf einen Protagonisten und halte deine Kreation mit der Kamera fest. In Form einer Mindmap sollen nun Motive und Beziehungen abgebildet werden.", en: "Draft a protagonist and capture your creation with the camera. Then show motives and relationships in a mind map.", es: "Esboza un protagonista y capta tu creación con la cámara. Después representa sus motivos y relaciones en un mapa mental.", fr: "Conçois un protagoniste et immortalise ta création avec la caméra. Représente ensuite ses motivations et ses relations dans une carte mentale." }),
  ],
  business: [
    bsp("darstellen", 1, "modell", { de: "Stelle kurz dar, wie die Werkbank funktioniert.", en: "Briefly present how the workbench works.", es: "Presenta brevemente cómo funciona el banco de trabajo.", fr: "Présente brièvement comment fonctionne l’établi." }),
    bsp("analysieren", 1, "raum", { de: "Nimm dir einen Alltagsgegenstand und zerlege ihn schriftlich in alle Einzelteile. Überlege dir nun, wie man aus den Einzelteilen und den Ideen von eben etwas Neues konstruieren könnte.", en: "Take an everyday object and break it down into all its parts in writing. Then think about how you could build something new from the parts and the ideas you just had.", es: "Toma un objeto cotidiano y descomponlo por escrito en todas sus piezas. Después piensa cómo se podría construir algo nuevo a partir de las piezas y de las ideas que acabas de tener.", fr: "Prends un objet du quotidien et décompose-le par écrit en toutes ses pièces. Réfléchis ensuite à la façon dont on pourrait construire quelque chose de nouveau à partir de ces pièces et des idées que tu viens d’avoir." }),
    bsp("entwerfen", 1, "modell", { de: "Öffne die Werkbank und experimentiere mit den vorhandenen Objekten. Stelle in Form einer Mindmap deine Ideen dar und bereite die Entwicklung eines Prototyps vor.", en: "Open the workbench and experiment with the objects there. Present your ideas in a mind map and prepare the development of a prototype.", es: "Abre el banco de trabajo y experimenta con los objetos disponibles. Presenta tus ideas en un mapa mental y prepara el desarrollo de un prototipo.", fr: "Ouvre l’établi et expérimente avec les objets disponibles. Présente tes idées dans une carte mentale et prépare le développement d’un prototype." }),
    bsp("gestalten", 1, "modell", { de: "Nutze deine Vorarbeit, um schrittweise in der Werkbank deinen Prototyp zu gestalten. In einer Mindmap soll der Prozess der Gestaltung dokumentiert werden. Welche Schwierigkeiten treten auf? Entstehen neue Ideen während des Ausprobierens?", en: "Use your preparation to create your prototype step by step at the workbench. Document the design process in a mind map. What difficulties come up? Do new ideas emerge while you try things out?", es: "Aprovecha tu trabajo previo para crear paso a paso tu prototipo en el banco de trabajo. Documenta el proceso de diseño en un mapa mental. ¿Qué dificultades surgen? ¿Aparecen ideas nuevas mientras pruebas?", fr: "Appuie-toi sur ton travail préparatoire pour créer pas à pas ton prototype à l’établi. Documente le processus de création dans une carte mentale. Quelles difficultés apparaissent ? De nouvelles idées naissent-elles pendant tes essais ?" }),
  ],
};

export interface RoomInfo {
  id: RoomId;
  letter: string;
  title: L;
  place: L;
  /** Ein Satz für die Raumwahl auf der Seite. */
  teaser: L;
  brief: L;
  /** Lenguinis Begrüßung im Raum */
  greeting: L;
  spots: RoomSpot[];
  tasks: RoomTask[];
}

export const ROOMS: RoomInfo[] = [
  {
    id: "job",
    letter: "A",
    title: { de: "Berufs-Atelier", en: "Career studio" },
    place: { de: "Das Atrium", en: "The atrium" },
    teaser: {
      de: "Herausfinden, was zu dir passt – und im Gespräch überzeugen.",
      en: "Find out what suits you – and convince in the interview.",
    },
    brief: {
      de: "Finde heraus, welcher Job wirklich zu dir passt, und überzeuge im Vorstellungsgespräch in der Zielsprache.",
      en: "Find out which job really suits you, and convince them in a job interview in your target language.",
    },
    greeting: {
      de: "Schön, dass du da bist! Komm zu mir an den Berufskompass – wir finden heraus, was zu dir passt. Wenn du festhängst, klick mich an.",
      en: "Good to see you! Come over to the Career Compass – let’s find out what suits you. If you get stuck, just click me.",
    },
    spots: [
      {
        id: "werte",
        vocab: "book",
        title: { de: "Das aufgeschlagene Buch", en: "The open book" },
        text: {
          de: "Ein aufgeschlagenes Notizbuch, um sich die eigenen Stärken bewusst zu machen.",
          en: "An open notebook to become aware of your own strengths.",
        },
      },
      {
        id: "stellen",
        vocab: "pinboard",
        title: { de: "Die Stellenwand", en: "The job wall" },
        text: {
          de: "Sechs Jobs in der Zielsprache – mit Ort, Zeit, Gehalt, Aufgabe und Stärken. Gelb markiert: was man dafür am meisten braucht.",
          en: "Six jobs in the target language – with place, hours, salary, task and strengths. Marked in yellow: what you need most.",
        },
      },
      {
        id: "lebenslauf",
        vocab: "cv",
        title: { de: "Der Lebenslauf auf der Galerie", en: "The CV on the mezzanine" },
        text: {
          de: "Ein Lebenslauf, der eine Geschichte erzählt.",
          en: "A CV that tells a story.",
        },
      },
      {
        id: "gespraech",
        vocab: "armchair",
        title: { de: "Die zwei Sessel", en: "The two armchairs" },
        text: {
          de: "Ein Gegenüber auf Augenhöhe.",
          en: "Someone facing you, at eye level.",
        },
      },
    ],
    tasks: BEISPIELE.job,
  },
  {
    id: "frieden",
    letter: "B",
    title: { de: "Politik-Bankett", en: "Political banquet" },
    place: { de: "Das Rathaus von Lengione", en: "Lengione town hall" },
    teaser: {
      de: "Drei politische Parteien, die sich über den Bau von Sportstätten in Lengione uneinig sind.",
      en: "Three political parties that disagree about building sports facilities in Lengione.",
    },
    brief: {
      de: "Partei A möchte eine Tennishalle bauen, Partei B einen neuen Kunstrasenplatz, Partei C möchte öffentliche Sportmöglichkeiten in einem Park schaffen.",
      en: "Party A wants to build an indoor tennis centre, party B a new artificial turf pitch, and party C wants to create public sports facilities in a park.",
    },
    greeting: {
      de: "Willkommen im Rathaus von Lengione. Heute Abend sitzen sich die Vertreter von drei gewählten Parteien gegenüber. Versetze dich in ihre Lage hinein und modelliere eine politische Debatte.",
      en: "Welcome to Lengione town hall. Tonight the representatives of three elected parties face each other. Put yourself in their shoes and model a political debate.",
    },
    spots: [
      {
        id: "karte",
        vocab: "map",
        title: { de: "Der Kartentisch", en: "The map table" },
        text: {
          de: "Der Stadtplan von Lengione mit seinen fünf Wahlkreisen: Die Farben zeigen, wo welche Partei die Mehrheit hat. Hier tagt das Stadtparlament.",
          en: "The city map of Lengione with its five constituencies: the colours show where each party holds the majority. This is where the city council meets.",
        },
      },
      {
        id: "vertrag",
        vocab: "treaty",
        title: { de: "Der Vertragsentwurf", en: "The draft treaty" },
        text: {
          de: "Ein Vertrag, der von allen drei Parteien unterschrieben werden muss.",
          en: "A treaty that all three parties must sign.",
        },
      },
      {
        id: "runde",
        vocab: "hourglass",
        title: { de: "Die Sanduhr am Kamin", en: "The hourglass by the fireplace" },
        text: {
          de: "Jede Partei hat eine Minute Zeit, um ihr Argument überzeugend vorzustellen. Nach 10 Minuten muss eine gemeinsame Entscheidung getroffen werden.",
          en: "Each party has one minute to present its case convincingly. After 10 minutes, a joint decision must be made.",
        },
      },
    ],
    tasks: BEISPIELE.frieden,
  },
  {
    id: "zukunft",
    letter: "C",
    title: { de: "Stadt der Zukunft", en: "City of the future" },
    place: { de: "Das Zukunftslabor", en: "The future lab" },
    teaser: {
      de: "Eine innovative Stadt konzipieren – lasse deinen kreativen Ideen freien Lauf.",
      en: "Design an innovative city – let your creative ideas run free.",
    },
    brief: {
      de: "Hoch über der Stadt steht ein Modell der Stadt, wie sie heute ist: Kohle, Staus, kaum Grün. Baue in der Zielsprache eine Stadt, die funktioniert – und erfinde, was ihr noch fehlt.",
      en: "High above the city stands a model of the city as it is today: coal, traffic jams, hardly any green. In your target language, build a city that works – and invent what it is still missing.",
    },
    greeting: {
      de: "Willkommen im Zukunftslabor! Draußen siehst du Lengione heute – hier auf dem Tisch baust du Lengione von morgen.",
      en: "Welcome to the future lab! Outside you can see Lengione as it is today – here on the table you build the Lengione of tomorrow.",
    },
    spots: [
      {
        id: "miniaturen",
        vocab: "scaleModel",
        title: { de: "Sieben Städte im Modell", en: "Seven cities as models" },
        text: {
          de: "Sieben Städte, die etwas Neues gewagt haben – im Maßstab nachgebaut: Superbäume, ein Park auf alten Gleisen, eine Fahrradbrücke, eine Seilbahn, ein Bach statt Autobahn, Solardächer und schwimmende Häuser. Welche Idee würdest du nach Lengione holen?",
          en: "Seven cities that dared to try something new – built to scale: supertrees, a park on old railway tracks, a bicycle bridge, a cable car, a stream instead of a motorway, solar roofs and floating homes. Which idea would you bring to Lengione?",
        },
      },
      {
        id: "modell",
        vocab: "cityModel",
        title: { de: "Das Stadtmodell", en: "The city model" },
        text: {
          de: "Designe frei und schaue, wie gut dein Städtemodell funktioniert.",
          en: "Design freely and see how well your city model works.",
        },
      },
      {
        id: "labor",
        vocab: "invention",
        title: { de: "Das Ideenlabor", en: "The idea lab" },
        text: {
          de: "Ein Sockel mit einem leuchtenden Fragezeichen. Hier könnte deine Innovation stehen.",
          en: "A plinth with a glowing question mark. Your innovation could stand here.",
        },
      },
      {
        id: "fernrohr",
        vocab: "telescope",
        title: { de: "Das Fernrohr", en: "The telescope" },
        text: {
          de: "Es zeigt auf deine Stadt der Zukunft. Wer hindurchschaut, sieht das Jahr 2050.",
          en: "It points at your city of the future. Whoever looks through it sees the year 2050.",
        },
      },
    ],
    tasks: BEISPIELE.zukunft,
  },
  {
    id: "bestseller",
    letter: "D",
    title: { de: "Schreiberstube", en: "Writer’s room" },
    place: { de: "Die Dachstube", en: "The attic study" },
    teaser: {
      de: "Eine spannende, mitreißende Geschichte, geschaffen durch deine kreativen Gedanken.",
      en: "A gripping, thrilling story created by your own creative thinking.",
    },
    brief: {
      de: "Unter dem Dach, bei Mondlicht und Ofenwärme, schreibst du in der Zielsprache die ersten Seiten deines Romans. Im Raum liegen Fundstücke, die Geschichten anstoßen: ein versiegelter Brief, eine verschlossene Truhe, ein Fenster in die Nacht, eine Schachtel voller Ideenkarten.",
      en: "Under the roof, by moonlight and the warmth of the stove, you write the first pages of your novel in your target language. Around the room lie finds that spark stories: a sealed letter, a locked chest, a window into the night, a box full of idea cards.",
    },
    greeting: {
      de: "Psst – komm herein. Hier oben hat schon manche Geschichte angefangen. Schau dich um: Hier möchte jeder Gegenstand erzählt werden.",
      en: "Psst – come in. Many a story has started up here. Look around: every object in here wants to be told.",
    },
    spots: [
      {
        id: "brief",
        vocab: "letter",
        title: { de: "Der versiegelte Brief", en: "The sealed letter" },
        text: {
          de: "Auf dem Schreibtisch, neben Feder und Tintenfass. Ein versiegelter Brief mit deiner Mindmap, an einen neugierigen Geschichtenerzähler, der sich inspirieren lassen möchte.",
          en: "On the desk, next to quill and inkwell. A sealed letter with your mind map, addressed to a curious storyteller looking for inspiration.",
        },
      },
      {
        id: "truhe",
        vocab: "chest",
        title: { de: "Die verschlossene Truhe", en: "The locked chest" },
        text: {
          de: "Ein Schloss ohne Schlüssel – hier sind die Geheimnisse deiner Geschichte zu finden.",
          en: "A lock without a key – this is where the secrets of your story are kept.",
        },
      },
      {
        id: "fenster",
        vocab: "roundWindow",
        title: { de: "Das runde Fenster", en: "The round window" },
        text: {
          de: "Mondlicht fällt durch das Fenster und erleuchtet die Dachstube. Hier ist der schönste Ort, um deine kreativen Gedanken in eine fesselnde Geschichte zu verwandeln.",
          en: "Moonlight falls through the window and lights up the attic. It’s the most beautiful place to turn your creative thoughts into a gripping story.",
        },
      },
      {
        id: "karten",
        vocab: "ideaCards",
        title: { de: "Die Schachtel der Ideenkarten", en: "The box of idea cards" },
        text: {
          de: "Jede Ideenkarte kann deine Geschichte unerwartet beeinflussen.",
          en: "Every idea card can change your story in unexpected ways.",
        },
      },
    ],
    tasks: BEISPIELE.bestseller,
  },
  {
    id: "studio",
    letter: "E",
    title: { de: "Szenenraum", en: "Scene room" },
    place: { de: "Lenguini Film Studios, Halle 1", en: "Lenguini Film Studios, Stage 1" },
    teaser: {
      de: "Vom ersten Satz bis zur ersten Klappe am Set.",
      en: "From the first sentence to the first clap on set.",
    },
    brief: {
      de: "In Halle 1 der Lenguini Film Studios drehst du deine Serie. Auf dem Podest richtest du dein eigenes Set ein: Shakespeares Bühne, einen verwunschenen Wald, Florenz, die Fifth Avenue in New York oder die Rocky Mountains. Drei Rollen stehen immer am Set: Du entscheidest, wer sie spielt, suchst ihre Kostüme aus und stellst sie auf ihre Plätze. Durch den Sucher der Kamera wählst du Objektiv und Einstellung und hältst deine Szene fest. Du entwickelst die Serie in der Zielsprache und schreibst das Skript für die erste Folge.",
      en: "You shoot your series in Stage 1 of the Lenguini Film Studios. On the stage you set up your own set: Shakespeare’s stage, an enchanted forest, Florence, Fifth Avenue in New York or the Rocky Mountains. Three roles are always on set: you decide who plays them, pick their costumes and put them on their marks. Through the camera’s viewfinder you choose the lens and the shot and capture your scene. You develop the series in your target language and write the script for the first episode.",
    },
    greeting: {
      de: "Willkommen am Set, Regisseur! Kamera, Licht und Requisiten sind bereit. Fehlt nur noch deine Geschichte. Ich sitze im Regiestuhl, falls du einen Tipp brauchst.",
      en: "Welcome to the set, director! Camera, lights and props are ready. All that’s missing is your story. I’m in the director’s chair if you need a tip.",
    },
    spots: [
      {
        id: "drehbuch",
        vocab: "script",
        title: { de: "Das Drehbuch am Regietisch", en: "The script at the director’s table" },
        text: {
          de: "Take 1: die erste Idee für die Anfangsszene – sie soll bald vom Papierblock ans Kameraset gebracht werden.",
          en: "Take 1: the first idea for the opening scene – soon to travel from the notepad to the camera set.",
        },
      },
      {
        id: "kostuem",
        vocab: "costume",
        title: { de: "Kostüm und Maske", en: "Costume and make-up" },
        text: {
          de: "Am Kleiderständer hängen mehrere Kostüme. Nutze die gestalterische Inspiration, um deinen Charakter zu erweitern.",
          en: "Several costumes hang on the rail. Use them as inspiration to develop your character further.",
        },
      },
      {
        id: "storyboard",
        vocab: "storyboard",
        title: { de: "Die Storyboard-Wand", en: "The storyboard wall" },
        text: {
          de: "Ein Abenteuer in sechs Szenen: von der Schatzkarte in der Dachstube bis auf den Gipfel. Ganz rechts der Drehort: die Rocky Mountains.",
          en: "An adventure in six scenes: from the treasure map in the attic to the summit. On the far right the location: the Rocky Mountains.",
        },
      },
      {
        id: "kamera",
        vocab: "camera",
        title: { de: "Die Kamera", en: "The camera" },
        text: {
          de: "Die Kamera steht auf Schienen vor dem Set und das Licht ist eingerichtet. Nun fehlt nur noch dein Dialog der 1. Folge.",
          en: "The camera sits on rails in front of the set and the lights are rigged. All that’s missing now is your dialogue for episode 1.",
        },
      },
    ],
    tasks: BEISPIELE.studio,
  },
  {
    id: "business",
    letter: "F",
    title: { de: "Ideenwerkstatt", en: "Idea workshop" },
    place: { de: "Die Ideenwerkstatt", en: "The idea workshop" },
    teaser: {
      de: "Ein neues Produkt erfinden – von der Idee bis zum Verkauf.",
      en: "Invent a new product – from the idea to the sale.",
    },
    brief: {
      de: "Erfinde zusammen mit deinem Tutor ein neues Produkt und gründe damit dein erstes kleines Business. Die Werkstatt im Hinterhof dient als Inspiration: eine Wand voller Ideen, ein zerlegtes Alltagsgerät, Materialproben, Prototypen aus Karton – und eine kleine Pitchbühne, auf der du deine Idee zum ersten Mal vorstellst.",
      en: "Invent a new product together with your tutor and found your first small business with it. The backyard workshop is there to inspire you: a wall full of ideas, a household appliance taken apart, material samples, cardboard prototypes – and a small pitch stage where you present your idea for the first time.",
    },
    greeting: {
      de: "Willkommen in der Ideenwerkstatt! Jedes Produkt hier hat mit einer coolen Idee angefangen. Schau dich um – und klick mich an, wenn du einen Tipp brauchst.",
      en: "Welcome to the idea workshop! Every product in here started with a cool idea. Have a look around – and click me whenever you need a tip.",
    },
    spots: [
      {
        id: "interviews",
        vocab: "idea",
        title: { de: "Der Ideen-Generator", en: "The idea generator" },
        text: {
          de: "Vom ersten Prototyp bis zum Flug auf dem Mars: So ist der Hubschrauber Ingenuity entstanden. Jedes Produkt geht durch solche Schritte.",
          en: "From the first prototype to flying on Mars: this is how the Ingenuity helicopter came about. Every product goes through steps like these.",
        },
      },
      {
        id: "zerlegt",
        vocab: "parts",
        title: { de: "Der Zerlegt-Tisch", en: "The teardown table" },
        text: {
          de: "Ein Wasserkocher in seinen Einzelteilen. Er dient als Beispielobjekt, um dir zu zeigen, was man alles mit Kreativität erschaffen kann.",
          en: "A kettle in all its parts – an example of everything you can create with a bit of creativity.",
        },
      },
      {
        id: "prototypen",
        vocab: "prototype",
        title: { de: "Die Prototypen-Werkbank", en: "The prototype bench" },
        text: {
          de: "Karton, Klebeband, Schaumstoff, 3D-Druck: Es gibt tolle technische und nicht-technische Hilfsmittel, um Neues zu erschaffen. Probiere es aus!",
          en: "Cardboard, tape, foam, 3D printing: there are great technical and non-technical tools for creating something new. Give it a try!",
        },
      },
      {
        id: "pitch",
        vocab: "lectern",
        title: { de: "Die Pitchbühne", en: "The pitch stage" },
        text: {
          de: "Rednerpult, Beamer, Leinwand: Hier stellst du deine Idee in wenigen Minuten vor. Auf der Leinwand steht der Mars-Hubschrauber Ingenuity – leicht, stabil und raffiniert gebaut.",
          en: "Lectern, projector, screen: this is where you present your idea in a few minutes. On the screen: the Ingenuity Mars helicopter – light, sturdy and cleverly built.",
        },
      },
    ],
    tasks: BEISPIELE.business,
  },
];

export function roomById(id: RoomId): RoomInfo {
  return ROOMS.find((r) => r.id === id) ?? ROOMS[0];
}
