import brut from "@/data/salaires-parcours.json";
import regions from "@/data/regions.json";
import effets from "@/data/specialites.json";
import type { Chiffres, Formation, Metier, Parcours, Ville } from "@/types";
import { EVOLUTION, evolutionEcole, salaireLocal } from "./donnees";
import { normaliser } from "./format";

type Type = Parcours["type"];
const SALAIRES = brut as Record<string, Record<Type, { salaire: number; formations: number } | null>>;

/** Niveau des salaires de sortie d'une région, à diplôme égal, par années après le bac. Mesuré dans InserSup. */
const REGIONS = regions as Record<string, Record<string, number>>;
export const regionConnue = (nom: unknown): nom is string => typeof nom === "string" && nom in REGIONS;

export const PRET_DEFAUT = { montant: 0, taux: 4, dureeAnnees: 6 };
/** Des études chères se financent rarement comptant : on propose la moitié des frais à crédit, dans le public comme dans le privé. */
const pretPropose = (fraisAnnuels: number, duree: number) =>
  ({ ...PRET_DEFAUT, montant: fraisAnnuels >= 3000 ? Math.round((fraisAnnuels * duree) / 2 / 500) * 500 : 0 });

/** Prix annuel moyen des dernières années d'études. Une année de plus que prévu compte au prix de la première. */
export function fraisMoyens(annees: number[], duree: number) {
  const retenues = [...Array<number>(duree).fill(annees[0]), ...annees].slice(-duree);
  return Math.round(retenues.reduce((s, v) => s + v, 0) / duree / 10) * 10;
}

/** Années après le bac validées par un type de diplôme InserSup. */
export const niveauDiplome = (type: string | null) => (/Master|ingénieurs|bac \+ 5/.test(type ?? "") ? 5 : 3);

/** Salaire d'une spécialité de gestion rapporté à l'ensemble, mesuré dans les universités. */
const EFFETS: Record<string, number> = effets;
export const GRANDE_ECOLE = "Programme grande école";

/** Spécialité de gestion d'un intitulé, null si elle n'est pas mesurée. */
export function specialiteDe(intitule: string): string | null {
  const t = normaliser(intitule);
  if (/controle de gestion|controle, audit/.test(t)) return "Contrôle de gestion";
  if (/comptabilite/.test(t)) return "Comptabilité et audit";
  if (/marketing/.test(t)) return "Marketing";
  return /\bfinance\b/.test(t) ? "Finance" : null;
}

/** Spécialités qui mènent à ce métier. */
export const specialitesDe = (m: Metier) => [...new Set(m.mots_cles_insersup.libelles.map(specialiteDe).filter((s) => s !== null))];

/** Écart de salaire d'une spécialité avec la moyenne des diplômés de gestion (0,1 = 10 % de plus). */
export const effetSpecialite = (s: string) => (EFFETS[s] ?? 1) - 1;

/** Salaire d'une grande école pour une spécialité. Sans spécialité, le chiffre de départ revient tel quel. */
export function avecSpecialite<T extends Pick<Parcours, "salaireEcole" | "salaireSortie" | "sourceSalaire" | "specialite" | "formation">>(p: T, specialite: string | null): T {
  if (!p.salaireEcole) return p;
  return {
    ...p, specialite, sourceSalaire: specialite || !p.formation ? "ajuste" : "insersup",
    salaireSortie: specialite ? Math.round((p.salaireEcole * (1 + effetSpecialite(specialite))) / 10) * 10 : p.salaireEcole,
  };
}

/** Une grande école prend la spécialité du parcours d'en face. À défaut, celle du métier quand il n'en a qu'une. */
export function accorder(ecole: Parcours, rival: Parcours | null, metier: Metier): Parcours {
  const possibles = specialitesDe(metier);
  const choix = rival?.specialite !== undefined ? rival.specialite : possibles.length === 1 ? possibles[0] : null;
  return avecSpecialite(ecole, choix);
}

/** Nombre de formations InserSup derrière le salaire d'un type de parcours, null si estimation. */
export const formationsDerriere = (metier: Metier, type: Type) => SALAIRES[metier.id]?.[type]?.formations ?? null;

/**
 * Base du salaire d'un parcours type. Face à une formation réelle, dont le salaire n'est jamais corrigé, le parcours type
 * se met à son niveau : celui de sa région, ou de la France entière pour une grande école. Entre deux parcours types,
 * les deux suivent la ville. Ainsi l'écart entre A et B vient des formations, pas du lieu.
 */
export function baseSalaire(metier: Metier, ville: Ville, rival?: Pick<Parcours, "formation"> | null): { lieu: "ville" | "region" | "france"; indice: number; region?: string } {
  if (!rival?.formation) return { lieu: "ville", indice: salaireLocal(metier, ville.departement).indice };
  const { region } = rival.formation;
  if (region === null || metier.salaire_national) return { lieu: "france", indice: 1 };
  return { lieu: "region", region, indice: REGIONS[region]?.[niveauDiplome(metier.type_reference)] ?? 1 };
}

