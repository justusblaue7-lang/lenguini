import { FRAGMENTS, PROJECT, WORD } from "@/lib/neuro/learning-content";
import type { Text } from "./kitchen";

/*
 * Die Gerichte: je ein Begriff und ein Projekt mit fertigem Produkt. Alles, was die Lernenden
 * „im Englischunterricht“ sehen (Begriff, Impuls, Projekt), steht auf Englisch – wie in der
 * Lerntechniken-Szene. „Democracy“ ist genau das Beispiel aus dieser Szene, mit demselben
 * Projekt (Alex, Leipzig) und denselben Bruchstücken als Vorrat.
 */

export type Product = "recipe" | "letter" | "diary";

export interface Dish {
  id: string;
  level: 1 | 2 | 3;
  word: string;
  gloss: Text;
  teaser: Text;
  /** Impuls für die freie Assoziation (Englisch). */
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

export const DISHES: Dish[] = [
  {
    id: "home",
    level: 1,
    word: "Home",
    gloss: ["Zuhause", "Home"],
    teaser: ["Was schmeckt nach Zuhause?", "What tastes like home?"],
    prompt: "What comes to mind when you think of home? People, places, smells, sounds, feelings – any English word.",
    pantry: ["family", "kitchen", "mother", "safe", "warm", "bed", "food", "door", "garden", "smell", "together", "love"],
    project: {
      title: "The recipe that tastes like home",
      product: "recipe",
      minutes: "20–30",
      setting: "Every family has one dish that means home.",
      conditions: ["Name the dish and three of its ingredients.", "Say who cooks it in your family.", "Describe one moment when you ate it.", "End with: “It tastes like home because …”"],
      task: "Write the recipe card for a dish from your family – and the story behind it.",
      words: [80, 130],
    },
  },
  {
    id: "friendship",
    level: 2,
    word: "Friendship",
    gloss: ["Freundschaft", "Friendship"],
    teaser: ["Ein Brief über den Ozean.", "A letter across the ocean."],
    prompt: "What makes a friend a friend? Think of moments, promises, things you share – any English word.",
    pantry: ["trust", "laugh", "secret", "promise", "share", "miss", "help", "listen", "together", "fight", "forgive", "phone"],
    project: {
      title: "A letter across the ocean",
      product: "letter",
      minutes: "25–35",
      setting: "Two years ago, Sam's best friend Noah moved to Canada. They have not written to each other for months.",
      conditions: ["Say why you have not written for so long.", "Remember one thing you did together.", "Tell Noah one thing that has changed in your life.", "Ask one question you really want answered."],
      task: "You are Sam, 15, from Hamburg. Write a letter to Noah.",
      words: [120, 180],
    },
  },
  {
    id: "courage",
    level: 2,
    word: "Courage",
    gloss: ["Mut", "Courage"],
    teaser: ["Der Tag, an dem jemand etwas sagt.", "The day someone speaks up."],
    prompt: "What is courage? Think of brave people, hard moments, fear and what helps – any English word.",
    pantry: ["fear", "brave", "heart", "voice", "stand", "risk", "strong", "alone", "friend", "truth", "help", "decide"],
    project: {
      title: "The day I spoke up",
      product: "diary",
      minutes: "25–35",
      setting: "Lena is new in class 7b. Today at break, a group laughed at Jonas, a quiet boy, and filmed him with a phone.",
      conditions: ["Describe what happened at break.", "Write what you felt in your body.", "Say what you did – or did not do.", "Write what you would do next time, and why."],
      task: "You are Lena, 13. Write tonight's diary entry.",
      words: [150, 200],
    },
  },
  {
    id: "democracy",
    level: 3,
    word: WORD,
    gloss: ["Demokratie", "Democracy"],
    teaser: ["Das Beispiel aus den Lerntechniken: ein Tagebuch aus einer Dystopie.", "The example from the learning techniques: a diary from a dystopia."],
    prompt: "What is democracy? Think of people, rules, rights and power – any English word.",
    pantry: FRAGMENTS.map((f) => f.word),
    project: {
      title: PROJECT.title,
      product: "diary",
      minutes: PROJECT.minutes,
      setting: PROJECT.setting,
      conditions: PROJECT.conditions,
      task: PROJECT.task,
      words: [200, 250],
    },
  },
];
