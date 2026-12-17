import type { Etat } from "@/components/app/etat";
import type { Duel } from "@/lib/finance";
import { enPhrase, euros } from "@/lib/format";
import { enContrat } from "@/lib/parcours";

/** Feuille de route déduite de la simulation, pas une liste générique. */
export function etapesPour(e: Etat, r: Duel): string[] {
  const { metier, ville, a, b } = e;
  if (!metier || !ville || !a || !b) return [];
  const gagnant = r.a.cumul[r.horizon] >= r.b.cumul[r.horizon] ? a : b;
  const perdant = gagnant === a ? b : a;
  const manquantes = metier.competences_cles.filter((_, i) => !e.competences.includes(i));
  const etapes = [`Demander à « ${gagnant.intitule} » son taux d'emploi et son salaire médian à 18 mois, par écrit`];
  if (perdant.type === "prive" || gagnant.type === "prive") etapes.push("Vérifier sur France Compétences que le diplôme de l'école privée est reconnu par l'État");
  if (!enContrat(a) && !enContrat(b)) etapes.push(`Chiffrer la même formation en alternance : l'employeur paie l'école pendant le contrat et verse environ ${euros(metier.parcours_types.alternance.remuneration ?? 0)} par mois`);
  else etapes.push(`Contacter 10 entreprises autour de ${ville.nom} avant de s'inscrire : le contrat conditionne l'alternance`);
  if (gagnant.pret.montant > 0) etapes.push("Comparer trois offres de prêt étudiant, dont le prêt garanti par l'État");
  if (manquantes.length) etapes.push(`Travailler d'abord : ${enPhrase(manquantes[0])}`);
  else etapes.push("Rassembler trois réalisations qui prouvent vos compétences");
  return etapes;
}
