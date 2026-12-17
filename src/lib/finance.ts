import type { Parcours } from "@/types";
import { EVOLUTION } from "./donnees";

/**
 * Moteur du Duel. Pas mensuel, calendrier commun aux deux parcours.
 *
 * Pendant les études : flux = rémunération − frais/12 − intérêts courus
 * Après le diplôme   : flux = salaire du moment (voir salaireApres) − intérêts
 *
 * On suit un patrimoine net : l'argent emprunté est compensé par la dette,
 * donc seuls les intérêts du prêt l'appauvrissent.
 * Tout est en euros constants : les salaires sont hors inflation, le coût du prêt aussi.
 * Hors calcul : impôt sur le revenu, et coût de la vie pendant les études (supposé identique).
 */

export const ANNEES_APRES_DIPLOME = 10;
/** Au-delà de l'horizon affiché, jusqu'où chercher le moment où un parcours passe enfin devant. */
export const ANNEES_MAX = 25;
/** Inflation annuelle supposée pour le prêt : l'objectif de la Banque centrale européenne. */
export const INFLATION = 0.02;

export interface Courbe {
  /** Patrimoine net cumulé à la fin de chaque mois, index 0 = début des études. */
  cumul: number[];
  moisDiplome: number;
  /** Mensualité réellement versée après le diplôme, 0 sans prêt. */
  mensualite: number;
  /** Mois où le prêt est soldé, null sans prêt. */
  finPret: number | null;
  coutTotal: number;
  /** Coût réel du prêt, inflation déduite. */
  interets: number;
}

export function mensualitePret(capital: number, tauxAnnuel: number, dureeMois: number): number {
  if (capital <= 0 || dureeMois <= 0) return 0;
  const i = tauxAnnuel / 100 / 12;
  return i === 0 ? capital / dureeMois : (capital * i) / (1 - (1 + i) ** -dureeMois);
}

type Remunere = Pick<Parcours, "salaireSortie" | "evolution">;

/** Salaire après `annees` pleines d'emploi : la première hausse est propre au parcours, les suivantes au rythme annuel. */
export function salaireApres(p: Remunere, annees: number): number {
  const { premiere, ensuite } = p.evolution ?? EVOLUTION;
  return annees < 1 ? p.salaireSortie : p.salaireSortie * (1 + premiere) * (1 + ensuite) ** (annees - 1);
}

/** Salaire versé le n-ième mois d'emploi (1 = le premier). */
export const salaireAuMois = (p: Remunere, mois: number) => salaireApres(p, Math.floor(Math.max(0, mois - 1) / 12));

/** Salaire versé 10 ans après le diplôme. */
export const salaireDixAns = (p: Remunere) => salaireAuMois(p, ANNEES_APRES_DIPLOME * 12);

/** Rythme annuel qui mène au salaire voulu à 10 ans, sans toucher à la première hausse. */
export function viserDixAns(p: Parcours, cible: number): number {
  const { premiere } = p.evolution ?? EVOLUTION;
  return Math.round(((cible / (p.salaireSortie * (1 + premiere))) ** (1 / (ANNEES_APRES_DIPLOME - 2)) - 1) * 1e5) / 1e5;
}

export const horizonMois = (a: Parcours, b: Parcours) =>
  (Math.max(a.duree, b.duree) + ANNEES_APRES_DIPLOME) * 12;

/** Montant réellement empruntable : un prêt étudiant ne dépasse pas les frais de scolarité. */
export const pretPlafonne = (p: Parcours) => Math.min(p.pret.montant, p.fraisAnnuels * p.duree);

export function simuler(p: Parcours, horizon: number, attenteEmploi = 0): Courbe {
  const moisDiplome = p.duree * 12;
  const i = p.pret.taux / 100 / 12;
  const prix = (1 + INFLATION) ** (1 / 12);
  const dureePret = p.pret.dureeAnnees * 12;
  const emprunte = pretPlafonne(p);

  // Différé total : rien n'est remboursé avant le diplôme, les intérêts s'ajoutent à la dette.
  const detteAuDiplome = emprunte * (1 + i) ** moisDiplome;
  const mensualite = mensualitePret(detteAuDiplome, p.pret.taux, dureePret);

  const cumul = [0];
  let patrimoine = 0;
  let dette = emprunte;
  let interets = 0;

  for (let mois = 1; mois <= horizon; mois++) {
    const interet = dette * i;
    // L'inflation grignote la dette pendant que les intérêts la creusent : seul l'écart coûte vraiment.
    const cout = (dette * ((1 + i) / prix - 1)) / prix ** (mois - 1);
    interets += cout;
    if (mois <= moisDiplome) {
      dette += interet;
      patrimoine += p.remuneration - p.fraisAnnuels / 12 - cout;
    } else {
      dette = Math.max(0, dette + interet - mensualite);
      if (dette < 0.01) dette = 0;
      // Pendant la recherche d'emploi : aucun revenu compté, mais les intérêts courent.
      const moisEmploi = mois - moisDiplome - attenteEmploi;
      const salaire = moisEmploi > 0 ? salaireAuMois(p, moisEmploi) : 0;
      patrimoine += salaire - cout;
    }
    cumul.push(patrimoine);
  }

  return {
    cumul, moisDiplome, mensualite,
    finPret: emprunte > 0 ? moisDiplome + dureePret : null,
    coutTotal: p.fraisAnnuels * p.duree + interets,
    interets,
  };
}