/**
 * Parcours pré-rempli. Le salaire vient de la médiane InserSup du même type de formation
 * quand au moins 3 formations le publient. Sinon on reprend celui du parcours public,
 * sans supposer de prime pour l'école payante.
 */
export function parcoursType(metier: Metier, type: Type, ville: Ville, rival: Pick<Parcours, "formation" | "specialite"> | null = null): Parcours {
  const modele = metier.parcours_types[type];
  const officiel = SALAIRES[metier.id]?.[type];
  const { indice } = baseSalaire(metier, ville, rival);
  const national = officiel?.salaire ?? SALAIRES[metier.id]?.public?.salaire ?? metier.salaire_debutant_net_fallback;
  const salaireSortie = Math.max(1500, Math.round((national * indice) / 10) * 10);
  const p: Parcours = {
    type,
    intitule: modele.intitule,
    duree: modele.duree,
    niveau: niveauDiplome(metier.type_reference),
    fraisAnnuels: modele.frais,
    remuneration: modele.remuneration ?? 0,
    pret: pretPropose(modele.frais, modele.duree),
    salaireSortie,
    sourceSalaire: !officiel ? "estimation" : indice === 1 ? "insersup" : "ajuste",
    evolution: EVOLUTION,
  };
  // Une école de commerce publie un seul salaire, toutes spécialités mêlées : l'école type suit la même règle que les vraies.
  return type === "prive" && officiel && metier.mots_cles_insersup.ecoles_de_commerce
    ? accorder({ ...p, salaireEcole: salaireSortie }, rival as Parcours | null, metier) : p;
}

/** Un contrat d'alternance couvre au plus les deux dernières années : avant, l'école se paie et rien ne rentre. */
export const ANNEES_CONTRAT = 2;
export const partContrat = (duree: number) => Math.min(ANNEES_CONTRAT, duree) / duree;

export const enContrat = (p: Parcours) => p.type === "alternance" || !!p.horsAlternance;

/**
 * Le même parcours en alternance : mêmes durée, diplôme, spécialité et évolution. L'employeur paie l'école pendant le contrat
 * et verse un salaire. Le salaire de sortie devient celui des apprentis quand InserSup le publie, sinon il ne change pas.
 */
export function enAlternance(p: Parcours, metier: Metier, ville: Ville, rival: Parcours | null): Parcours {
  if (enContrat(p)) return p;
  const modele = metier.parcours_types.alternance;
  const duContrat = (modele.remuneration ?? 0) / partContrat(modele.duree);
  const type = p.type === "public" && !p.formation ? parcoursType(metier, "alternance", ville, rival) : null;
  const apprentis = p.formation?.apprentis;
  const passer = (x: Parcours): Parcours => {
    const fraisAnnuels = type ? 0 : Math.round((x.fraisAnnuels * (1 - partContrat(x.duree))) / 10) * 10;
    const y: Parcours = {
      ...x, fraisAnnuels, remuneration: Math.round((duContrat * partContrat(x.duree)) / 50) * 50,
      pret: { ...x.pret, montant: pretPropose(fraisAnnuels, x.duree).montant },
    };
    if (x.sourceSalaire === "manuel") return y;
    if (type) return { ...y, salaireSortie: type.salaireSortie, sourceSalaire: type.sourceSalaire };
    if (!apprentis) return y;
    return x.salaireEcole ? avecSpecialite({ ...y, salaireEcole: apprentis.salaire }, x.specialite ?? null)
      : { ...y, salaireSortie: apprentis.salaire, sourceSalaire: "insersup" };
  };
  const { origine, ...actuel } = passer(p);
  return {
    ...actuel,
    ...(type && { type: "alternance" as const, intitule: type.intitule }),
    ...(p.formation && apprentis && { formation: { ...p.formation, quarts: apprentis.quarts } }),
    ...(origine && { origine: chiffres(passer({ ...p, ...origine })) }),
    horsAlternance: p,
  };
}

/** Retire l'alternance : l'école retrouve ses frais, son prêt et son salaire. La durée, l'évolution et la spécialité choisies restent. */
export function sansAlternance(p: Parcours, metier: Metier, ville: Ville, rival: Parcours): Parcours {
  const avant = recaler(p, rival, metier, ville).horsAlternance;
  if (avant) return p.type === "alternance" ? avant : { ...avant, intitule: p.intitule };
  return p.type === "alternance" ? avecOrigine(parcoursType(metier, "public", ville, rival)) : p;
}

