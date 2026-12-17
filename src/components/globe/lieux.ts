import type { GeometryCollection } from "geojson";

/** Noms posés sur le globe de l'accueil. */
export const ZONES: { lignes: string[]; lon: number; lat: number; ocean?: boolean }[] = [
  { lignes: ["EUROPE"], lon: 29, lat: 49 },
  { lignes: ["AFRIQUE"], lon: 20, lat: 13 },
  { lignes: ["ASIE"], lon: 92, lat: 47 },
  { lignes: ["AMÉRIQUE", "DU NORD"], lon: -101, lat: 47 },
  { lignes: ["AMÉRIQUE", "DU SUD"], lon: -57, lat: -10 },
  { lignes: ["OCÉANIE"], lon: 134, lat: -22 },
  { lignes: ["Océan", "Atlantique Nord"], lon: -47, lat: 33, ocean: true },
  { lignes: ["Océan", "Atlantique Sud"], lon: -15, lat: -24, ocean: true },
  { lignes: ["Océan Indien"], lon: 77, lat: -18, ocean: true },
  { lignes: ["Océan", "Pacifique Nord"], lon: -160, lat: 30, ocean: true },
  { lignes: ["Océan", "Pacifique Sud"], lon: -128, lat: -26, ocean: true },
  { lignes: ["Océan Pacifique"], lon: 158, lat: 22, ocean: true },
];

/** Nom, longitude, latitude, rang (1 visible partout, 2 et plus sur un grand globe), nom à gauche du point. */
export const VILLES_MONDE: [string, number, number, number, boolean?][] = [
  ["Paris", 2.35, 48.86, 9], // le point bleu la marque déjà
  ["Londres", -0.13, 51.51, 2, true], ["Madrid", -3.7, 40.42, 1, true], ["Rome", 12.5, 41.9, 1], ["Berlin", 13.4, 52.52, 2],
  ["Stockholm", 18.07, 59.33, 2], ["Moscou", 37.62, 55.75, 1], ["Istanbul", 28.98, 41.01, 2], ["Alger", 3.06, 36.75, 2],
  ["Casablanca", -7.6, 33.57, 2, true], ["Le Caire", 31.24, 30.04, 1], ["Dakar", -17.4, 14.7, 1, true], ["Abidjan", -4, 5.35, 2],
  ["Lagos", 3.4, 6.5, 3], ["Nairobi", 36.8, -1.3, 1], ["Kinshasa", 15.3, -4.3, 2], ["Le Cap", 18.4, -33.9, 1], ["Antananarivo", 47.5, -18.9, 2],
  ["Riyad", 46.7, 24.7, 2], ["Dubaï", 55.3, 25.2, 3], ["Téhéran", 51.4, 35.7, 2], ["Delhi", 77.2, 28.6, 1], ["Bombay", 72.9, 19.1, 2, true],
  ["Pékin", 116.4, 39.9, 1], ["Shanghai", 121.5, 31.2, 2], ["Tokyo", 139.7, 35.7, 1], ["Séoul", 127, 37.6, 2], ["Bangkok", 100.5, 13.75, 2],
  ["Singapour", 103.8, 1.35, 1], ["Jakarta", 106.8, -6.2, 2], ["Sydney", 151.2, -33.9, 1], ["Perth", 115.9, -31.95, 2, true],
  ["New York", -74, 40.7, 1], ["Montréal", -73.6, 45.5, 2], ["Los Angeles", -118.2, 34.05, 1, true], ["Mexico", -99.1, 19.4, 1],
  ["Bogota", -74.1, 4.7, 2], ["Lima", -77, -12, 1, true], ["São Paulo", -46.6, -23.5, 1], ["Buenos Aires", -58.4, -34.6, 2],
  ["Reykjavik", -21.9, 64.1, 2], ["Cayenne", -52.3, 4.9, 3], ["Nouméa", 166.4, -22.3, 2],
];

/** Équateur et tropiques. */
export const CERCLES: GeometryCollection = {
  type: "GeometryCollection",
  geometries: [0, 23.44, -23.44].map((lat) => ({ type: "LineString", coordinates: Array.from({ length: 121 }, (_, i) => [-180 + i * 3, lat]) })),
};
