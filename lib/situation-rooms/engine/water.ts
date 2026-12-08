/**
 * Gerechnetes Wasser vor Fotoaussichten: Wellen in mehreren Größen, Fresnel-Spiegelung dessen, was
 * das Foto ringsum zeigt. `mirror(p, r)` liefert der jeweilige Shader (Häuserfronten oder Rundbild).
 */
export const WAVES = /* glsl */ `
float h1(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(h1(i), h1(i + vec2(1, 0)), f.x), mix(h1(i + vec2(0, 1)), h1(i + vec2(1, 1)), f.x), f.y);
}
vec2 slope(vec2 p) {
  vec2 e = vec2(0.35, 0.0);
  return vec2(noise(p + e) - noise(p - e), noise(p + e.yx) - noise(p - e.yx));
}`;

/** Farbe des Wassers (Bildwert) an Punkt p, Blickrichtung v, Entfernung dist; `amp`: Wellenstärke */
export const WATER_LIGHT = /* glsl */ `
vec3 waterLight(vec3 p, vec3 v, float dist, float amp0, vec3 deep) {
  float foot = dist * 0.0012 / max(-v.y, 0.02);
  vec2 q = p.xz;
  vec2 n = vec2(0.0);
  float amp = amp0, len = 2.6, lost = 0.0;
  for (int i = 0; i < 5; i++) {
    float keep = clamp(1.6 - foot / len * 2.5, 0.0, 1.0);
    n += slope(q / len + float(i) * 7.3) * amp * keep;
    lost += amp * (1.0 - keep);
    len *= 0.52;
    amp *= 0.74;
    q = mat2(0.8, -0.6, 0.6, 0.8) * q;
  }
  vec3 N = normalize(vec3(n.x, 1.0, n.y));
  vec3 R = reflect(v, N);
  R.y = abs(R.y) + 0.004;
  vec3 acc = vec3(0.0);
  // ungelöste kleine Wellen ziehen die Spiegelung in die Länge
  for (int k = 0; k < 5; k++) {
    vec3 r = R;
    r.y = max(0.004, r.y + (float(k) - 1.2) * (lost * 0.55 + 0.004));
    acc += mirror(p, normalize(r));
  }
  acc /= 5.0;
  float fr = 0.02 + 0.98 * pow(1.0 - clamp(dot(-v, N), 0.0, 1.0), 5.0);
  fr = min(fr * 1.15 + 0.1, 0.92);
  return mix(deep, acc * vec3(0.86, 0.9, 0.86), fr);
}`;
