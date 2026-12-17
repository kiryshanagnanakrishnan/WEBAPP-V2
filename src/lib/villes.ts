import type { Ville } from "@/types";
import { villeParInsee } from "./donnees";

interface ReponseAdresse {
  features: {
    geometry: { coordinates: [number, number] };
    properties: { name: string; citycode: string; postcode: string; context: string; population?: number };
  }[];
}

/** L'API Adresse historique, puis son successeur sur la Géoplateforme si elle ne répond pas. */
const SERVICES = ["https://api-adresse.data.gouv.fr/search/", "https://data.geopf.fr/geocodage/search"];

export type CommuneTrouvee = Omit<Ville, "loyer_t1t2" | "loyer_t3" | "source_loyer">;

/** "2A004" → "2A", "97411" → "974", "69123" → "69" */
export const departementDe = (insee: string) => (insee.startsWith("97") ? insee.slice(0, 3) : insee.slice(0, 2));

export async function chercherCommunes(q: string, signal: AbortSignal): Promise<CommuneTrouvee[]> {
  const params = new URLSearchParams({ q, type: "municipality", limit: "5" });
  let derniere: unknown;
  for (const service of SERVICES) {
    try {
      const res = await fetch(`${service}?${params}`, { signal });
      if (!res.ok) throw new Error(`API Adresse HTTP ${res.status}`);
      const { features } = (await res.json()) as ReponseAdresse;
      return features.map(({ geometry, properties: p }) => ({
        insee: p.citycode, nom: p.name, departement: departementDe(p.citycode), code_postal: p.postcode,
        lon: geometry.coordinates[0], lat: geometry.coordinates[1], population: p.population,
      }));
    } catch (e) {
      if (signal.aborted) throw e;
      derniere = e;
    }
  }
  throw derniere;
}

/** Complète une commune avec son loyer officiel, ou la moyenne du département à défaut. */
export async function completer(c: CommuneTrouvee): Promise<Ville> {
  const connue = villeParInsee(c.insee);
  if (connue) return connue;
  const res = await fetch(`/api/loyer?insee=${c.insee}&departement=${c.departement}`);
  if (!res.ok) throw new Error(`Loyer HTTP ${res.status}`);
  return { ...c, ...(await res.json()) };
}

/** Retrouve une commune à partir de son code INSEE (lien partagé). */
export async function villeDepuisInsee(insee: string): Promise<Ville | null> {
  const connue = villeParInsee(insee);
  if (connue) return connue;
  const res = await fetch(`https://geo.api.gouv.fr/communes/${insee}?fields=nom,code,centre,codesPostaux,population,codeDepartement`);
  if (!res.ok) return null;
  const c = await res.json();
  return completer({
    insee: c.code, nom: c.nom, departement: c.codeDepartement, code_postal: c.codesPostaux[0],
    lon: c.centre.coordinates[0], lat: c.centre.coordinates[1], population: c.population,
  });
}
