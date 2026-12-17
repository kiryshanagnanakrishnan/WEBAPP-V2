import { describe, expect, it } from "vitest";
import type { Parcours } from "@/types";
import { auNiveau, nommerMois, avecFrais, duel, horizonMois, imprevus, INFLATION, mensualitePret, rentabiliteFace, salaireApres, salaireDixAns, seuils, simuler, viserDixAns } from "./finance";

const base: Parcours = {
  intitule: "", type: "public", duree: 2, fraisAnnuels: 250, remuneration: 0,
  pret: { montant: 0, taux: 0, dureeAnnees: 5 }, salaireSortie: 2410, sourceSalaire: "insersup", evolution: { premiere: 0.03, ensuite: 0.03, avance: null },
};
const prive: Parcours = {
  ...base, type: "prive", fraisAnnuels: 10000, salaireSortie: 2700,
  pret: { montant: 15000, taux: 4, dureeAnnees: 5 },
};
const alternance: Parcours = { ...base, type: "alternance", fraisAnnuels: 0, remuneration: 1000, salaireSortie: 2620 };

/** Même parcours avec une autre hausse annuelle. */
const a = (p: Parcours, h: number): Parcours => ({ ...p, evolution: { premiere: h, ensuite: h, avance: null } });

describe("mensualitePret", () => {
  it("retrouve une annuité connue", () => {
    // 10 000 € à 3 % sur 60 mois : 179,69 €
    expect(mensualitePret(10000, 3, 60)).toBeCloseTo(179.69, 2);
  });
  it("gère le taux zéro et l'absence de prêt", () => {
    expect(mensualitePret(6000, 0, 60)).toBe(100);
    expect(mensualitePret(0, 4, 60)).toBe(0);
  });
});

describe("simuler", () => {
  it("cumule simplement sans prêt ni croissance", () => {
    const c = simuler(a(base, 0), 36);
    expect(c.cumul[24]).toBeCloseTo(-500, 6);
    expect(c.cumul[36]).toBeCloseTo(-500 + 12 * 2410, 6);
  });
  it("applique la hausse de salaire à partir de la 2e année d'emploi", () => {
    const c = simuler(a({ ...base, fraisAnnuels: 0 }, 0.1), 48);
    expect(c.cumul[36]).toBeCloseTo(12 * 2410, 6);
    expect(c.cumul[48] - c.cumul[36]).toBeCloseTo(12 * 2410 * 1.1, 6);
  });
  it("rend le prêt neutre hors intérêts", () => {
    const sans = simuler({ ...prive, pret: { ...prive.pret, montant: 0 } }, 144);
    const avec = simuler(prive, 144);
    expect(sans.cumul[144] - avec.cumul[144]).toBeCloseTo(avec.interets, 4);
  });
  it("ne coûte rien quand son taux égale l'inflation, et moins que les intérêts versés au-dessus", () => {
    const taux = 1200 * ((1 + INFLATION) ** (1 / 12) - 1);
    expect(simuler({ ...prive, pret: { ...prive.pret, taux } }, 144).interets).toBeCloseTo(0, 6);
    const c = simuler(prive, 144);
    expect(c.interets).toBeGreaterThan(0);
    expect(c.interets).toBeLessThan(c.mensualite * 60 - 15000);
  });
  it("garde la mensualité que l'on paie vraiment", () => {
    const c = simuler(prive, 144);
    expect(c.mensualite).toBeCloseTo(mensualitePret(15000 * (1 + 0.04 / 12) ** 24, 4, 60), 6);
    expect(c.finPret).toBe(84);
  });
  it("plafonne le prêt aux frais de scolarité", () => {
    const c = simuler({ ...base, pret: { montant: 50000, taux: 4, dureeAnnees: 5 } }, 144);
    expect(c.mensualite).toBeLessThan(15);
  });
});

describe("duel", () => {
  it("privé contre public : rentable 5 ans et 8 mois après le diplôme", () => {
    const d = duel(base, prive);
    expect(d.verdict).toMatchObject({ cher: "b", statut: "bascule", moisBascule: 92, moisApresDiplome: 68 });
    expect(Math.round(d.verdict.ecartFinal)).toBe(18979);
  });
  it("un niveau de salaire inconnu garde le salaire du milieu", () => {
    expect(auNiveau(prive, { bas: 0.9, haut: 1.1 }, undefined as unknown as "bas")).toEqual(prive);
  });
  it("privé contre alternance : jamais rentable", () => {
    const d = duel(alternance, prive);
    expect(d.verdict.statut).toBe("jamais");
    expect(Math.round(d.verdict.ecartFinal)).toBe(-34410);
    expect(d.verdict.tardif === null || d.verdict.tardif > 120).toBe(true);
  });
  it("dit quand un parcours devient rentable après 10 ans", () => {
    const d = duel(base, { ...prive, salaireSortie: 2560 });
    expect(d.verdict.statut).toBe("jamais");
    expect(d.verdict.tardif).toBeGreaterThan(120);
    expect(duel(base, { ...prive, salaireSortie: 2000 }).verdict.tardif).toBeNull();
  });
  it("repère le parcours cher quel que soit son côté", () => {
    const d = duel(prive, base);
    expect(d.verdict.cher).toBe("a");
    expect(d.verdict.moisBascule).toBe(92);
  });
  it("parcours identiques : immédiat, écart nul", () => {
    const d = duel(base, base);
    expect(d.verdict.statut).toBe("immediat");
    expect(d.verdict.ecartFinal).toBe(0);
  });
  it("garde un horizon commun quand les durées diffèrent", () => {
    const d = duel(base, { ...prive, duree: 5 });
    expect(d.horizon).toBe(180);
    expect(d.a.cumul).toHaveLength(181);
    expect(d.b.cumul).toHaveLength(181);
  });
});

