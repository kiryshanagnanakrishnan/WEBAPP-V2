import type { Budget, Chiffres, Evolution, Frais, Parcours, TailleLogement } from "@/types";
import { BUDGET_DEFAUT } from "./budget";
import { EVOLUTION } from "./donnees";
import { avecOrigine, estModifie, regionConnue, specialiteDe } from "./parcours";

/** Scénario compact transporté dans l'URL. Aucune donnée personnelle n'y figure. */
export interface Scenario {
  metier: string;
  ville: string;
  a: Parcours;
  b: Parcours;
  budget: Budget;
}

const TYPES = ["public", "alternance", "prive"] as const;
const SOURCES = ["insersup", "estimation", "manuel", "ajuste"] as const;
const LOGEMENTS: TailleLogement[] = ["studio", "t2", "t3"];

const borner = (v: unknown, min: number, max: number, defaut: number) => {
  const n = Number(v);
  return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : defaut;
};

const versChiffres = (p: Chiffres) => [
  p.duree, p.fraisAnnuels, p.remuneration, p.pret.montant, p.pret.taux, p.pret.dureeAnnees, p.salaireSortie, SOURCES.indexOf(p.sourceSalaire),
];

const versEvolution = (e?: Evolution) => (e ? [e.premiere, e.ensuite, e.avance] : 0);

const PORTEES = ["formation", "ecole", "national"] as const;
const ORIGINES_FRAIS = ["Onisep", "site de l'école", "site de l'université"];
const versFrais = (f: Frais) => [f.annees, f.bornes ?? 0, f.rentree, PORTEES.indexOf(f.portee), ORIGINES_FRAIS.indexOf(f.source)];

const versFormation = ({ region, frais, quarts, apprentis }: NonNullable<Parcours["formation"]>) => [
  region, frais ? versFrais(frais) : 0, ...(quarts ? [quarts] : apprentis ? [0] : []), ...(apprentis ? [[apprentis.salaire, apprentis.quarts ?? 0]] : []),
];

/**
 * Le 12e élément porte les valeurs de départ : 0 si rien n'a été changé, null si elles sont inconnues.
 * Les 13e et 14e portent l'évolution du salaire, réglée puis de départ, le 15e la spécialité, le 16e la formation réelle,
 * le 17e le même parcours sans alternance. Les anciens liens s'arrêtent avant.
 */
const versListe = (p: Parcours): unknown[] => [
  p.intitule, TYPES.indexOf(p.type), ...versChiffres(p), p.niveau ?? 0, p.origine ? (estModifie(p) ? versChiffres(p.origine) : 0) : null,
  versEvolution(p.evolution), p.origine && estModifie(p) ? versEvolution(p.origine.evolution) : 0,
  ...(p.specialite !== undefined ? [[p.specialite, p.salaireEcole ?? 0, p.origine?.specialite ?? null]] : p.formation || p.horsAlternance ? [0] : []),
  ...(p.formation ? [versFormation(p.formation)] : p.horsAlternance ? [0] : []),
  ...(p.horsAlternance ? [versListe(p.horsAlternance)] : []),
];

const depuisEvolution = (l: unknown): { evolution?: Evolution } => (Array.isArray(l) && l.length === 3
  ? { evolution: { premiere: borner(l[0], -0.2, 0.5, EVOLUTION.premiere), ensuite: borner(l[1], -0.1, 0.2, EVOLUTION.ensuite), avance: l[2] === null ? null : borner(l[2], -0.1, 0.1, 0) } }
  : {});

function depuisFrais(l: unknown): { frais?: Frais } {
  if (!Array.isArray(l) || !Array.isArray(l[0]) || !l[0].length || l[0].length > 3) return {};
  const prix = (v: unknown) => borner(v, 0, 30000, 0);
  return {
    frais: {
      annees: l[0].map(prix), ...(Array.isArray(l[1]) && l[1].length === 2 ? { bornes: [prix(l[1][0]), prix(l[1][1])] } : {}),
      rentree: Math.round(borner(l[2], 2020, 2040, 2026)), portee: PORTEES[borner(l[3], 0, 2, 1)] ?? "ecole", source: ORIGINES_FRAIS[borner(l[4], 0, 2, 0)] ?? "Onisep",
    },
  };
}

