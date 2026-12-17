import { ANNEES_MAX, fourchette, seuils, type Duel, type Place } from "@/lib/finance";
import { duree, euros, taux } from "@/lib/format";
import { enContrat, quartsSalaire } from "@/lib/parcours";
import type { Metier, Parcours } from "@/types";

/** Arrondi à la centaine : à 10 ans, l'euro près serait une fausse précision. */
const centaines = (v: number) => euros(Math.round(Math.abs(v) / 100) * 100);

/** Une école privée sans salaire publié : la courbe reprend celui du public, elle ne prouve donc rien sur l'école. */
export const sansSalaire = (p: Parcours) => p.type === "prive" && p.sourceSalaire === "estimation";

/** Une phrase, un chiffre : ce qu'il faut retenir du duel. */
export function phraseVerdict(r: Duel, a: Parcours, b: Parcours) {
  const v = verdictChiffre(r, a, b);
  const [ca, cb] = [enContrat(a), enContrat(b)];
  if (!ca && !cb) return v;
  // Une alternance face à un parcours sans contrat : l'écart vient d'abord du contrat, pas de l'école.
  return { ...v, detail: `${v.detail} ${ca && cb ? "Les deux supposent de trouver un employeur qui signe le contrat."
    : `Seul le parcours ${ca ? "A" : "B"} est en alternance, s'il trouve un employeur : pour comparer les écoles, mettez aussi l'autre en alternance.`}` };
}

/** Le duel aux trois niveaux de salaire, null quand un parcours n'en publie aucun ou que rien ne les sépare. */
export function niveauxDuel(m: Metier, a: Parcours, b: Parcours) {
  if (sansSalaire(a) || sansSalaire(b) || (a.fraisAnnuels === b.fraisAnnuels && a.salaireSortie === b.salaireSortie)) return null;
  const [qa, qb] = [quartsSalaire(a, m), quartsSalaire(b, m)];
  return qa && qb ? { qa, qb, places: fourchette(a, b, qa, qb), propres: qa.propres && qb.propres } : null;
}

/**
 * Le même verdict, donné en fourchette. `r`, `a` et `b` sont au niveau de salaire regardé : le titre couvre les trois niveaux,
 * `suite` complète « Avec un salaire haut » pour celui-là.
 */
export function phraseFourchette(r: Duel, a: Parcours, b: Parcours, places: Place[]) {
  const v = phraseVerdict(r, a, b);
  const { cher, statut, moisApresDiplome } = r.verdict;
  const suite = statut === "bascule" && moisApresDiplome! > 0 ? `, c'est ${duree(moisApresDiplome!)}. ${v.detail}` : `\u00a0: ${v.detail.charAt(0).toLowerCase()}${v.detail.slice(1)}`;
  const p = cher === "a" ? a : b;
  const ans = places.map((x) => (x.mois === null ? null : Math.round(x.mois / 12)));
  const connus = ans.filter((x) => x !== null);
  const [mieux, pire] = [Math.min(...connus), Math.max(...connus)];
  const jamais = connus.length < ans.length;
  if (!connus.length || (!jamais && mieux === pire)) return { ...v, suite };
  const debut = `${p.type === "prive" ? "L'école privée" : `Le parcours ${cher.toUpperCase()}`} est ${p.type === "prive" ? "rentabilisée" : "rentabilisé"}`;
  const an = (n: number) => `${n}\u00a0an${n > 1 ? "s" : ""}`;
  const titre = jamais ? `${debut} ${mieux ? `au mieux ${an(mieux)} après le diplôme` : "dès le diplôme, dans le meilleur des cas"}`
    : mieux ? `${debut} entre ${mieux} et ${an(pire)} après le diplôme` : `${debut} au plus tard ${an(pire)} après le diplôme`;
  return { ...v, titre, suite };
}

/** Le verdict en toutes lettres, au salaire du milieu : sauvegardes, export et impression. */
export function verdictComplet(m: Metier, r: Duel, a: Parcours, b: Parcours) {
  const n = niveauxDuel(m, a, b);
  if (!n) return phraseVerdict(r, a, b);
  const v = phraseFourchette(r, a, b, n.places);
  return { titre: v.titre, detail: `Avec un salaire du milieu${v.suite}` };
}

function verdictChiffre(r: Duel, a: Parcours, b: Parcours) {
  const { cher, statut, moisApresDiplome, moisRepere, ecartFinal, tardif } = r.verdict;
  const recul = duree(r.horizon - moisRepere);
  const p = cher === "a" ? a : b;
  const nom = p.type === "prive" ? "L'école privée" : `Le parcours ${cher.toUpperCase()}`;
  const rival = `le parcours ${cher === "a" ? "B" : "A"}`;

  if (a.fraisAnnuels === b.fraisAnnuels && Math.abs(ecartFinal) < 1)
    return { titre: "Égalité parfaite entre les deux parcours", detail: "Changez un réglage pour les départager.", ton: "neutre" as const };
  // Sans salaire publié, dire « rentable » ou « pas rentable » serait inventer une réponse : on donne le salaire à vérifier auprès de l'école.
  if (sansSalaire(p)) {
    const face = cher === "a" ? b : a, { salaireMin } = seuils(p, face, r.horizon - moisRepere);
    const pourquoi = "Trop peu d'écoles de ce type publient un salaire : demandez-lui le sien.";
    if (salaireMin === null) return { titre: `${nom} ne serait pas rentable, même à 6 000 € net`, detail: `Elle coûte trop cher pour rattraper ${rival} en ${recul}. ${pourquoi}`, ton: "non" as const };
    const ecart = salaireMin / face.salaireSortie - 1;
    return {
      titre: `${nom} est rentable si elle paie au moins ${euros(salaireMin)} net`,
      detail: `C'est ${Math.abs(ecart) < 0.005 ? "autant que" : `${taux(Math.abs(ecart)).replace("+", "")} de ${ecart > 0 ? "plus" : "moins"} que`} ${rival} à la sortie, pour le rattraper en ${recul}. ${pourquoi} En attendant, la courbe reprend celui du public.`,
      ton: "neutre" as const,
    };
  }
  const accord = p.type === "prive" ? "rentabilisée" : "rentabilisé";
  if (statut === "jamais" && tardif !== null)
    return { titre: `${nom} n'est pas encore ${accord} à ${recul}`, detail: `Il lui manque ${centaines(ecartFinal)} pour rattraper ${rival}. Au même rythme, ${p.type === "prive" ? "elle" : "il"} passerait devant ${tardif < r.horizon - moisRepere + 9 ? "quelques mois plus tard" : `environ ${Math.round(tardif / 12)} ans après le diplôme`}.`, ton: "non" as const };
  if (statut === "jamais")
    return { titre: `${nom} ne rattrape pas ${rival}`, detail: `Il lui manque ${centaines(ecartFinal)} ${recul} après le diplôme, et ${p.type === "prive" ? "elle" : "il"} resterait derrière même après ${ANNEES_MAX} ans.`, ton: "non" as const };
  if (statut === "immediat")
    return { titre: `${nom} reste devant du début à la fin`, detail: `${recul} après le diplôme, vous auriez ${centaines(ecartFinal)} de plus qu'avec ${rival}.`, ton: "oui" as const };
  return {
    titre: moisApresDiplome! <= 0 ? `${nom} est ${accord} dès le diplôme` : `${nom} est ${accord} ${duree(moisApresDiplome!)} après le diplôme`,
    detail: `${recul} après, vous auriez ${centaines(ecartFinal)} de plus qu'avec ${rival}.`, ton: "oui" as const,
  };
}
