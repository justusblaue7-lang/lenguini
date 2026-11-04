import type { Step, Story, Text, Tile } from "./kitchen";

/*
 * Sechs kurze Geschichten zum Englischlernen – überwiegend aus den 1000
 * häufigsten Wörtern. Jeder Satz ist ein Gang: Seine Zutaten sind Wörter und
 * feste Wortgruppen, die Werkzeug-Zutaten zeigen, wo Grammatik gebraucht wird.
 * Der Schluss jeder Geschichte bleibt im Topf, bis serviert wird.
 *
 * Bei jeder Werkzeug-Zutat steht die richtige Form zuerst; die übrigen
 * Optionen sind eindeutig falsch (nicht nur „auch möglich“).
 */

const pan = (w: string): Tile => ({ w, tool: "pan" });
/** Herd: Zeitform. */
const H = (w: string, base: string, label: Text, ...wrong: string[]): Tile => ({ w, tool: "stove", base, label, options: [w, ...wrong] });
/** Messer: Wortform. */
const M = (w: string, base: string, label: Text, ...wrong: string[]): Tile => ({ w, tool: "knife", base, label, options: [w, ...wrong] });
/** Gewürz: would, could, should, might. */
const G = (w: string, label: Text, ...wrong: string[]): Tile => ({ w, tool: "spice", label, options: [w, ...wrong] });
/** Schneebesen: Verbinder und Wenn-Sätze. */
const B = (w: string, label: Text, ...wrong: string[]): Tile => ({ w, tool: "whisk", label, options: [w, ...wrong] });
const step = (en: string, de: string, ...tiles: (string | Tile)[]): Step => ({ en, de, tiles: tiles.map((x) => (typeof x === "string" ? pan(x) : x)) });

// Einstellungen der Werkzeuge
const PAST: Text = ["Vergangenheit – schon passiert", "past – already happened"];
const PAST_DE: Text = ["Vergangenheit – auch wo Deutsch „ist/hat … -t“ sagt", "past – even where German uses the perfect"];
const PAST_ING: Text = ["gerade dabei, damals – was + -ing", "in the middle of it back then – was + -ing"];
const NOW_ING: Text = ["gerade dabei, jetzt – am + -ing", "in the middle of it now – am + -ing"];
const PERFECT: Text = ["bis heute – have/has + Partizip", "up to now – have/has + participle"];
const PERFECT_DE: Text = ["bis heute – Deutsch sagt „seit … schreibt“, Englisch „has written“", "up to now – German uses the present, English “has written”"];
const FUTURE: Text = ["Zukunft – will", "future – will"];
const UNREAL: Text = ["Wenn-Satz, nicht wirklich – kein would nach if, sondern Vergangenheitsform", "if-clause, not real – no would after if, use the past form"];
const S3: Text = ["er/sie/es – Verb bekommt -s", "he/she/it – the verb takes -s"];
const NO_S: Text = ["sie (Mehrzahl) – kein -s", "they – no -s"];
const DO_Q: Text = ["Frage mit du/you – do", "question with you – do"];
const WISH: Text = ["would – Vorstellung, Wunsch („würde“)", "would – imagining, wishing"];
const COULD: Text = ["could – Möglichkeit („könnte“)", "could – possibility"];
const COULD_PAST: Text = ["could not – konnte nicht", "could not – was not able to"];
const SHOULD: Text = ["should – Rat („sollte“)", "should – advice"];
const MIGHT: Text = ["might – vielleicht", "might – maybe"];
const IF: Text = ["if – Bedingung", "if – condition"];
const WHEN: Text = ["when – Zeitpunkt („als“, „wenn“)", "when – point in time"];
const BECAUSE: Text = ["because – Grund", "because – reason"];
const BUT: Text = ["but – Gegensatz", "but – contrast"];
const AND: Text = ["and – dazu", "and – adding"];
const SO: Text = ["so – Folge („also“)", "so – result"];
const UNTIL: Text = ["until – bis", "until – up to that moment"];
const SINCE: Text = ["since – seit", "since – from then on"];
const THEN: Text = ["then – danach", "then – after that"];