const depuisQuarts = (l: unknown): { quarts?: [number, number] } =>
  (Array.isArray(l) && l.length === 2 ? { quarts: [borner(l[0], 0.4, 1, 0.9), borner(l[1], 1, 2.5, 1.15)] } : {});

const depuisApprentis = (l: unknown) => (Array.isArray(l) ? { apprentis: { salaire: borner(l[0], 1200, 6000, 2000), ...depuisQuarts(l[1]) } } : {});

const depuisChiffres = (l: unknown[]): Chiffres => ({
  duree: Math.round(borner(l[0], 1, 5, 2)),
  fraisAnnuels: borner(l[1], 0, 30000, 0),
  remuneration: borner(l[2], 0, 2000, 0),
  pret: { montant: borner(l[3], 0, 150000, 0), taux: borner(l[4], 0, 10, 4), dureeAnnees: Math.round(borner(l[5], 1, 10, 6)) },
  salaireSortie: borner(l[6], 1200, 6000, 2000),
  sourceSalaire: SOURCES[borner(l[7], 0, 3, 2)] ?? "manuel",
});

const specialiteSure = (v: unknown) => (typeof v === "string" ? specialiteDe(v) : null);

function depuisListe(l: unknown, imbrique = false): Parcours | null {
  if (!Array.isArray(l) || l.length < 10) return null;
  const avant = imbrique ? null : depuisListe(l[16], true);
  const p: Parcours = {
    intitule: String(l[0]).slice(0, 80) || "Parcours",
    type: TYPES[borner(l[1], 0, 2, 0)] ?? "public",
    ...depuisChiffres(l.slice(2, 10)),
    ...(l[10] === 3 || l[10] === 5 ? { niveau: l[10] } : {}),
    ...depuisEvolution(l[12]),
    ...(Array.isArray(l[14]) ? { specialite: specialiteSure(l[14][0]), ...(l[14][1] ? { salaireEcole: borner(l[14][1], 1200, 6000, 2000) } : {}) } : {}),
    ...(Array.isArray(l[15]) ? { formation: { region: regionConnue(l[15][0]) ? l[15][0] : null, ...depuisFrais(l[15][1]), ...depuisQuarts(l[15][2]), ...depuisApprentis(l[15][3]) } } : {}),
    ...(avant ? { horsAlternance: avant } : {}),
  };
  if (Array.isArray(l[11]) && l[11].length === 8) return { ...p, origine: { ...depuisChiffres(l[11]), ...depuisEvolution(l[13]), ...(Array.isArray(l[14]) ? { specialite: specialiteSure(l[14][2]) } : {}) } };
  return l[11] === 0 ? avecOrigine(p) : p;
}

export function encoder(s: Scenario): string {
  const b = s.budget;
  const json = JSON.stringify([1, s.metier, s.ville, versListe(s.a), versListe(s.b), [LOGEMENTS.indexOf(b.logement), b.energie, b.transport, b.assurances]]);
  const octets = new TextEncoder().encode(json);
  return btoa(String.fromCharCode(...octets)).replaceAll("+", "-").replaceAll("/", "_").replaceAll("=", "");
}

/** Un lien reçu n'est jamais digne de confiance : tout est borné, et un lien abîmé renvoie null. */
export function decoder(texte: string): Scenario | null {
  try {
    const octets = Uint8Array.from(atob(texte.replaceAll("-", "+").replaceAll("_", "/")), (c) => c.charCodeAt(0));
    const [version, metier, ville, a, b, budget] = JSON.parse(new TextDecoder().decode(octets));
    const [pa, pb] = [depuisListe(a), depuisListe(b)];
    if (version !== 1 || !pa || !pb || !Array.isArray(budget) || !/^\d[\dAB]\d{3}$/.test(String(ville))) return null;
    return {
      metier: String(metier), ville: String(ville), a: pa, b: pb,
      budget: {
        logement: LOGEMENTS[borner(budget[0], 0, 2, 0)] ?? "studio",
        energie: borner(budget[1], 0, 400, BUDGET_DEFAUT.energie),
        transport: borner(budget[2], 0, 500, BUDGET_DEFAUT.transport),
        assurances: borner(budget[3], 0, 400, BUDGET_DEFAUT.assurances),
      },
    };
  } catch {
    return null;
  }
}
