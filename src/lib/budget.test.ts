import { describe, expect, it } from "vitest";
import { BUDGET_DEFAUT, loyerEstime, resteAVivre, viabilite, villesAlternatives } from "./budget";
import { METIERS, salaireLocal, tensionLocale, villeParInsee } from "./donnees";

const dev = METIERS.find((m) => m.id === "developpeur-full-stack")!;
const paris = villeParInsee("75056")!;

describe("budget", () => {
  it("calcule loyer et reste à vivre", () => {
    expect(loyerEstime(paris, "studio")).toBe(850);
    const r = resteAVivre(3000, paris, BUDGET_DEFAUT, 100)!;
    expect(r.reste).toBe(3000 - 850 - 220 - 100);
  });
  it("classe la viabilité", () => {
    expect(viabilite(1200, 0.25)).toBe("confortable");
    expect(viabilite(1200, 0.4)).toBe("tendu");
    expect(viabilite(400, 0.2)).toBe("critique");
  });
  it("propose 3 villes strictement meilleures, triées", () => {
    const s = salaireLocal(dev, "75").montant;
    const actuel = resteAVivre(s, paris, { ...BUDGET_DEFAUT, logement: "t2" })!;
    const alt = villesAlternatives(dev, paris, { ...BUDGET_DEFAUT, logement: "t2" }, actuel);
    expect(alt.length).toBeLessThanOrEqual(3);
    for (const a of alt) expect(a.gain).toBeGreaterThan(0);
    expect(alt.map((a) => a.reste)).toEqual([...alt.map((a) => a.reste)].sort((x, y) => y - x));
  });
});

it("chaque métier a une tension et un salaire plausibles", () => {
  expect(METIERS).toHaveLength(25);
  for (const m of METIERS) {
    expect(m.competences_cles).toHaveLength(5);
    expect(tensionLocale(m.id, "69").pourcentage).toBeGreaterThan(0);
    expect(m.salaire_debutant_net_fallback).toBeGreaterThan(1500);
  }
});