export const STORIES: Story[] = [
  {
    id: "bench",
    level: 1,
    title: ["Die Bank", "The Bench"],
    teaser: ["Ein alter Mann, eine Bank, jeden Morgen. Warum?", "An old man, a bench, every morning. Why?"],
    focus: ["-s bei er/sie/es · Vergangenheit", "-s for he/she/it · past"],
    steps: [
      step("Every morning, an old man sits on a bench.", "Jeden Morgen sitzt ein alter Mann auf einer Bank.", "Every morning", "an old man", M("sits", "sit", S3, "sit", "sitting"), "on a bench"),
      step(
        "He feeds the birds and watches the river.",
        "Er füttert die Vögel und schaut auf den Fluss.",
        "He",
        M("feeds", "feed", S3, "feed", "feeding"),
        "the birds",
        B("and", AND, "but", "because"),
        M("watches", "watch", S3, "watch", "watching"),
        "the river",
      ),
      step("One day, a little girl asked him a question.", "Eines Tages stellte ihm ein kleines Mädchen eine Frage.", "One day", "a little girl", H("asked", "ask", PAST, "asks", "will ask"), "him", "a question"),
      step("Why do you come here every day?", "Warum kommst du jeden Tag hierher?", "Why", M("do", "do", DO_Q, "does", "are"), "you", "come here", "every day"),
      step(
        "He smiled: I met my wife on this bench.",
        "Er lächelte: Ich habe meine Frau auf dieser Bank kennengelernt.",
        "He",
        H("smiled", "smile", PAST, "smiles", "is smiling"),
        "I",
        H("met", "meet", PAST_DE, "meet", "have met"),
        "my wife",
        "on this bench",
      ),
      step("She died last year, but I still come.", "Sie ist letztes Jahr gestorben, aber ich komme immer noch.", "She", H("died", "die", PAST_DE, "has died", "dies"), "last year", B("but", BUT, "because", "so"), "I still come"),
    ],
    ending: [
      { en: "The next morning, the girl came back with two cups of tea.", de: "Am nächsten Morgen kam das Mädchen mit zwei Tassen Tee zurück." },
      { en: "She sat down next to him, and together they watched the river.", de: "Sie setzte sich neben ihn, und zusammen schauten sie auf den Fluss." },
    ],
  },
  {
    id: "bicycle",
    level: 1,
    title: ["Das rote Fahrrad", "The Red Bicycle"],
    teaser: ["Ein Geburtstagsgeschenk, das ein ganzes Jahr gekostet hat.", "A birthday present that took a whole year."],
    focus: ["Vergangenheit · because, so, until", "past · because, so, until"],
    steps: [
      step(
        "When I was seven, I wanted a red bicycle.",
        "Als ich sieben war, wollte ich ein rotes Fahrrad.",
        B("When", WHEN, "If", "Because"),
        "I",
        H("was", "be", PAST, "am", "have been"),
        "seven",
        "I",
        H("wanted", "want", PAST, "want", "will want"),
        "a red bicycle",
      ),
      step("But my parents did not have much money.", "Aber meine Eltern hatten nicht viel Geld.", B("But", BUT, "So", "Because"), "my parents", H("did not have", "have", PAST, "do not have", "have not"), "much money"),
      step("So my father worked every night for a year.", "Also arbeitete mein Vater ein Jahr lang jede Nacht.", B("So", SO, "But", "If"), "my father", H("worked", "work", PAST, "works", "has worked"), "every night", "for a year"),
      step("On my birthday, it stood in our kitchen.", "An meinem Geburtstag stand es in unserer Küche.", "On my birthday", "it", H("stood", "stand", PAST, "stands", "standed"), "in our kitchen"),
      step(
        "I rode it every day until it was too small.",
        "Ich fuhr jeden Tag damit, bis es zu klein war.",
        "I",
        H("rode", "ride", PAST, "ride", "rided"),
        "it",
        "every day",
        B("until", UNTIL, "because", "if"),
        "it",
        H("was", "be", PAST, "is", "were"),
        "too small",
      ),
      step("Now my daughter rides it, because she is seven.", "Jetzt fährt meine Tochter damit, weil sie sieben ist.", "Now", "my daughter", M("rides", "ride", S3, "ride", "rode"), "it", B("because", BECAUSE, "but", "until"), "she is seven"),
    ],
    ending: [
      { en: "Yesterday she asked me: Why do you smile when you see it?", de: "Gestern fragte sie mich: Warum lächelst du, wenn du es siehst?" },
      { en: "I said: Because it is not just a bicycle. It is a whole year of your grandfather's nights.", de: "Ich sagte: Weil es nicht nur ein Fahrrad ist. Es ist ein ganzes Jahr voller Nächte deines Großvaters." },
    ],
  },
  {
    id: "train",
    level: 2,
    title: ["Der letzte Zug", "The Last Train"],
    teaser: ["Der letzte Zug ist weg. Eine Fremde bleibt.", "The last train is gone. A stranger stays."],
    focus: ["was + -ing · could", "was + -ing · could"],
    steps: [
      step("It was raining, and I was very tired.", "Es regnete, und ich war sehr müde.", "It", H("was raining", "rain", PAST_ING, "is raining", "rains"), B("and", AND, "but", "if"), "I", H("was", "be", PAST, "am", "were"), "very tired"),
      step(
        "When I got to the station, the last train was leaving.",
        "Als ich am Bahnhof ankam, fuhr der letzte Zug gerade ab.",
        B("When", WHEN, "If", "Until"),
        "I",
        H("got", "get", PAST, "get", "have got"),
        "to the station",
        "the last train",
        H("was leaving", "leave", PAST_ING, "is leaving", "leaves"),
      ),
      step("I could not go home that night.", "Ich konnte in dieser Nacht nicht nach Hause.", "I", G("could not", COULD_PAST, "would not", "should not"), "go home", "that night"),
      step("An old woman was sitting on the bench next to me.", "Eine alte Frau saß auf der Bank neben mir.", "An old woman", H("was sitting", "sit", PAST_ING, "is sitting", "sits"), "on the bench", "next to me"),
      step("She gave me her umbrella and some tea.", "Sie gab mir ihren Regenschirm und etwas Tee.", "She", H("gave", "give", PAST, "gives", "has given"), "me", "her umbrella", B("and", AND, "but", "so"), "some tea"),
      step("We talked until the sun came up.", "Wir redeten, bis die Sonne aufging.", "We", H("talked", "talk", PAST, "talk", "are talking"), B("until", UNTIL, "because", "if"), "the sun", H("came up", "come up", PAST, "comes up", "will come up")),
    ],
    ending: [
      { en: "I never saw her again.", de: "Ich habe sie nie wiedergesehen." },
      { en: "But since that night, I always carry two umbrellas – one for someone who needs it.", de: "Aber seit jener Nacht habe ich immer zwei Regenschirme dabei – einen für jemanden, der ihn braucht." },
    ],
  },
  {
    id: "letters",
    level: 2,
    title: ["Omas Briefe", "Grandma's Letters"],
    teaser: ["Jeden Monat ein Brief. Nie eine Antwort. Bis jetzt.", "A letter every month. Never a reply. Until now."],
    focus: ["has written · should · if + would", "has written · should · if + would"],
    steps: [
      step(
        "My grandma has written me a letter every month since I was born.",
        "Meine Oma schreibt mir jeden Monat einen Brief, seit ich geboren bin.",
        "My grandma",
        H("has written", "write", PERFECT_DE, "writes", "wrote"),
        "me",
        "a letter",
        "every month",
        B("since", SINCE, "when", "if"),
        "I was born",
      ),
      step("I have never answered a single one.", "Ich habe noch nie einen einzigen beantwortet.", "I", H("have never answered", "answer", PERFECT, "never answer", "will never answer"), "a single one"),
      step(
        "I always thought: I should write back, but I was busy.",
        "Ich dachte immer: Ich sollte zurückschreiben, aber ich hatte zu tun.",
        "I always thought",
        "I",
        G("should", SHOULD, "would", "might"),
        "write back",
        B("but", BUT, "because", "so"),
        "I",
        H("was", "be", PAST, "am", "have been"),
        "busy",
      ),
      step("Last week, her letter did not come.", "Letzte Woche kam ihr Brief nicht.", "Last week", "her letter", H("did not come", "come", PAST, "does not come", "will not come")),
      step("If she were ill, would anyone tell me?", "Wenn sie krank wäre, würde es mir jemand sagen?", B("If", IF, "When", "Because"), "she", H("were", "be", UNREAL, "is", "will be"), "ill", G("would", WISH, "should", "might"), "anyone", "tell me"),
      step(
        "So I am writing to her now, for the first time.",
        "Also schreibe ich ihr jetzt, zum ersten Mal.",
        B("So", SO, "But", "If"),
        "I",
        H("am writing", "write", NOW_ING, "write", "wrote"),
        "to her",
        "now",
        "for the first time",
      ),
    ],
    ending: [
      { en: "Dear Grandma, I have read every one of your letters. I have kept them all.", de: "Liebe Oma, ich habe jeden deiner Briefe gelesen. Ich habe sie alle aufbewahrt." },
      { en: "Two days later, her answer came: I know, my dear. Grandmas always know.", de: "Zwei Tage später kam ihre Antwort: Ich weiß, mein Schatz. Omas wissen so etwas immer." },
    ],
  },
  {
    id: "tom",
    level: 3,
    title: ["Wenn Tom anriefe", "If Tom Called"],
    teaser: ["Was wäre, wenn der beste Freund von früher anriefe?", "What if your old best friend called?"],
    focus: ["Wenn-Sätze · would · should", "if-clauses · would · should"],
    steps: [
      step("Tom and I were best friends at school.", "Tom und ich waren in der Schule beste Freunde.", "Tom and I", H("were", "be", PAST, "are", "have been"), "best friends", "at school"),
      step("Then his family moved to another country.", "Dann zog seine Familie in ein anderes Land.", B("Then", THEN, "Because", "If"), "his family", H("moved", "move", PAST, "moves", "is moving"), "to another country"),
      step(
        "If he lived here, we would play football every day.",
        "Wenn er hier wohnen würde, würden wir jeden Tag Fußball spielen.",
        B("If", IF, "When", "Because"),
        "he",
        H("lived", "live", UNREAL, "would live", "lives"),
        "here",
        "we",
        G("would", WISH, "will", "should"),
        "play football",
        "every day",
      ),
      step("Maybe he has forgotten me.", "Vielleicht hat er mich vergessen.", "Maybe", "he", H("has forgotten", "forget", PERFECT, "forgets", "will forget"), "me"),
      step("I should call him, but I am afraid.", "Ich sollte ihn anrufen, aber ich habe Angst.", "I", G("should", SHOULD, "would", "might"), "call him", B("but", BUT, "because", "so"), "I am afraid"),
      step("What would I say, if he answered?", "Was würde ich sagen, wenn er abnähme?", "What", G("would", WISH, "will", "should"), "I", "say", B("if", IF, "because", "until"), "he", H("answered", "answer", UNREAL, "answers", "would answer")),
    ],
    ending: [
      { en: "That night, my phone rang. A voice said: It's Tom.", de: "In dieser Nacht klingelte mein Handy. Eine Stimme sagte: Hier ist Tom." },
      { en: "I have thought about you every day. Could we talk?", de: "Ich habe jeden Tag an dich gedacht. Können wir reden?" },
    ],
  },
  {
    id: "cafe",
    level: 3,
    title: ["Das Café an der Ecke", "The Café on the Corner"],
    teaser: ["Ein Traum, ein Großvater und jede einzelne Münze.", "A dream, a grandfather and every single coin."],
    focus: ["will · might · could · Wenn-Sätze", "will · might · could · if-clauses"],
    steps: [
      step("One day, I will open a small café.", "Eines Tages werde ich ein kleines Café eröffnen.", "One day", "I", H("will open", "open", FUTURE, "opened", "open"), "a small café"),
      step(
        "It might be very small, but it will be warm.",
        "Vielleicht ist es sehr klein, aber es wird warm sein.",
        "It",
        G("might", MIGHT, "should", "would"),
        "be very small",
        B("but", BUT, "because", "if"),
        "it",
        H("will be", "be", FUTURE, "was", "is"),
        "warm",
      ),
      step(
        "People could come in when they feel alone.",
        "Menschen könnten hereinkommen, wenn sie sich allein fühlen.",
        "People",
        G("could", COULD, "should", "will"),
        "come in",
        B("when", WHEN, "but", "until"),
        "they",
        M("feel", "feel", NO_S, "feels", "feeling"),
        "alone",
      ),
      step(
        "If my grandfather were here, he would help me.",
        "Wenn mein Großvater hier wäre, würde er mir helfen.",
        B("If", IF, "When", "Because"),
        "my grandfather",
        H("were", "be", UNREAL, "is", "will be"),
        "here",
        "he",
        G("would", WISH, "will", "should"),
        "help me",
      ),
      step("He always said: Good food makes people happy.", "Er sagte immer: Gutes Essen macht Menschen glücklich.", "He always", H("said", "say", PAST, "says", "is saying"), "good food", M("makes", "make", S3, "make", "making"), "people happy"),
      step("So I am saving every coin I find.", "Also spare ich jede Münze, die ich finde.", B("So", SO, "But", "If"), "I", H("am saving", "save", NOW_ING, "saved", "will save"), "every coin", "I find"),
    ],
    ending: [
      { en: "Ten years later, there is a small café on the corner.", de: "Zehn Jahre später gibt es an der Ecke ein kleines Café." },
      { en: "On the wall hangs a photo of an old man. Under it, it says: Good food makes people happy.", de: "An der Wand hängt das Foto eines alten Mannes. Darunter steht: Gutes Essen macht Menschen glücklich." },
    ],
  },
];
