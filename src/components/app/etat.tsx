"use client";

import { createContext, use, useCallback, useEffect, useMemo, useReducer, useRef, useState, type ReactNode } from "react";
import type { Budget, Metier, Parcours, Simulation, Ville } from "@/types";
import { BUDGET_DEFAUT } from "@/lib/budget";
import { metierParId } from "@/lib/donnees";
import { duel, type Duel, type Niveau } from "@/lib/finance";
import { avecOrigine, enAlternance, enContrat, parcoursType, recaler, retrouverOrigine, sansAlternance } from "@/lib/parcours";
import { decoder, encoder } from "@/lib/partage";
import { villeDepuisInsee } from "@/lib/villes";

export type Vue = "lieu" | "marche" | "duel" | "budget";
export type Cote = "a" | "b";

export interface Etat {
  vue: Vue;
  metier: Metier | null;
  ville: Ville | null;
  a: Parcours | null;
  b: Parcours | null;
  budget: Budget;
  competences: number[];
  /** Parcours dont le salaire et le prêt servent au budget. */
  retenu: Cote;
  /** Place des deux diplômés dans l'échelle des salaires, pour l'écran Duel. */
  niveau: Niveau;
}

type Action =
  | { type: "vue"; vue: Vue }
  | { type: "metier"; metier: Metier }
  | { type: "ville"; ville: Ville; garderVue?: boolean }
  | { type: "parcours"; cote: Cote; parcours: Partial<Parcours> }
  /** Formation du classement : ses chiffres deviennent les valeurs de départ. */
  | { type: "placer"; cote: Cote; parcours: Parcours; dureeAdverse: number }
  | { type: "reinitialiser"; cote: Cote }
  | { type: "preset"; cote: Cote; preset: "public" | "prive" }
  | { type: "alternance"; cote: Cote; actif: boolean }
  /** Rend un parcours exactement tel qu'il était. */
  | { type: "remettre"; cote: Cote; parcours: Parcours }
  | { type: "budget"; budget: Partial<Budget> }
  | { type: "competence"; index: number }
  | { type: "retenu"; cote: Cote }
  | { type: "niveau"; niveau: Niveau }
  | { type: "charger"; etat: Partial<Etat> };

const INITIAL: Etat = {
  vue: "lieu", metier: null, ville: null, a: null, b: null, budget: BUDGET_DEFAUT, competences: [], retenu: "a", niveau: "milieu",
};

const preremplir = (metier: Metier | null, ville: Ville | null) =>
  metier && ville ? { a: avecOrigine(parcoursType(metier, "public", ville)), b: avecOrigine(parcoursType(metier, "prive", ville)) } : { a: null, b: null };

/** Les deux parcours reposent toujours sur la même base de salaire et la même spécialité. */
function accorderDuel(e: Etat): Etat {
  if (!e.metier || !e.ville || !e.a || !e.b) return e;
  const a = recaler(e.a, e.b, e.metier, e.ville);
  return { ...e, a, b: recaler(e.b, a, e.metier, e.ville) };
}

function reduire(e: Etat, x: Action): Etat {
  switch (x.type) {
    case "vue":
      return x.vue !== "lieu" && (!e.metier || !e.ville) ? e : { ...e, vue: x.vue };
    case "metier":
      return { ...e, metier: x.metier, competences: [], niveau: "milieu", ...preremplir(x.metier, e.ville) };
    case "ville": {
      const vue = x.garderVue ? e.vue : e.metier ? "marche" : "lieu";
      // Changer de ville garde les réglages, seuls les salaires des parcours types suivent.
      if (e.metier && e.a && e.b) return accorderDuel({ ...e, ville: x.ville, vue });
      return { ...e, ville: x.ville, vue, ...preremplir(e.metier, x.ville) };
    }
    case "parcours": {
      const p = e[x.cote];
      if (!p) return e;
      const suite = { ...e, [x.cote]: { ...p, ...x.parcours } };
      // En alternance, la durée change la part payée par l'employeur.
      return p.horsAlternance && x.parcours.duree ? accorderDuel(suite) : suite;
    }
    case "placer": {
      const face: Cote = x.cote === "a" ? "b" : "a", p = e[face];
      const suivi = p && p.duree !== x.dureeAdverse
        ? { ...p, duree: x.dureeAdverse, ...(p.origine && { origine: { ...p.origine, duree: x.dureeAdverse } }) } : p;
      return accorderDuel({ ...e, [x.cote]: avecOrigine(x.parcours), [face]: suivi });
    }
    case "reinitialiser": {
      const p = e[x.cote];
      return p?.origine ? { ...e, [x.cote]: { ...p, ...p.origine, ...(p.horsAlternance && { horsAlternance: { ...p.horsAlternance, ...p.horsAlternance.origine } }) } } : e;
    }
    case "preset": {
      const p = e[x.cote];
      if (!e.metier || !e.ville || !p) return e;
      const type = avecOrigine(parcoursType(e.metier, x.preset, e.ville));
      return accorderDuel({ ...e, [x.cote]: enContrat(p) ? enAlternance(type, e.metier, e.ville, null) : type });
    }
    case "alternance": {
      const p = e[x.cote], face = e[x.cote === "a" ? "b" : "a"];
      if (!e.metier || !e.ville || !p || !face) return e;
      return accorderDuel({ ...e, [x.cote]: (x.actif ? enAlternance : sansAlternance)(p, e.metier, e.ville, face) });
    }
    case "remettre":
      return accorderDuel({ ...e, [x.cote]: x.parcours });
    case "budget":
      return { ...e, budget: { ...e.budget, ...x.budget } };
    case "competence":
      return {
        ...e,
        competences: e.competences.includes(x.index) ? e.competences.filter((i) => i !== x.index) : [...e.competences, x.index],
      };
    case "retenu":
      return { ...e, retenu: x.cote };
    case "niveau":
      return { ...e, niveau: x.niveau };
    case "charger": {
      const n: Etat = { ...e, niveau: "milieu", ...x.etat };
      return n.metier && n.ville ? { ...n, a: n.a && retrouverOrigine(n.a, n.metier, n.ville, n.b), b: n.b && retrouverOrigine(n.b, n.metier, n.ville, n.a) } : n;
    }
  }
}

