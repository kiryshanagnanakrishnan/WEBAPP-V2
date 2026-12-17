import { describe, expect, it } from "vitest";
import type { Formation, Metier, Parcours } from "@/types";
import { phraseVerdict } from "@/components/duel/verdict";
import { EVOLUTION, metierParId, salaireLocal, villeParInsee } from "./donnees";
import { duel, fourchette } from "./finance";
import { avecOrigine, avecSpecialite, baseSalaire, effetSpecialite, fraisMoyens, enAlternance, enContrat, recaler, sansAlternance, GRANDE_ECOLE, specialiteDe, estModifie, parcoursType, placerFormation, quartsSalaire, retrouverOrigine } from "./parcours";

const rennes = villeParInsee("35238")!;
const formation = (typeDiplome: string, secteur: Formation["secteur"] = "public"): Formation => ({
  id: "x", etablissement: "Université X", diplome: "Diplôme", typeDiplome, region: "", secteur, tauxEmploi: 80,
  salaireQ1: null, salaireMedian: 2500, salaireQ3: null, sortants: 50, promosSalaire: ["2022"], promosEmploi: ["2022"],
  salairePrecedent: null, tauxPrecedent: null, tauxRecentPrecedent: null, tauxRecent: null, promosRecent: [], sortantsRecent: null, noteSalaire: 2500, noteEmploi: 80, noteRecent: null,
  avance: null, avanceBrute: null, avanceSortants: null,
});

describe("placerFormation", () => {
  const comptable = metierParId("comptable")!;
  const licencePro = parcoursType(comptable, "public", rennes);
  it("compte 3 ans pour un master face à une licence pro d'un an", () => {
    const r = placerFormation(formation("Master LMD"), comptable, rennes, false, licencePro);
    expect(r).toMatchObject({ parcours: { duree: 3, salaireSortie: 2500, sourceSalaire: "insersup" }, dureeAdverse: 1, depart: 2 });
  });
  it("garde un an pour une autre licence pro", () => {
    expect(placerFormation(formation("Licence professionnelle"), comptable, rennes, false, licencePro).parcours.duree).toBe(1);
  });
  it("allonge le master adverse quand on lui oppose une licence", () => {
    const dev = metierParId("developpeur-full-stack")!;
    const r = placerFormation(formation("Licence professionnelle"), dev, rennes, false, parcoursType(dev, "public", rennes));
    expect(r).toMatchObject({ parcours: { duree: 1 }, dureeAdverse: 3, depart: 2 });
  });
  it("finance à crédit la moitié du coût total d'une école privée", () => {
    const r = placerFormation(formation("Master LMD", "prive"), comptable, rennes, false, licencePro);
    expect(r.parcours.pret.montant).toBe(Math.round((7000 * 3) / 2 / 500) * 500);
  });
});

describe("évolution par école", () => {
  const dev = metierParId("developpeur-full-stack")!;
  const face = parcoursType(dev, "public", rennes);
  const placer = (avance: number | null) => placerFormation({ ...formation("Master LMD"), avance }, dev, rennes, false, face).parcours.evolution!;
  it("ajoute l'avance mesurée à la seule première hausse", () => {
    expect(placer(0.03).premiere).toBeCloseTo((1 + EVOLUTION.premiere) * 1.03 - 1, 3);
    expect(placer(0.03).ensuite).toBe(EVOLUTION.ensuite);
  });
  it("garde la moyenne nationale sans mesure", () => expect(placer(null)).toEqual(EVOLUTION));
});

describe("spécialité d'une grande école", () => {
  const audit = metierParId("auditeur-financier")!;
  const preset = parcoursType(audit, "public", rennes);
  const pge = { ...formation("Diplôme visé niveau bac + 5 grade master", "prive"), diplome: GRANDE_ECOLE, salaireMedian: 3000 };
  const finance = placerFormation({ ...formation("Master LMD"), diplome: "Finance" }, audit, rennes, false, preset).parcours;
  it("prend la spécialité du master d'en face", () => {
    const p = placerFormation(pge, audit, rennes, false, finance).parcours;
    expect(p).toMatchObject({ specialite: "Finance", salaireEcole: 3000, sourceSalaire: "ajuste" });
    expect(p.salaireSortie).toBe(Math.round((3000 * (1 + effetSpecialite("Finance"))) / 10) * 10);
    expect(avecSpecialite(p, null)).toMatchObject({ salaireSortie: 3000, sourceSalaire: "insersup" });
  });
  it("garde le chiffre publié quand le métier a plusieurs spécialités et que rien n'est en face", () => {
    expect(placerFormation(pge, audit, rennes, false, preset).parcours).toMatchObject({ salaireSortie: 3000, sourceSalaire: "insersup" });
  });
  it("lit les intitulés de gestion", () => {
    expect(["Finance", "Comptabilité-contrôle-audit", "Contrôle, audit, reporting financier", "Marketing, vente", "Psychologie"].map(specialiteDe))
      .toEqual(["Finance", "Comptabilité et audit", "Contrôle de gestion", "Marketing", null]);
  });
});

