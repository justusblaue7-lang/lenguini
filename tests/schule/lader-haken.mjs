import { statSync } from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const WURZEL = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");

const istDatei = (p) => {
  try {
    return statSync(p).isFile();
  } catch {
    return false;
  }
};

export async function resolve(spec, ctx, weiter) {
  // Next.js hat keine „exports“ – ohne Bundler braucht Node die Endung (für die Schnittstellen in app/api)
  if (spec === "next/server") return weiter("next/server.js", ctx);
  let ziel = null;
  if (spec.startsWith("@/")) ziel = path.join(WURZEL, spec.slice(2));
  else if ((spec.startsWith("./") || spec.startsWith("../")) && ctx.parentURL?.startsWith("file:")) ziel = fileURLToPath(new URL(spec, ctx.parentURL));
  if (ziel !== null) {
    if (!istDatei(ziel)) for (const e of [".ts", ".tsx", ".mjs", ".js", "/index.ts"]) if (istDatei(ziel + e)) return weiter(pathToFileURL(ziel + e).href, ctx);
    return weiter(pathToFileURL(ziel).href, ctx);
  }
  return weiter(spec, ctx);
}
