import type { Budget, Metier, Parcours, Ville } from "@/types";
import { SURFACES, chargesFixes, type Alternative, type ResteAVivre } from "./budget";
import { PROMOS } from "./donnees";
import { salaireDixAns, type Duel } from "./finance";
import { deVille, euros, eurosSignes } from "./format";
import { lienAlternance, lienCompteFormation } from "./liens";

export interface Synthese {
  metier: Metier; ville: Ville; a: Parcours; b: Parcours; resultat: Duel; verdict: { titre: string; detail: string };
  budget: Budget; reste: ResteAVivre | null; alternatives: Alternative[]; competences: number[]; etapes: string[];
}

const SOURCES = { insersup: "InserSup", ajuste: "InserSup ajusté au département", estimation: "estimation", manuel: "valeur saisie" } as const;

const ligneParcours = (nom: string, p: Parcours, total: number, final: number) =>
  `| ${nom} | ${p.intitule.replaceAll("|", "/")} | ${p.duree} an${p.duree > 1 ? "s" : ""} | ${euros(total)} | ${euros(p.salaireSortie)} (${SOURCES[p.sourceSalaire]}) | ${euros(Math.round(salaireDixAns(p) / 10) * 10)} | ${euros(final)} |`;

export function versMarkdown(s: Synthese): string {
  const { metier: m, ville: v, resultat: r, reste } = s;
  const acquises = new Set(s.competences);
  return [
    `# ${m.titre} ${deVille(v.nom)}`,
    "",
    `**${s.verdict.titre}.** ${s.verdict.detail}`,
    "",
    "## Duel de parcours",
    "",
    "| Parcours | Formation | Durée | Coût total | Salaire net de sortie | Salaire estimé à 10 ans | Cumul en fin de simulation |",
    "|---|---|---|---|---|---|---|",
    ligneParcours("A", s.a, r.a.coutTotal, r.a.cumul[r.horizon]),
    ligneParcours("B", s.b, r.b.coutTotal, r.b.cumul[r.horizon]),
    "",
    "## Budget mensuel",
    "",
    ...(reste ? [
      `- Salaire net : ${euros(reste.salaire)}`,
      `- Loyer (${SURFACES[s.budget.logement].label}, ${SURFACES[s.budget.logement].m2} m²) : ${euros(reste.loyer)}`,
      `- Charges fixes : ${euros(chargesFixes(s.budget))}`,
      ...(reste.pret ? [`- Prêt étudiant : ${euros(reste.pret)}`] : []),
      `- **Reste à vivre : ${euros(reste.reste)}** (${reste.viabilite})`,
    ] : ["Loyer non publié pour cette commune."]),
    ...(s.alternatives.length ? ["", "Villes où il resterait davantage :", "", ...s.alternatives.map((x) => `- ${x.ville.nom} : ${euros(x.reste)} (${eurosSignes(x.gain)})`)] : []),
    "",
    `## Compétences : ${s.competences.length} sur 5`,
    "",
    ...m.competences_cles.map((c, i) => `- [${acquises.has(i) ? "x" : " "}] ${c}`),
    "",
    "## Prochaines étapes",
    "",
    ...s.etapes.map((e) => `- [ ] ${e}`),
    "",
    `- [Offres d'alternance](${lienAlternance(m, v, "offres")})`,
    `- [Formations en alternance](${lienAlternance(m, v, "formations")})`,
    `- [Mon Compte Formation](${lienCompteFormation(m, v)})`,
    "",
    `Sources : InserSup (MESR, promotion ${PROMOS.salaires}, 18 mois), INSEE Base Tous salariés 2024, Carte des loyers 2025, France Travail BMO 2026, Céreq Génération 2017, frais relevés par l'Onisep. Salaires à 10 ans estimés, hors inflation. Montants nets avant impôt. Simulation indicative.`,
    "",
  ].join("\n");
}