describe("évolution du salaire", () => {
  const ecole: Parcours = { ...base, evolution: { premiere: 0.09, ensuite: 0.02, avance: 0.035 } };
  it("applique la première hausse, puis le rythme annuel", () => {
    expect(salaireApres(ecole, 0)).toBe(2410);
    expect(salaireApres(ecole, 1)).toBeCloseTo(2410 * 1.09, 6);
    expect(salaireApres(ecole, 4)).toBeCloseTo(2410 * 1.09 * 1.02 ** 3, 6);
  });
  it("donne à chaque parcours sa propre hausse dans le duel", () => {
    const d = duel({ ...base, evolution: { premiere: 0.05, ensuite: 0.02, avance: null } }, ecole);
    expect(d.b.cumul[36]).toBeCloseTo(d.a.cumul[36], 6);
    expect(d.b.cumul[48] - d.a.cumul[48]).toBeCloseTo(12 * 2410 * 0.04, 6);
  });
  it("retrouve le salaire visé à 10 ans", () => {
    const ensuite = viserDixAns(ecole, 4000);
    expect(Math.abs(salaireDixAns({ ...ecole, evolution: { ...ecole.evolution!, ensuite } }) - 4000)).toBeLessThan(1);
  });
  it("reprend la moyenne nationale sur les anciennes sauvegardes", () => {
    expect(salaireApres({ salaireSortie: 2000 }, 1)).toBeGreaterThan(2000);
  });
});

describe("seuils", () => {
  const evaluer = rentabiliteFace(base, horizonMois(base, prive));
  it("retrouve la bascule du duel", () => {
    expect(evaluer(prive)).toBe(duel(base, prive).verdict.moisApresDiplome);
  });
  it("donne le prix et le salaire exacts à la limite du délai", () => {
    const s = seuils(prive, base, 60);
    expect(evaluer(avecFrais(prive, s.fraisMax!))!).toBeLessThanOrEqual(60);
    expect(evaluer(avecFrais(prive, s.fraisMax! + 50))!).toBeGreaterThan(60);
    expect(evaluer({ ...prive, salaireSortie: s.salaireMin! })!).toBeLessThanOrEqual(60);
    expect(evaluer({ ...prive, salaireSortie: s.salaireMin! - 10 })!).toBeGreaterThan(60);
  });
  it("signale qu'aucun prix ne suffit quand le salaire est trop bas", () => {
    expect(seuils({ ...prive, salaireSortie: 2000 }, base, 120).fraisMax).toBeNull();
  });
  it("garde la part empruntée quand les frais changent", () => {
    expect(avecFrais(prive, 5000).pret.montant).toBeCloseTo(7500, 6);
  });
});

describe("imprévus", () => {
  it("6 mois sans emploi coûtent 6 mois de salaire, hausse décalée comprise", () => {
    const sans = simuler(a({ ...base, fraisAnnuels: 0 }, 0), 144);
    const avec = simuler(a({ ...base, fraisAnnuels: 0 }, 0), 144, 6);
    expect(sans.cumul[144] - avec.cumul[144]).toBeCloseTo(6 * 2410, 6);
  });
  it("ne change rien entre deux parcours identiques : ils frappent des deux côtés", () => {
    for (const i of imprevus(base, base)) expect(i.ecart).toBe(0);
  });
  it("réduit l'avance du parcours cher", () => {
    const d = duel(base, prive).verdict;
    const liste = imprevus(prive, base);
    expect(liste).toHaveLength(3);
    for (const i of liste) expect(i.ecart).toBeLessThan(d.ecartFinal);
  });
});

describe("repères de temps", () => {
  it("compte depuis le diplôme du parcours cher, comme le verdict", () => {
    const d = duel({ ...base, duree: 1 }, { ...prive, duree: 3 });
    expect(nommerMois(d, 36)).toEqual({ diplome: "Diplôme B", annees: 0 });
    expect(nommerMois(d, 12).diplome).toBe("Diplôme A");
    if (d.verdict.moisBascule !== null) expect(nommerMois(d, d.verdict.moisBascule).annees * 12).toBe(d.verdict.moisApresDiplome);
    expect(nommerMois(d, d.horizon).annees).toBe(10);
  });
  it("n'écrit qu'un diplôme quand les études durent autant", () => {
    const d = duel(base, { ...prive, duree: base.duree });
    expect(nommerMois(d, base.duree * 12).diplome).toBe("Diplôme");
  });
});