describe("valeurs de départ", () => {
  const p = avecOrigine(parcoursType(metierParId("comptable")!, "prive", rennes));
  it("repère un chiffre changé, pas un nom", () => {
    expect(estModifie(p)).toBe(false);
    expect(estModifie({ ...p, intitule: "Mon école" })).toBe(false);
    expect(estModifie({ ...p, fraisAnnuels: 1 })).toBe(true);
    expect(estModifie({ ...p, pret: { ...p.pret, taux: 9 } })).toBe(true);
  });
  it("repère un salaire à 10 ans changé, et complète les anciennes sauvegardes", () => {
    expect(estModifie({ ...p, evolution: { ...EVOLUTION, ensuite: 0.05 } })).toBe(true);
    const repris = retrouverOrigine({ ...p, evolution: undefined, origine: { ...p.origine!, evolution: undefined } }, metierParId("comptable")!, rennes);
    expect(estModifie(repris)).toBe(false);
    expect(repris.origine!.evolution).toEqual(EVOLUTION);
  });
  it("revient aux valeurs de départ", () => {
    const change = { ...p, duree: 5, salaireSortie: 4000, sourceSalaire: "manuel" as const };
    expect({ ...change, ...change.origine }).toEqual(p);
  });
});

describe("même base de salaire des deux côtés", () => {
  const paris = villeParInsee("75056")!;
  const audit = metierParId("auditeur-financier")!;
  const type = parcoursType(audit, "public", paris);
  const pge: Formation = { ...formation("Diplôme visé niveau bac + 5 grade master", "prive"), diplome: GRANDE_ECOLE, salaireMedian: 3000, region: "Bretagne" };
  const duo = (f: Formation, m: Metier = audit) => {
    const a = avecOrigine(parcoursType(m, "public", paris)), b = avecOrigine(placerFormation(f, m, paris, false, a).parcours);
    return { a: recaler(a, b, m, paris), b };
  };
  it("deux parcours types suivent la ville", () => {
    expect(baseSalaire(audit, paris, type)).toEqual({ lieu: "ville", indice: salaireLocal(audit, "75").indice });
  });
  it("face à une grande école, le parcours type passe au niveau national", () => {
    const { a, b } = duo(pge);
    expect(a.salaireSortie).toBe(2520);
    expect(a.salaireSortie).toBeLessThan(type.salaireSortie);
    expect(b.salaireSortie).toBe(3000);
  });
  it("face à une université, il prend le niveau de sa région", () => {
    const { a, b } = duo({ ...formation("Master LMD"), region: "Bretagne" });
    expect(b.formation!.region).toBe("Bretagne");
    expect(a.salaireSortie).toBeLessThan(2520);
  });
  it("un salaire saisi à la main ne bouge pas", () => {
    const b = avecOrigine(placerFormation(pge, audit, paris, false, type).parcours);
    const regle: Parcours = { ...avecOrigine(type), salaireSortie: 2999, sourceSalaire: "manuel" };
    const suite = recaler(regle, b, audit, paris);
    expect(suite.salaireSortie).toBe(2999);
    expect(suite.origine!.salaireSortie).toBe(2520);
  });
  it("recaler deux fois ne change plus rien", () => {
    const { a, b } = duo(pge);
    const b2 = recaler(b, a, audit, paris), a2 = recaler(a, b2, audit, paris);
    expect([a2, recaler(b2, a2, audit, paris)]).toEqual([a, b2]);
  });
});

