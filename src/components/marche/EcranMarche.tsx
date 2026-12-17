"use client";

import { ArrowRight } from "lucide-react";
import { motion } from "motion/react";
import { useApp } from "@/components/app/etat";
import { entree } from "@/components/ui/mouvement";
import { loyerEstime } from "@/lib/budget";
import { salaireLocal, tensionLocale } from "@/lib/donnees";
import { deVille } from "@/lib/format";
import type { Metier, Ville } from "@/types";
import { ClassementFormations } from "./ClassementFormations";
import { KpiMarche } from "./KpiMarche";

/** Le marché en une phrase : ce que pèse le loyer, et qui a la main entre candidats et employeurs. */
function phraseMarche(metier: Metier, ville: Ville) {
  const loyer = loyerEstime(ville, "studio");
  const ratio = loyer ? salaireLocal(metier, ville.departement).montant / loyer : null;
  const { niveau } = tensionLocale(metier.id, ville.departement);
  const logement = ratio === null ? "" : ratio >= 3.5 ? "le loyer passe bien" : ratio >= 2.8 ? "le loyer passe tout juste" : "le loyer pèse lourd";
  const bon = ratio !== null && ratio >= 2.8;
  const emploi = niveau >= 4 ? "les employeurs recrutent" : niveau === 3 ? "le marché est équilibré" : "la concurrence est rude";
  const lien = bon === niveau >= 3 ? "et" : "mais";
  return logement ? `${logement}, ${lien} ${emploi}` : emploi;
}

export function EcranMarche() {
  const { etat, agir } = useApp();
  const { metier, ville } = etat;
  if (!metier || !ville) return null;
  return (
    <>
      <motion.h1 {...entree(0)} className="max-w-[24ch] text-[clamp(2rem,1.2rem+3vw,3.6rem)]">
        {metier.titre} {deVille(ville.nom)}&nbsp;: {phraseMarche(metier, ville)}
      </motion.h1>
      <div className="mt-8 md:mt-10"><KpiMarche metier={metier} ville={ville} /></div>
      <div className="mt-8 flex flex-wrap items-center gap-x-5 gap-y-3">
        <button className="bouton bouton-plein" onClick={() => agir({ type: "vue", vue: "duel" })}>
          Comparer deux parcours <ArrowRight size={18} aria-hidden />
        </button>
        <p className="text-[0.9375rem] text-encre-3">Ou placez une formation du classement en A ou en B.</p>
      </div>
      <ClassementFormations key={metier.id} metier={metier} ville={ville} />
    </>
  );
}