export interface Verdict {
  /** Parcours le plus coûteux, dont on cherche la rentabilité. */
  cher: "a" | "b";
  /** "immediat" : jamais derrière. "jamais" : encore derrière à l'horizon. */
  statut: "bascule" | "immediat" | "jamais";
  /** Mois (depuis le début des études) où le parcours cher passe devant et y reste. */
  moisBascule: number | null;
  /** Même instant, compté depuis le diplôme du parcours cher (peut être négatif). */
  moisApresDiplome: number | null;
  /** Rentable après l'horizon affiché : mois après le diplôme, null si ça n'arrive pas en 25 ans. */
  tardif: number | null;
  /** Diplôme du parcours cher : l'instant zéro de toutes les durées affichées. */
  moisRepere: number;
  /** Patrimoine du parcours cher moins celui de l'autre à l'horizon. */
  ecartFinal: number;
}

export interface Duel {
  a: Courbe;
  b: Courbe;
  horizon: number;
  verdict: Verdict;
}

/** Les courbes peuvent se croiser plusieurs fois : on retient le dernier mois passé derrière, -1 si jamais derrière. */
function dernierMoisDerriere(moi: number[], autre: number[]): number {
  for (let m = moi.length - 1; m >= 0; m--) if (moi[m] - autre[m] < -0.005) return m;
  return -1;
}

export function duel(a: Parcours, b: Parcours): Duel {
  const horizon = horizonMois(a, b);
  const ca = simuler(a, horizon);
  const cb = simuler(b, horizon);

  const cher: "a" | "b" = ca.coutTotal > cb.coutTotal ? "a" : "b";
  const [cheres, autres] = cher === "a" ? [ca, cb] : [cb, ca];

  const dernierDerriere = dernierMoisDerriere(cheres.cumul, autres.cumul);
  const statut = dernierDerriere === -1 ? "immediat" : dernierDerriere === horizon ? "jamais" : "bascule";
  const moisBascule = statut === "bascule" ? dernierDerriere + 1 : null;

  let tardif: number | null = null;
  if (statut === "jamais") {
    const loin = (Math.max(a.duree, b.duree) + ANNEES_MAX) * 12;
    const [la, lb] = [simuler(a, loin).cumul, simuler(b, loin).cumul];
    const d = dernierMoisDerriere(...(cher === "a" ? [la, lb] as const : [lb, la] as const));
    if (d !== loin) tardif = d + 1 - cheres.moisDiplome;
  }

  return {
    a: ca, b: cb, horizon,
    verdict: {
      cher, statut, moisBascule, tardif,
      moisApresDiplome: moisBascule === null ? null : moisBascule - cheres.moisDiplome,
      moisRepere: cheres.moisDiplome,
      ecartFinal: cheres.cumul[horizon] - autres.cumul[horizon],
    },
  };
}

export type Niveau = "bas" | "milieu" | "haut";
export interface Quarts { bas: number; haut: number }

/** Le parcours, avec le salaire du quart du bas ou du quart du haut de sa formation. Un niveau inconnu laisse le salaire du milieu. */
export const auNiveau = (p: Parcours, q: Quarts, n: Niveau): Parcours =>
  (n !== "bas" && n !== "haut" ? p : { ...p, salaireSortie: Math.round((p.salaireSortie * q[n]) / 10) * 10 });

export interface Place {
  id: Niveau;
  a: number;
  b: number;
  /** Mois après le diplôme où le parcours cher passe devant, null s'il n'y arrive pas en 25 ans. */
  mois: number | null;
}

/**
 * Le même duel à trois places dans l'échelle des salaires. Les deux parcours sont toujours à la même place :
 * opposer le haut de l'un au milieu de l'autre donnerait l'avantage au premier.
 */
export function fourchette(a: Parcours, b: Parcours, qa: Quarts, qb: Quarts): Place[] {
  return (["bas", "milieu", "haut"] as const).map((id) => {
    const [x, y] = [auNiveau(a, qa, id), auNiveau(b, qb, id)];
    const { statut, tardif, moisApresDiplome } = duel(x, y).verdict;
    return { id, a: x.salaireSortie, b: y.salaireSortie, mois: statut === "jamais" ? tardif : Math.max(0, moisApresDiplome ?? 0) };
  });
}

/** Du moment le plus tôt au plus tard, en mois depuis le début des études, coupé à l'horizon. Null s'il n'arrive jamais avant. */
export function zoneBascule(places: Place[], d: Duel): [number, number] | null {
  const mois = places.map((p) => (p.mois === null ? Infinity : p.mois + d.verdict.moisRepere));
  const debut = Math.min(...mois), fin = Math.min(d.horizon, Math.max(...mois));
  return debut < fin ? [debut, fin] : null;
}