describe("spécialité de l'école de commerce type", () => {
  it("est celle du métier quand il n'en a qu'une", () => {
    const p = parcoursType(metierParId("chef-produit-marketing")!, "prive", rennes);
    expect(p.specialite).toBe("Marketing");
    expect(p.salaireSortie).toBeLessThan(p.salaireEcole!);
  });
  it("n'existe pas pour un métier sans école de commerce", () => {
    expect(parcoursType(metierParId("ingenieur-genie-civil")!, "prive", rennes).salaireEcole).toBeUndefined();
  });
});

describe("frais publiés", () => {
  const audit = metierParId("auditeur-financier")!;
  const frais = { annees: [10500, 13700, 13700], rentree: 2027, portee: "formation" as const, source: "Onisep" };
  const pge: Formation = { ...formation("Diplôme visé niveau bac + 5 grade master", "prive"), diplome: GRANDE_ECOLE, frais };
  const type = parcoursType(audit, "public", rennes);
  it("gardent les années comparées", () => {
    expect([fraisMoyens(frais.annees, 2), fraisMoyens(frais.annees, 3), fraisMoyens([4000], 3)]).toEqual([13700, 12630, 4000]);
    expect(placerFormation(pge, audit, rennes, false, type).parcours).toMatchObject({ fraisAnnuels: 12630, pret: { montant: 19000 } });
  });
  it("valent aussi pour une école publique chère, et l'employeur n'en laisse qu'une année sur trois", () => {
    expect(placerFormation({ ...pge, secteur: "public" }, audit, rennes, false, type).parcours).toMatchObject({ fraisAnnuels: 12630, pret: { montant: 19000 } });
    expect(placerFormation(pge, audit, rennes, true, type).parcours).toMatchObject({ fraisAnnuels: 4210, pret: { montant: 6500 } });
  });
});

describe("alternance", () => {
  const audit = metierParId("auditeur-financier")!, dev = metierParId("developpeur-full-stack")!;
  const face = avecOrigine(parcoursType(audit, "public", rennes));
  const pge: Formation = { ...formation("Diplôme visé niveau bac + 5 grade master", "prive"), diplome: GRANDE_ECOLE, salaireMedian: 3000, salaireQ1: 2700, salaireQ3: 3600, frais: { annees: [18000], rentree: 2027, portee: "formation", source: "Onisep" } };
  const ecole = (f: Partial<Formation> = {}) => avecOrigine(placerFormation({ ...pge, ...f }, audit, rennes, false, face).parcours);
  const basculer = (p: Parcours) => recaler(enAlternance(p, audit, rennes, face), face, audit, rennes);
  it("garde l'école, son salaire et sa première année à payer", () => {
    const p = basculer(ecole());
    expect(p).toMatchObject({ type: "prive", intitule: ecole().intitule, duree: 3, fraisAnnuels: 6000, remuneration: 700, salaireSortie: 3000, pret: { montant: 9000 } });
    expect(estModifie(p)).toBe(false);
  });
  it("rend exactement les chiffres de l'école quand on la retire", () => {
    for (const p of [ecole(), ecole({ autreRegime: [2600, 2900, 3300] }), recaler(avecOrigine(parcoursType(audit, "prive", rennes)), face, audit, rennes), face]) {
      const rival = avecOrigine(parcoursType(audit, "public", rennes));
      const alterne = recaler(enAlternance(p, audit, rennes, rival), rival, audit, rennes);
      expect(enContrat(alterne)).toBe(true);
      expect(sansAlternance(alterne, audit, rennes, rival)).toEqual(p);
    }
  });
  it("prend le salaire publié des apprentis, avec ses quarts et la même spécialité", () => {
    const p = basculer(ecole({ autreRegime: [2610, 2900, 3190] }));
    expect(p).toMatchObject({ salaireSortie: 2900, salaireEcole: 2900, formation: { quarts: [0.9, 1.1] } });
    const finance = recaler(p, { ...face, specialite: "Finance" }, audit, rennes);
    expect(finance.salaireSortie).toBe(Math.round((2900 * (1 + effetSpecialite("Finance"))) / 10) * 10);
  });
  it("donne le même parcours depuis le classement des alternants", () => {
    const ligne = { ...pge, salaireQ1: 2610, salaireMedian: 2900, salaireQ3: 3190, autreRegime: [2700, 3000, 3600] as [number, number, number] };
    expect(recaler(placerFormation(ligne, audit, rennes, true, face).parcours, face, audit, rennes)).toEqual(basculer(ecole({ autreRegime: [2610, 2900, 3190] })));
  });
  it("suit la durée, sans toucher aux frais réglés à la main", () => {
    const p = basculer(ecole());
    const court = recaler({ ...p, duree: 2 }, face, audit, rennes);
    expect(court).toMatchObject({ fraisAnnuels: 0, remuneration: 1050, pret: { montant: 0 } });
    expect(recaler({ ...court, duree: 3 }, face, audit, rennes)).toEqual(p);
    expect(recaler({ ...p, fraisAnnuels: 1234, duree: 2 }, face, audit, rennes).fraisAnnuels).toBe(1234);
  });
  it("garde le prix réglé avant de choisir l'alternance", () => {
    const regle = { ...ecole(), fraisAnnuels: 21000 };
    const p = basculer(regle);
    expect(p.fraisAnnuels).toBe(7000);
    expect(p.origine!.fraisAnnuels).toBe(6000);
    expect(sansAlternance(p, audit, rennes, face).fraisAnnuels).toBe(21000);
  });
  it("un parcours public type prend les chiffres d'un master en alternance", () => {
    const p = enAlternance(avecOrigine(parcoursType(dev, "public", rennes)), dev, rennes, null);
    const type = parcoursType(dev, "alternance", rennes);
    expect(p).toMatchObject({ type: "alternance", intitule: type.intitule, fraisAnnuels: 0, remuneration: type.remuneration, salaireSortie: type.salaireSortie });
  });
});

