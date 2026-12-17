/**
 * Peint la surface du globe de l'accueil (projection équirectangulaire), dans l'esprit d'un plan.
 *   npm run build:texture
 * Côtes et frontières : Natural Earth (world-atlas). Végétation, déserts et fonds marins sont une
 * illustration : des zones climatiques posées à la main, pas une donnée mesurée.
 */
import { readFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { geoEquirectangular, geoPath } from "d3-geo";
import sharp from "sharp";
import { feature, mesh } from "topojson-client";

const require = createRequire(import.meta.url);
const monde = JSON.parse(await readFile(require.resolve("world-atlas/countries-50m.json"), "utf8"));
const L = 4096, H = 2048;

const chemin = geoPath(geoEquirectangular().translate([L / 2, H / 2]).scale(L / (2 * Math.PI)).precision(0.1));
const svg = (corps) => Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${L}" height="${H}"><rect width="100%" height="100%" fill="#000"/>${corps}</svg>`);
const gris = async (corps, flou) => {
  let image = sharp(svg(corps)).extractChannel("red");
  if (flou) image = sharp(await image.png().toBuffer()).blur(flou).extractChannel(0);
  return image.raw().toBuffer();
};
const terres = `<path d="${chemin(feature(monde, monde.objects.land))}" fill="#fff"/>`;
const frontieres = `<path d="${chemin(mesh(monde, monde.objects.countries, (a, b) => a !== b))}" fill="none" stroke="#fff" stroke-width="1.5"/>`;
// Dorsales océaniques, tracées à grands traits : elles donnent du relief au fond.
const DORSALES = [
  [[-18, 72], [-12, 66], [-22, 63], [-34, 56], [-30, 48], [-29, 40], [-38, 33], [-45, 24], [-44, 14], [-30, 1], [-14, -4], [-14, -20], [-13, -34], [-8, -48], [0, -54]],
  [[0, -54], [22, -52], [42, -42], [60, -32], [70, -22], [67, -8], [66, 4], [58, 12]],
  [[70, -24], [80, -38], [100, -49], [130, -50], [158, -60]],
  [[-175, -64], [-140, -56], [-113, -48], [-111, -28], [-106, -8], [-104, 8]],
];
const projette = ([lon, lat]) => `${((lon + 180) / 360) * L},${((90 - lat) / 180) * H}`;
const dorsales = DORSALES.map((d) => `<polyline points="${d.map(projette).join(" ")}" fill="none" stroke="#fff" stroke-width="20" stroke-linejoin="round"/>`).join("");

const [terre, cote, plateau, large, frontiere, dorsale] = await Promise.all([
  gris(terres), gris(terres, 5), gris(terres, 24), gris(terres, 70), gris(frontieres), gris(dorsales, 13),
]);

// Bruit fractal sur la sphère : aucune couture à 180°, aucun étirement aux pôles.
const hache = (x, y, z) => { const n = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453; return n - Math.floor(n); };
const lisse = (t) => t * t * (3 - 2 * t);
const mixe = (a, b, t) => a + (b - a) * t;
function bruit(x, y, z) {
  const [i, j, k] = [Math.floor(x), Math.floor(y), Math.floor(z)];
  const [u, v, w] = [lisse(x - i), lisse(y - j), lisse(z - k)];
  const coin = (a, b, c) => hache(i + a, j + b, k + c);
  return mixe(mixe(mixe(coin(0, 0, 0), coin(1, 0, 0), u), mixe(coin(0, 1, 0), coin(1, 1, 0), u), v),
    mixe(mixe(coin(0, 0, 1), coin(1, 0, 1), u), mixe(coin(0, 1, 1), coin(1, 1, 1), u), v), w);
}
const fbm = (x, y, z, n) => { let s = 0, a = 0.5; for (let o = 0; o < n; o++) { s += a * bruit(x, y, z); x *= 2.03; y *= 2.03; z *= 2.03; a /= 2; } return s; };

// [longitude, latitude, demi-largeur, demi-hauteur, force]
const DESERTS = [
  [-5, 24, 13, 8, 1.15], [12, 24, 14, 8, 1.2], [26, 25, 11, 8, 1.2], [45, 24, 11, 9, 1.15], [56, 29, 10, 6, 0.95], [64, 29, 7, 5, 0.85], [72, 27, 5, 4, 0.65],
  [46, 7, 6, 6, 0.6], [60, 42, 11, 5, 0.75], [83, 39, 10, 4, 1], [103, 42, 12, 5, 0.95], [90, 33, 11, 4.5, 0.7], [44, 34, 6, 4, 0.75],
  [126, -25, 13, 7.5, 0.95], [139, -27, 8, 7, 0.85], [20, -25, 6, 6, 0.75], [15, -22, 3, 7, 0.75], [-69, -42, 4, 10, 0.75], [-69, -23, 3.5, 8, 0.9],
  [-112, 36, 7, 6, 0.75], [-106, 29, 6, 6, 0.65], [-113, 28, 3, 5, 0.6], [35, 31, 3, 3, 0.6],
];
const FORETS = [[-62, -5, 14, 10, 1], [22, 0, 10, 6, 0.9], [108, 2, 14, 9, 0.85], [143, -5, 7, 4, 0.9], [-55, -14, 10, 7, 0.4], [100, 60, 45, 8, 0.5], [-95, 54, 34, 6, 0.5], [-80, 40, 9, 8, 0.35], [105, 25, 10, 7, 0.45], [-123, 48, 4, 8, 0.5]];
const GLACES = [[-42, 73, 17, 13, 1.7], [-80, 79, 18, 4, 1.1], [60, 79, 9, 4, 0.9], [18, 79, 9, 3, 1], [100, 80, 10, 3, 0.9], [-18.5, 64.6, 3, 1, 0.7]];
const MONTS = [[84, 30, 11, 2.6, 0.9], [75, 37, 7, 3, 0.8], [10, 46.4, 4, 1.1, 0.7], [-71, -18, 3, 14, 0.5], [-76, -4, 2.5, 8, 0.4], [-114, 46, 6, 9, 0.5], [44, 42, 5, 1.4, 0.5], [-126, 56, 6, 5, 0.4], [40, 9, 4, 4, 0.4]];
const somme = (zones, lon, lat) => {
  let s = 0;
  for (const [x, y, l, h, f] of zones) {
    const d = ((lon - x) / l) ** 2 + ((lat - y) / h) ** 2;
    if (d < 9) s += f * Math.exp(-d * 0.8);
  }
  return s;
};
const borne = (v) => Math.max(0, Math.min(1, v));
const pente = (a, b, v) => lisse(borne((v - a) / (b - a)));
const C = {
  abysse: [41, 111, 186], ocean: [62, 139, 210], haut: [112, 183, 233], cote: [160, 214, 244],
  plaine: [186, 216, 146], foret: [116, 178, 103], boreal: [140, 190, 124], steppe: [222, 217, 164], sable: [246, 226, 196], rose: [240, 206, 178],
  toundra: [206, 212, 180], glace: [250, 252, 253], mont: [205, 189, 154], frontiere: [148, 112, 160],
};
const image = Buffer.alloc(L * H * 3);
const p = [0, 0, 0];
const vers = (c, t) => { for (let i = 0; i < 3; i++) p[i] += (c[i] - p[i]) * t; };

for (let y = 0; y < H; y++) {
  const lat = 90 - ((y + 0.5) / H) * 180, cl = Math.cos((lat * Math.PI) / 180), sz = Math.sin((lat * Math.PI) / 180);
  for (let x = 0; x < L; x++) {
    const i = y * L + x, lon = ((x + 0.5) / L) * 360 - 180, a = (lon * Math.PI) / 180;
    const [X, Y] = [cl * Math.cos(a), cl * Math.sin(a)];
    const gros = fbm(X * 5 + 9, Y * 5 + 9, sz * 5 + 9, 4) - 0.47, fin = fbm(X * 26 + 40, Y * 26 + 40, sz * 26 + 40, 3) - 0.44;
    const t = terre[i] / 255;
    for (let k = 0; k < 3; k++) p[k] = C.abysse[k];
    if (t < 1) {
      vers(C.ocean, borne(0.45 + gros * 1.5 + (large[i] / 255) * 0.9));
      vers(C.haut, borne((dorsale[i] / 255) * (0.45 + fin * 2)) * 0.55);
      vers(C.haut, pente(0.02, 0.4, plateau[i] / 255 + gros * 0.12));
      vers(C.cote, pente(0.04, 0.5, cote[i] / 255) * 0.8);
      vers(C.glace, pente(74, 88, lat + gros * 14) * 0.55);
    }
    if (t > 0) {
      const mer = [...p];
      const [lo, la] = [lon + gros * 13, lat + (gros + fin * 0.5) * 8];
      const sec = somme(DESERTS, lo, la);
      for (let k = 0; k < 3; k++) p[k] = C.plaine[k];
      vers(C.boreal, pente(46, 60, la));
      vers(C.foret, borne(somme(FORETS, lo, la)) * 0.9);
      vers(C.steppe, pente(0.16, 0.5, sec));
      vers(C.sable, pente(0.45, 0.85, sec));
      vers(C.rose, pente(0.85, 1.5, sec + fin * 1.2) * 0.75);
      vers(C.mont, borne(somme(MONTS, lon + gros * 5, lat + fin * 3)) * 0.7);
      vers(C.toundra, pente(63, 72, la));
      vers(C.glace, borne(pente(0.4, 0.8, somme(GLACES, lo, la)) + pente(-62, -66, lat)));
      // Léger modelé : une lumière venue du nord-ouest sur le bruit fin.
      for (let k = 0; k < 3; k++) p[k] *= 1 + fin * 0.13;
      vers(C.frontiere, (frontiere[i] / 255) * 0.72);
      for (let k = 0; k < 3; k++) p[k] = mer[k] + (p[k] - mer[k]) * t;
    }
    for (let k = 0; k < 3; k++) image[3 * i + k] = Math.max(0, Math.min(255, Math.round(p[k])));
  }
}
const brut = { raw: { width: L, height: H, channels: 3 } };
const grand = await sharp(image, brut).webp({ quality: 74, effort: 6 }).toFile("public/globe.webp");
const petit = await sharp(image, brut).resize(2048).webp({ quality: 74, effort: 6 }).toFile("public/globe-2k.webp");
console.log(`globe.webp ${Math.round(grand.size / 1024)} Ko, globe-2k.webp ${Math.round(petit.size / 1024)} Ko`);