/**
 * Nom d'un instant sur la ligne du temps. Si les études n'ont pas la même durée,
 * chaque diplôme porte sa lettre et le compte part de celui du parcours cher.
 */
export function nommerMois(d: Duel, mois: number): { diplome: string | null; annees: number } {
  const { cher, moisRepere } = d.verdict;
  const rival = cher === "a" ? "b" : "a";
  const ensemble = d.a.moisDiplome === d.b.moisDiplome;
  const diplome = mois === moisRepere ? (ensemble ? "Diplôme" : `Diplôme ${cher.toUpperCase()}`) : mois === d[rival].moisDiplome ? `Diplôme ${rival.toUpperCase()}` : null;
  return { diplome, annees: (mois - moisRepere) / 12 };
}

/** Change les frais en gardant la même part financée à crédit. */
export function avecFrais(p: Parcours, fraisAnnuels: number): Parcours {
  const total = p.fraisAnnuels * p.duree;
  const part = total > 0 ? pretPlafonne(p) / total : 0;
  return { ...p, fraisAnnuels, pret: { ...p.pret, montant: part * fraisAnnuels * p.duree } };
}

/**
 * Rentabilité d'un parcours face à un rival fixe, quel que soit le plus cher des deux.
 * Renvoie les mois après le diplôme où il passe devant pour de bon (0 au plus tôt), null s'il reste derrière.
 */
export function rentabiliteFace(rival: Parcours, horizon: number) {
  const r = simuler(rival, horizon).cumul;
  return (p: Parcours): number | null => {
    const c = simuler(p, horizon);
    const d = dernierMoisDerriere(c.cumul, r);
    return d === horizon ? null : Math.max(0, d + 1 - c.moisDiplome);
  };
}

export interface Seuils {
  /** Frais annuels maximum pour être rentable dans le délai, null si même gratuit il ne l'est pas. */
  fraisMax: number | null;
  /** Salaire de sortie minimum pour être rentable dans le délai, null au-delà de 6 000 €. */
  salaireMin: number | null;
}

/** Recherche par dichotomie : plus les frais baissent ou plus le salaire monte, plus la bascule arrive tôt. */
export function seuils(p: Parcours, rival: Parcours, delaiMois: number): Seuils {
  const evaluer = rentabiliteFace(rival, horizonMois(p, rival));
  const ok = (x: Parcours) => { const m = evaluer(x); return m !== null && m <= delaiMois; };
  const PAS_FRAIS = 50, PAS_SALAIRE = 10;

  let fraisMax: number | null = null;
  if (ok(avecFrais(p, 0))) {
    let [bas, haut] = [0, 40000 / PAS_FRAIS];
    while (bas < haut) { const m = Math.ceil((bas + haut) / 2); if (ok(avecFrais(p, m * PAS_FRAIS))) bas = m; else haut = m - 1; }
    fraisMax = bas * PAS_FRAIS;
  }

  let salaireMin: number | null = null;
  if (ok({ ...p, salaireSortie: 6000 })) {
    let [bas, haut] = [1200 / PAS_SALAIRE, 6000 / PAS_SALAIRE];
    while (bas < haut) { const m = Math.floor((bas + haut) / 2); if (ok({ ...p, salaireSortie: m * PAS_SALAIRE })) haut = m; else bas = m + 1; }
    salaireMin = bas * PAS_SALAIRE;
  }
  return { fraisMax, salaireMin };
}

export interface Imprevu {
  id: "attente" | "annee" | "deux";
  titre: string;
  detail: string;
  /** Mois après le diplôme où le parcours cher repasse devant, null s'il n'y arrive plus. */
  bascule: number | null;
  /** Écart à l'horizon avec l'autre parcours. */
  ecart: number;
}

/**
 * Ce que devient le verdict quand un imprévu touche les deux parcours. N'en frapper qu'un donnerait l'avantage à l'autre.
 * Le cas du salaire plus bas que prévu est dans `fourchette`.
 */
export function imprevus(p: Parcours, rival: Parcours): Imprevu[] {
  const mesurer = (attente: number, annees: number) => {
    const [x, y] = [p, rival].map((z) => ({ ...z, duree: z.duree + annees, pret: { ...z.pret, montant: pretPlafonne(z) } }));
    const horizon = horizonMois(x, y);
    const [c, r] = [simuler(x, horizon, attente), simuler(y, horizon, attente).cumul];
    const d = dernierMoisDerriere(c.cumul, r);
    return { bascule: d === horizon ? null : Math.max(0, d + 1 - c.moisDiplome), ecart: c.cumul[horizon] - r[horizon] };
  };
  return [
    { id: "attente", titre: "6 mois pour trouver un emploi", detail: "sans aucun revenu pendant la recherche", ...mesurer(6, 0) },
    { id: "annee", titre: "Une année de plus", detail: "redoublement ou réorientation, frais compris", ...mesurer(0, 1) },
    { id: "deux", titre: "Les deux à la fois", detail: "une année de plus, puis 6 mois de recherche", ...mesurer(6, 1) },
  ];
}
