import brutMetiers from "@/data/metiers.json";
import brutLoyers from "@/data/loyers.json";
import brutTension from "@/data/tension.json";
import progression from "@/data/progression.json";
import promotions from "@/data/promotions.json";
import type { Departement, Evolution, Metier, Ville } from "@/types";

export const METIERS = brutMetiers as unknown as Metier[];
export const VILLES = brutLoyers.villes as Ville[];
const DEPARTEMENTS = brutLoyers.departements as Record<string, Departement>;
const TENSIONS = brutTension as unknown as Record<
  string,
  { france: [number, number]; departements: Record<string, [number, number]> }
>;

/** Smic net mensuel indicatif au 1er décembre 2026, plancher des estimations de salaire. */
export const SMIC_NET = 1502;
/** Dernières promotions InserSup publiées, choisies par la chaîne de données : les salaires sortent après les taux d'emploi. */
export const PROMOS: { salaires: number; emploi: number } = promotions;
/** Empreinte des formations exposées : une copie gardée par le navigateur sous une autre version est ignorée. */
export const VERSION_DONNEES: string = promotions.version;
/** Variation habituelle du salaire d'une même formation d'une année à l'autre, en euros. */
export const ECART_SALAIRE: number = promotions.ecart_salaire;

/** Hausse moyenne des salaires après le diplôme, hors inflation (InserSup puis Céreq). */
export const EVOLUTION: Evolution = { premiere: progression.premiere, ensuite: progression.ensuite, avance: null };
/** Promotions InserSup sur lesquelles la première hausse est mesurée. */
export const PROMOS_HAUSSE: string[] = progression.promos;

/** Évolution d'une école : la hausse moyenne, plus ou moins son avance mesurée. */
export const evolutionEcole = (avance: number | null): Evolution =>
  (avance === null ? EVOLUTION : { ...EVOLUTION, premiere: Math.round(((1 + EVOLUTION.premiere) * (1 + avance) - 1) * 1e4) / 1e4, avance });

export const metierParId = (id: string | null) => METIERS.find((m) => m.id === id) ?? null;
export const villeParInsee = (insee: string | null) => VILLES.find((v) => v.insee === insee) ?? null;
export const departement = (code: string): Departement | null => DEPARTEMENTS[code] ?? null;

/** Salaire national de sortie, ajusté à l'écart de salaire INSEE du département. */
export function salaireLocal(metier: Metier, codeDepartement: string) {
  const national = metier.salaire_debutant_net_fallback;
  const dep = departement(codeDepartement);
  const indice = metier.salaire_national
    ? 1
    : ((metier.csp === "cadres" ? dep?.indice_cadres : dep?.indice_intermediaires) ?? 1);
  return { montant: Math.max(SMIC_NET, Math.round((national * indice) / 10) * 10), indice, national };
}

export interface Tension {
  niveau: 1 | 2 | 3 | 4 | 5;
  pourcentage: number;
  projets: number;
  portee: "departement" | "france";
}

const niveauTension = (pct: number): Tension["niveau"] =>
  pct < 30 ? 1 : pct < 40 ? 2 : pct < 50 ? 3 : pct < 60 ? 4 : 5;

export const LIBELLES_TENSION = {
  1: "Très concurrentiel", 2: "Concurrentiel", 3: "Équilibré", 4: "Recherché", 5: "Très recherché",
} as const;

/** Part des projets de recrutement jugés difficiles : département si publiable, sinon France. */
export function tensionLocale(metierId: string, codeDepartement: string): Tension {
  const t = TENSIONS[metierId];
  const local = t.departements[codeDepartement];
  const [projets, pourcentage] = local ?? t.france;
  return { niveau: niveauTension(pourcentage), pourcentage, projets, portee: local ? "departement" : "france" };
}
