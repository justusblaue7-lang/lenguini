/**
 * Inline-Skript für <head>: Die Seite beginnt immer oben. Der Browser stellt beim Neuladen
 * keine alte Scrollposition wieder her, und ein Sprungziel aus der Leiste (#warum …), das nach
 * einem Klick noch in der Adresse steht, wird beim Neuladen entfernt. Wer einen Link mit
 * Sprungziel neu öffnet, landet weiterhin dort.
 */
export const SCROLL_INIT_SCRIPT = `(function(){try{if("scrollRestoration" in history)history.scrollRestoration="manual";var n=performance.getEntriesByType&&performance.getEntriesByType("navigation")[0];if(location.hash&&n&&n.type!=="navigate")history.replaceState(history.state,"",location.pathname+location.search)}catch(e){}})();`;
