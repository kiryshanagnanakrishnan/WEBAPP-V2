"use client";

import { Info } from "lucide-react";
import { motion } from "motion/react";
import { useState } from "react";
import { ressort } from "@/components/ui/mouvement";
import { Verre } from "@/components/ui/Verre";
import { Dialogue } from "./Dialogue";

// Remis à zéro à chaque chargement de la page : l'avertissement revient à chaque visite,
// mais pas à chaque retour sur la carte pendant la même visite.
let luCetteVisite = false;

/** Avertissement affiché à l'arrivée sur la carte : les montants sont des repères, pas des promesses. */
export function Avertissement() {
  const [ouvert, setOuvert] = useState(() => !luCetteVisite);

  const fermer = () => {
    luCetteVisite = true;
    setOuvert(false);
  };

  return (
    <Dialogue ouvert={ouvert} onFermer={fermer} label="Avertissement sur les montants" className="m-auto w-[min(32rem,calc(100vw-2rem))] rounded-[1.75rem] bg-transparent p-0 shadow-petite">
      <motion.div
        initial={{ opacity: 0, y: 20, scale: 0.97 }} animate={{ opacity: 1, y: 0, scale: 1 }} transition={ressort}
        className="relative isolate rounded-[inherit] p-6 sm:p-7"
      >
        <Verre force={40} bord={26} flou={18} />
        <div className="flex items-center gap-3">
          <span className="grid size-10 shrink-0 place-items-center rounded-full bg-voile"><Info size={20} aria-hidden /></span>
          <h2 className="text-lg font-semibold tracking-wide">DISCLAIMER</h2>
        </div>
        <p className="mt-4 text-[0.9375rem] leading-relaxed text-encre-2">
          Les montants affichés sont des moyennes issues de données publiques officielles, observées sur des promotions
          passées. Ils ne garantissent en aucun cas le salaire à la sortie d&apos;une formation et sont à considérer
          avec précaution.
        </p>
        <button autoFocus onClick={fermer} className="bouton bouton-plein mt-6 min-h-11 w-full px-5 sm:w-auto">J&apos;ai compris</button>
      </motion.div>
    </Dialogue>
  );
}
