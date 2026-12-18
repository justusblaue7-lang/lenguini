import { route, json, loescheCookie, LK_COOKIE } from "@/lib/schule/server/http";
import { abmelden } from "@/lib/schule/server/konten";

export const POST = route(async (req) => {
  const s = req.cookies.get(LK_COOKIE)?.value;
  if (s) await abmelden(s);
  const res = json({ ok: true });
  loescheCookie(res, LK_COOKIE);
  return res;
});