interface Contexte {
  etat: Etat;
  agir: (x: Action) => void;
  /** Duel calculé, null tant que métier et ville ne sont pas choisis. */
  resultat: Duel | null;
  lienPartage: () => string;
  ouvrir: (s: Simulation) => void;
  pret: boolean;
}

const Ctx = createContext<Contexte | null>(null);

export function useApp() {
  const c = use(Ctx);
  if (!c) throw new Error("useApp doit être utilisé dans FournisseurApp");
  return c;
}

const VUES: Vue[] = ["lieu", "marche", "duel", "budget"];

export function FournisseurApp({ children }: { children: ReactNode }) {
  const [etat, agir] = useReducer(reduire, INITIAL);
  const [pret, setPret] = useState(false);

  // Reprend le métier, la ville et l'écran depuis l'URL (lien partagé ou rechargement).
  useEffect(() => {
    let annule = false;
    (async () => {
      const q = new URLSearchParams(location.search);
      const scenario = q.get("s") ? decoder(q.get("s")!) : null;
      const metier = metierParId(scenario?.metier ?? q.get("metier"));
      const insee = scenario?.ville ?? q.get("ville");
      const ville = insee && /^\d[\dAB]\d{3}$/.test(insee) ? await villeDepuisInsee(insee).catch(() => null) : null;
      if (annule) return;
      const demandee = VUES.find((v) => v === q.get("vue")) ?? (scenario ? "duel" : "marche");
      agir({
        type: "charger",
        etat: {
          metier, ville,
          ...(scenario && metier && ville ? { a: scenario.a, b: scenario.b, budget: scenario.budget } : preremplir(metier, ville)),
          vue: metier && ville ? demandee : "lieu",
        },
      });
      setPret(true);
    })();
    return () => { annule = true; };
  }, []);

  // Le bouton retour du navigateur revient à l'écran précédent.
  const vueEcrite = useRef<Vue | null>(null);
  useEffect(() => {
    const retour = () => {
      const vue = VUES.find((v) => v === new URLSearchParams(location.search).get("vue")) ?? "lieu";
      vueEcrite.current = vue;
      agir({ type: "vue", vue });
    };
    addEventListener("popstate", retour);
    return () => removeEventListener("popstate", retour);
  }, []);

  useEffect(() => {
    if (!pret) return;
    const q = new URLSearchParams();
    if (etat.metier) q.set("metier", etat.metier.id);
    if (etat.ville) q.set("ville", etat.ville.insee);
    if (etat.vue !== "lieu") q.set("vue", etat.vue);
    const url = q.size ? `?${q}` : location.pathname;
    if (vueEcrite.current === null || vueEcrite.current === etat.vue) history.replaceState(null, "", url);
    else history.pushState(null, "", url);
    vueEcrite.current = etat.vue;
  }, [pret, etat.metier, etat.ville, etat.vue]);

  const resultat = useMemo(() => {
    if (!etat.metier || !etat.a || !etat.b) return null;
    return duel(etat.a, etat.b);
  }, [etat.metier, etat.a, etat.b]);

  const lienPartage = useCallback(() => {
    const { metier, ville, a, b, budget } = etat;
    if (!metier || !ville || !a || !b) return location.href;
    return `${location.origin}${location.pathname}?s=${encoder({ metier: metier.id, ville: ville.insee, a, b, budget })}`;
  }, [etat]);

  const ouvrir = useCallback((s: Simulation) => {
    const metier = metierParId(s.metierId);
    if (metier) agir({ type: "charger", etat: { metier, ville: s.ville, a: s.a, b: s.b, budget: s.budget, competences: s.competences ?? [], vue: "duel" } });
  }, []);

  const valeur = useMemo(() => ({ etat, agir, resultat, lienPartage, ouvrir, pret }), [etat, resultat, lienPartage, ouvrir, pret]);
  return <Ctx value={valeur}>{children}</Ctx>;
}
