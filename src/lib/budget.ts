import type { Budget, Metier, TailleLogement, Ville } from "@/types";
import { VILLES, salaireLocal } from "./donnees";

export const SURFACES: Record<TailleLogement, { label: string; m2: number }> = {
  studio: { label: "Studio", m2: 25 },
  t2: { label: "T2", m2: 40 },
  t3: { label: "T3", m2: 62 },
};

/** Charges mensuelles estimées, modifiables. Les loyers sont déjà charges comprises. */
export const BUDGET_DEFAUT: Budget = { logement: "studio", energie: 80, transport: 65, assurances: 75 };

export const chargesFixes = (b: Budget) => b.energie + b.transport + b.assurances;

export function loyerEstime(ville: Ville, taille: TailleLogement): number | null {
  const m2 = taille === "t3" ? ville.loyer_t3 : ville.loyer_t1t2;
  return m2 === null ? null : Math.round((m2 * SURFACES[taille].m2) / 5) * 5;
}

export type Viabilite = "confortable" | "tendu" | "critique";

export interface ResteAVivre {
  salaire: number;
  loyer: number;
  charges: number;
  pret: number;
  reste: number;
  /** loyer / salaire */
  effort: number;
  viabilite: Viabilite;
}

/** Repère des bailleurs : un loyer au-delà du tiers du salaire met le budget sous tension. */
export function viabilite(reste: number, effort: number): Viabilite {
  if (reste < 500 || effort > 0.45) return "critique";
  if (reste < 850 || effort > 1 / 3) return "tendu";
  return "confortable";
}

export function resteAVivre(salaire: number, ville: Ville, budget: Budget, pret = 0): ResteAVivre | null {
  const loyer = loyerEstime(ville, budget.logement);
  if (loyer === null) return null;
  const charges = chargesFixes(budget);
  const reste = Math.round(salaire - loyer - charges - pret);
  const effort = loyer / salaire;
  return { salaire, loyer, charges, pret: Math.round(pret), reste, effort, viabilite: viabilite(reste, effort) };
}

export interface Alternative extends ResteAVivre {
  ville: Ville;
  gain: number;
}

/**
 * Villes où le même métier laisse plus d'argent en fin de mois.
 * `ajustement` conserve l'écart entre le salaire choisi et l'estimation locale de départ.
 */
export function villesAlternatives(
  metier: Metier, ville: Ville, budget: Budget, actuel: ResteAVivre, pret = 0, nombre = 3,
): Alternative[] {
  const ajustement = actuel.salaire / salaireLocal(metier, ville.departement).montant;
  return VILLES.filter((v) => v.insee !== ville.insee)
    .flatMap((v) => {
      const r = resteAVivre(Math.round((salaireLocal(metier, v.departement).montant * ajustement) / 10) * 10, v, budget, pret);
      return r && r.reste > actuel.reste ? [{ ...r, ville: v, gain: r.reste - actuel.reste }] : [];
    })
    .sort((x, y) => y.reste - x.reste)
    .slice(0, nombre);
}