const quartsDe = ({ salaireQ1, salaireMedian, salaireQ3 }: Pick<Formation, "salaireQ1" | "salaireMedian" | "salaireQ3">): { quarts?: [number, number] } => {
  const part = (v: number) => Math.round((v / salaireMedian!) * 1e4) / 1e4;
  return salaireQ1 && salaireMedian && salaireQ3 ? { quarts: [part(salaireQ1), part(salaireQ3)] } : {};
};

/**
 * Écart des salaires du quart du bas et du quart du haut avec la médiane. Une formation réelle porte les siens,
 * un parcours type prend ceux du diplôme de référence du métier. Null quand rien n'est publié.
 */
export function quartsSalaire(p: Parcours, m: Metier): { bas: number; haut: number; propres: boolean } | null {
  const q = p.formation?.quarts;
  if (q) return { bas: q[0], haut: q[1], propres: true };
  if (!m.salaire_q1 || !m.salaire_q3) return null;
  return { bas: m.salaire_q1 / m.salaire_debutant_net_fallback, haut: m.salaire_q3 / m.salaire_debutant_net_fallback, propres: false };
}

/**
 * Place une formation du classement face au parcours adverse, en partant du même niveau d'études.
 * Un master face à une licence pro compte donc 3 ans depuis bac+2, pas 1. Si la formation commence plus tôt
 * que le parcours adverse, c'est l'adverse qui reçoit les années manquantes.
 */
export function placerFormation(ligne: Formation, metier: Metier, ville: Ville, alternance: boolean, adverse: Parcours) {
  // On part toujours de l'ensemble des diplômés. Les chiffres des apprentis ne servent qu'en alternance.
  const { autreRegime: autre } = ligne;
  const regime = (r: typeof autre) => ({ salaireQ1: r?.[0] ?? null, salaireMedian: r?.[1] ?? null, salaireQ3: r?.[2] ?? null });
  const f: Formation = alternance && autre ? { ...ligne, ...regime(autre) } : ligne;
  const a = alternance ? ligne : regime(autre);
  const apprentis = a.salaireMedian ? { apprentis: { salaire: a.salaireMedian, ...quartsDe(a) } } : {};
  const partout = f.diplome === GRANDE_ECOLE || f.typeDiplome === "Diplôme d'ingénieurs";
  const formation: Parcours["formation"] = { region: !partout && regionConnue(f.region) ? f.region : null, ...(f.frais && { frais: f.frais }), ...quartsDe(f), ...apprentis };
  // Sans salaire publié, la formation reprend celui du parcours type, au niveau de sa propre région.
  const modele = parcoursType(metier, f.secteur === "prive" ? "prive" : "public", ville, { formation });
  const niveau = niveauDiplome(f.typeDiplome);
  const departMetier = niveauDiplome(metier.type_reference) - metier.parcours_types.public.duree;
  const departAdverse = adverse.niveau ? adverse.niveau - adverse.duree : departMetier;
  const depart = Math.max(0, Math.min(departMetier, departAdverse, niveau - 1));
  const duree = Math.min(5, niveau - depart);
  const fraisAnnuels = formation.frais ? fraisMoyens(formation.frais.annees, duree) : modele.fraisAnnuels;
  const parcours: Parcours = {
    ...modele, niveau, duree, formation, fraisAnnuels,
    intitule: `${f.diplome}, ${f.etablissement}`.slice(0, 80),
    ...(f.salaireMedian ? { salaireSortie: f.salaireMedian, sourceSalaire: "insersup" as const } : {}),
    evolution: evolutionEcole(f.avance),
    pret: pretPropose(fraisAnnuels, duree),
  };
  delete parcours.salaireEcole;
  delete parcours.specialite;
  if (f.diplome === GRANDE_ECOLE) { if (f.salaireMedian) parcours.salaireEcole = f.salaireMedian; }
  else if (specialiteDe(f.diplome)) parcours.specialite = specialiteDe(f.diplome);
  const dureeAdverse = adverse.niveau ? Math.min(5, adverse.niveau - depart) : adverse.duree;
  const place = accorder(parcours, adverse, metier);
  return { parcours: alternance ? enAlternance(avecOrigine(place), metier, ville, adverse) : place, dureeAdverse: Math.max(adverse.duree, dureeAdverse), depart };
}

/**
 * Remet un parcours d'accord avec celui d'en face après un changement de ville, de formation ou de durée : même base de salaire,
 * même spécialité, bonnes années de frais. Ce que vous avez réglé à la main ne bouge pas.
 */
