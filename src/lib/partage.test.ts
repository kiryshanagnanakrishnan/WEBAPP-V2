import { expect, it } from "vitest";
import { BUDGET_DEFAUT } from "./budget";
import { METIERS, villeParInsee } from "./donnees";
import { avecOrigine, enAlternance, parcoursType } from "./parcours";
import { decoder, encoder } from "./partage";
import { duree, deVille } from "./format";

const m = METIERS.find((x) => x.id === "chef-produit-marketing")!;
const lyon = villeParInsee("69123")!;
const scenario = { metier: m.id, ville: lyon.insee, a: parcoursType(m, "public", lyon), b: parcoursType(m, "prive", lyon), budget: BUDGET_DEFAUT };

it("aller-retour d'un scénario, accents compris", () => {
  expect(decoder(encoder(scenario))).toEqual(scenario);
});
it("transporte les valeurs de départ", () => {
  const intact = { ...scenario, a: avecOrigine(scenario.a) };
  expect(decoder(encoder(intact))).toEqual(intact);
  const change = { ...scenario, a: { ...avecOrigine(scenario.a), duree: 4, fraisAnnuels: 900 } };
  expect(decoder(encoder(change))).toEqual(change);
});
it("transporte l'évolution du salaire, et lit les anciens liens sans elle", () => {
  const evolution = { premiere: 0.0901, ensuite: 0.0412, avance: 0.0355 };
  const regle = { ...scenario, a: { ...avecOrigine(scenario.a), evolution } };
  expect(decoder(encoder(regle))).toEqual(regle);
  const ancien = { ...scenario.a, evolution: undefined };
  expect(decoder(encoder({ ...scenario, a: ancien }))!.a).toEqual(ancien);
});
it("transporte la spécialité d'une grande école", () => {
  const ecole = avecOrigine({ ...scenario.b, salaireEcole: 3000, specialite: "Finance" });
  expect(decoder(encoder({ ...scenario, b: ecole }))!.b).toEqual(ecole);
  const change = { ...ecole, specialite: null, salaireSortie: 3000 };
  expect(decoder(encoder({ ...scenario, b: change }))!.b).toEqual(change);
});
it("transporte la formation réelle et son prix", () => {
  const frais = { annees: [258, 11100], bornes: [258, 11100] as [number, number], rentree: 2026, portee: "formation" as const, source: "site de l'université" };
  const reelle = avecOrigine({ ...scenario.a, formation: { region: "Bretagne", frais, quarts: [0.9134, 1.1761] } });
  expect(decoder(encoder({ ...scenario, a: reelle }))!.a).toEqual(reelle);
  const ecole = avecOrigine({ ...scenario.b, formation: { region: null } });
  expect(decoder(encoder({ ...scenario, b: ecole }))!.b).toEqual(ecole);
  expect(decoder(encoder({ ...scenario, a: { ...reelle, formation: { region: "<script>" } } }))!.a.formation).toEqual({ region: null });
});
it("transporte l'alternance et le parcours d'avant", () => {
  const formation = { region: null, quarts: [0.9, 1.2] as [number, number], apprentis: { salaire: 2900, quarts: [0.91, 1.1] as [number, number] } };
  for (const p of [avecOrigine({ ...scenario.b, formation }), avecOrigine({ ...scenario.b, formation: { region: null, apprentis: { salaire: 2900 } } }), avecOrigine(scenario.b), avecOrigine(scenario.a)]) {
    const b = enAlternance(p, m, lyon, scenario.a);
    expect(decoder(encoder({ ...scenario, b }))!.b).toEqual(b);
  }
});
it("rejette un lien abîmé et borne les valeurs", () => {
  expect(decoder("pas-un-lien")).toBeNull();
  const force = encoder({ ...scenario, a: { ...scenario.a, duree: 999, salaireSortie: 1e9 } });
  expect(decoder(force)!.a).toMatchObject({ duree: 5, salaireSortie: 6000 });
});
it("formate les durées et les villes", () => {
  expect(duree(75)).toBe("6\u00a0ans et 3\u00a0mois");
  expect(duree(12)).toBe("1\u00a0an");
  expect(duree(5)).toBe("5\u00a0mois");
  expect(deVille("Le Havre")).toBe("au Havre");
});
it("n'invente pas de prime de salaire pour une école sans données", () => {
  const dev = METIERS.find((x) => x.id === "developpeur-full-stack")!;
  const prive = parcoursType(dev, "prive", lyon);
  expect(prive.sourceSalaire).toBe("estimation");
});