describe("verdict", () => {
  const dev = metierParId("developpeur-full-stack")!;
  const a = parcoursType(dev, "public", rennes), b = parcoursType(dev, "prive", rennes);
  it("donne un salaire à atteindre quand l'école ne publie rien", () => {
    const v = phraseVerdict(duel(a, b), a, b);
    const seuil = Number(v.titre.replace(/[^0-9]/g, ""));
    expect(v.titre).toContain("rentable si elle paie au moins");
    const face = (salaireSortie: number) => duel(a, { ...b, salaireSortie, sourceSalaire: "manuel" }).verdict.statut;
    expect([face(seuil - 10), face(seuil)]).toEqual(["jamais", "bascule"]);
  });
  it("rappelle qu'une alternance demande un contrat", () => {
    const alternance = parcoursType(dev, "alternance", rennes);
    expect(phraseVerdict(duel(a, alternance), a, alternance).detail).toContain("employeur");
    expect(phraseVerdict(duel(a, b), a, b).detail).not.toContain("employeur");
  });
});

describe("fourchette selon le salaire", () => {
  const audit = metierParId("auditeur-financier")!;
  const face = parcoursType(audit, "public", rennes);
  const placer = (q: Partial<Formation>) => placerFormation({ ...formation("Master LMD"), ...q }, audit, rennes, false, face).parcours;
  it("reprend les quarts publiés de la formation", () => {
    expect(quartsSalaire(placer({ salaireQ1: 2000, salaireQ3: 3000 }), audit)).toEqual({ bas: 0.8, haut: 1.2, propres: true });
  });
  it("prend ceux du métier sans formation, et rien quand rien n'est publié", () => {
    expect(quartsSalaire(face, audit)).toMatchObject({ propres: false });
    expect(quartsSalaire(face, { ...audit, salaire_q1: null })).toBeNull();
  });
  it("garde le verdict du duel au milieu, et place les deux parcours au même rang", () => {
    const cher = { ...face, type: "prive" as const, fraisAnnuels: 15000, salaireSortie: face.salaireSortie * 1.3 };
    const [bas, milieu, haut] = fourchette(face, cher, { bas: 0.9, haut: 1.1 }, { bas: 0.8, haut: 1.3 });
    expect(milieu.mois).toBe(duel(face, cher).verdict.moisApresDiplome);
    expect(Math.abs(bas.a - face.salaireSortie * 0.9)).toBeLessThanOrEqual(5);
    expect(Math.abs(bas.b - cher.salaireSortie * 0.8)).toBeLessThanOrEqual(5);
    expect(haut.mois!).toBeLessThan(milieu.mois!);
    expect(bas.mois === null || bas.mois > milieu.mois!).toBe(true);
  });
});