export function recaler(p: Parcours, rival: Parcours, metier: Metier, ville: Ville): Parcours {
  const depart = p.origine;
  if (!depart) return p;
  let neuf: Parcours = { ...p, ...depart }, avant: Parcours | undefined;
  if (p.horsAlternance) {
    // L'alternance se déduit du parcours sans contrat : on recale celui-ci, puis on la recalcule.
    const h = p.horsAlternance;
    const suivi: Parcours = { ...h, duree: p.duree, evolution: p.evolution, ...(h.origine && { origine: { ...h.origine, duree: depart.duree } }) };
    avant = recaler(suivi.salaireEcole && suivi.sourceSalaire !== "manuel" && p.specialite !== undefined ? avecSpecialite(suivi, p.specialite) : suivi, rival, metier, ville);
    neuf = { ...neuf, ...enAlternance({ ...avant, ...avant.origine }, metier, ville, rival) };
  } else if (p.formation) {
    neuf = accorder(neuf, rival, metier);
    if (p.formation.frais) {
      neuf.fraisAnnuels = fraisMoyens(p.formation.frais.annees, neuf.duree);
      neuf.pret = { ...neuf.pret, montant: pretPropose(neuf.fraisAnnuels, neuf.duree).montant };
    }
  } else {
    const { salaireSortie, sourceSalaire, specialite, salaireEcole } = parcoursType(metier, p.type, ville, rival);
    neuf = { ...neuf, salaireSortie, sourceSalaire, ...(specialite !== undefined && { specialite }), ...(salaireEcole && { salaireEcole }) };
  }
  const suite: Parcours = { ...p, origine: chiffres(neuf), ...(avant && { horsAlternance: avant }), ...(neuf.salaireEcole && { salaireEcole: neuf.salaireEcole }) };
  // Ce qui n'a pas été réglé à la main suit. En alternance, le calcul part de la durée actuelle : elle fixe la part du contrat.
  const [ancien, cible] = avant ? [enAlternance(p.horsAlternance!, metier, ville, rival), enAlternance(avant, metier, ville, rival)] : [depart, neuf];
  if (p.fraisAnnuels === ancien.fraisAnnuels) suite.fraisAnnuels = cible.fraisAnnuels;
  if (p.pret.montant === ancien.pret.montant) suite.pret = { ...p.pret, montant: cible.pret.montant };
  if (avant && p.remuneration === ancien.remuneration) suite.remuneration = cible.remuneration;
  if (p.sourceSalaire === "manuel") return suite;
  // Une spécialité choisie dans les réglages reste en place.
  if (p.salaireEcole && p.specialite !== depart.specialite) return avecSpecialite(suite, p.specialite ?? null);
  const { salaireSortie, sourceSalaire, specialite } = neuf;
  return { ...suite, salaireSortie, sourceSalaire, ...(specialite !== undefined && { specialite }) };
}

const chiffres = ({ duree, fraisAnnuels, remuneration, pret, salaireSortie, sourceSalaire, evolution = EVOLUTION, specialite }: Chiffres): Chiffres =>
  ({ duree, fraisAnnuels, remuneration, pret, salaireSortie, sourceSalaire, evolution, ...(specialite !== undefined && { specialite }) });

/** Retient les chiffres actuels comme valeurs de départ. */
export const avecOrigine = (p: Parcours): Parcours => ({ ...p, origine: chiffres(p) });

export function estModifie(p: Parcours) {
  return !!p.origine && JSON.stringify(chiffres(p)) !== JSON.stringify(chiffres(p.origine));
}

/** Rythme annuel d'origine, avant tout réglage. */
export const rythmeDepart = (p: Parcours) => p.origine?.evolution?.ensuite ?? EVOLUTION.ensuite;

/** Le salaire à 10 ans a été changé à la main. */
export const hausseReglee = (p: Parcours) => (p.evolution ?? EVOLUTION).ensuite !== rythmeDepart(p);

/**
 * Anciennes sauvegardes et anciens liens : les valeurs de départ se déduisent du type de parcours. Un salaire qui n'est pas celui
 * du parcours type vient du classement : le parcours est alors marqué comme une formation réelle.
 */
export function retrouverOrigine(p: Parcours, metier: Metier, ville: Ville, rival: Parcours | null = null): Parcours {
  const type = parcoursType(metier, p.type, ville, rival);
  const { salaireSortie, sourceSalaire } = p.origine ?? p;
  const reelle = !p.formation && (p.salaireEcole ? p.salaireEcole !== type.salaireEcole : sourceSalaire === "insersup" && salaireSortie !== type.salaireSortie);
  const suite = reelle ? { ...p, formation: { region: null } } : p;
  if (p.origine) return { ...suite, origine: chiffres(p.origine) };
  // Un salaire publié par un établissement vient du classement, qui a aussi pu changer la durée.
  return { ...suite, origine: p.sourceSalaire === "insersup" ? { ...chiffres(type), duree: p.duree, salaireSortie: p.salaireSortie, sourceSalaire: "insersup" } : chiffres(type) };
}
