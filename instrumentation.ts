/**
 * Beim Start des Servers: nur im Schulserver-Build (NEXT_PUBLIC_LENGUINI_SCHULE=1) den Datenordner
 * vorbereiten, den Einrichtungscode zeigen und die Löschfristen überwachen. Auf lenguini.com
 * passiert hier nichts.
 */
export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs" || process.env.NEXT_PUBLIC_LENGUINI_SCHULE !== "1") return;
  const { start } = await import("./lib/schule/server/start");
  await start();
}
