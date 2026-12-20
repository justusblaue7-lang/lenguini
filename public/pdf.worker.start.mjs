/** Einstieg für den Worker von pdf.js: erst nachrüsten, was älteren Browsern fehlt, dann der Worker selbst */
import "./pdf.nachruesten.mjs";
export { WorkerMessageHandler } from "./pdf.worker.min.mjs";
