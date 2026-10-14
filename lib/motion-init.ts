/**
 * Konstanten und Inline-Skript der Bewegungs-Einstellung – bewusst ohne React-Hooks,
 * damit das Root-Layout (Server-Komponente) sie importieren kann. Die Regel selbst
 * steht in lib/motion.ts.
 */
export const STORAGE_KEY = "lenguini-motion";
export const REDUCED_MOTION_QUERY = "(prefers-reduced-motion: reduce)";
export const FINE_POINTER_QUERY = "(hover: hover) and (pointer: fine)";

/** Inline-Skript für <head>: dieselbe Regel wie reducedMotionNow(), vor dem ersten Paint. */
export const MOTION_INIT_SCRIPT = `(function(){try{var c=null;try{c=localStorage.getItem("${STORAGE_KEY}")}catch(e){}var r=c?c==="reduce":matchMedia("${REDUCED_MOTION_QUERY}").matches&&matchMedia("${FINE_POINTER_QUERY}").matches;document.documentElement.dataset.motion=r?"reduce":"full"}catch(e){}})();`;
