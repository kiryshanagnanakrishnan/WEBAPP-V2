"use client";

import { useMemo } from "react";
import { etapesPour } from "@/components/budget/etapes";
import { verdictComplet } from "@/components/duel/verdict";
import { resteAVivre, villesAlternatives } from "@/lib/budget";
import type { Synthese } from "@/lib/export";
import { useApp } from "./etat";

/** Tout ce que l'écran budget, l'export et l'impression ont en commun. */
export function useSynthese(): Synthese | null {
  const { etat, resultat } = useApp();
  return useMemo(() => {
    const { metier, ville, a, b, budget, retenu } = etat;
    if (!metier || !ville || !a || !b || !resultat) return null;
    const pret = resultat[retenu].mensualite;
    const reste = resteAVivre((retenu === "a" ? a : b).salaireSortie, ville, budget, pret);
    return {
      metier, ville, a, b, resultat, budget, reste, verdict: verdictComplet(metier, resultat, a, b), competences: etat.competences,
      alternatives: reste ? villesAlternatives(metier, ville, budget, reste, pret) : [], etapes: etapesPour(etat, resultat),
    };
  }, [etat, resultat]);
}
