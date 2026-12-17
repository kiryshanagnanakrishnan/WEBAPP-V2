/**
 * Prépare la géographie du globe : pays voisins, départements.
 *   npm run build:globe
 * Sources : Natural Earth (world-atlas), contours administratifs Etalab.
 */
import { readFile, writeFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { geoDistance, geoBounds, geoArea } from "d3-geo";
import { feature } from "topojson-client";
import { topology } from "topojson-server";
import { presimplify, simplify, quantile } from "topojson-simplify";

const require = createRequire(import.meta.url);
const lire = async (nom) => JSON.parse(await readFile(require.resolve(`world-atlas/${nom}`), "utf8"));
const SORTIE = new URL("../src/data/", import.meta.url);

const pays = await lire("countries-50m.json");
const FRANCE = [2.5, 46.6];
const voisins = feature(pays, pays.objects.countries).features.filter((f) => {
  if (f.properties.name === "France") return false;
  const [[x0, y0], [x1, y1]] = geoBounds(f);
  const proche = [Math.min(Math.max(FRANCE[0], x0), x1), Math.min(Math.max(FRANCE[1], y0), y1)];
  return x0 < x1 && geoDistance(FRANCE, proche) < 0.2 && x1 - x0 < 40;
});

const url = "https://etalab-datasets.geo.data.gouv.fr/contours-administratifs/2025/geojson/departements-1000m.geojson";
const res = await fetch(url);
if (!res.ok) throw new Error(`Départements : HTTP ${res.status}`);
const dep = await res.json();
// d3-geo attend des anneaux extérieurs dans le sens horaire. Un polygone à l'envers couvre
// tout le reste de la sphère : on retourne donc ceux dont l'aire dépasse une demi-sphère.
const redresser = (g) => {
  const polygones = (g.type === "Polygon" ? [g.coordinates] : g.coordinates).map((p) =>
    geoArea({ type: "Polygon", coordinates: p }) > 2 * Math.PI ? p.map((r) => [...r].reverse()) : p);
  return { type: "MultiPolygon", coordinates: polygones };
};
const departements = dep.features.map((f) => ({ type: "Feature", properties: { code: f.properties.code }, geometry: redresser(f.geometry) }));

const alleger = (nom, features, q) => {
  const t = presimplify(topology({ [nom]: { type: "FeatureCollection", features } }, 2e4));
  return simplify(t, quantile(t, q));
};
const carte = { departements: alleger("d", departements, 0.5), voisins: alleger("v", voisins.map((f) => ({ type: "Feature", properties: {}, geometry: redresser(f.geometry) })), 0.6) };
await writeFile(new URL("globe-carte.json", SORTIE), JSON.stringify(carte));
// La simplification peut dégénérer un petit anneau : contrôle final sur ce que lira le navigateur.
for (const [cle, t] of Object.entries(carte)) for (const f of feature(t, Object.values(t.objects)[0]).features)
  if (f.geometry && geoArea(f) > 1) throw new Error(`Contour inversé dans ${cle} : ${f.properties.code ?? ""}`);
console.log(`${departements.length} départements, ${voisins.length} voisins, carte ${(JSON.stringify(carte).length / 1024).toFixed(0)} Ko`);
