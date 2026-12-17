"use client";

import { ChevronRight, X } from "lucide-react";
import { motion } from "motion/react";
import { useEffect, useState } from "react";
import { pose } from "@/components/ui/mouvement";
import { Verre } from "@/components/ui/Verre";
import { metierParId, villeParInsee } from "@/lib/donnees";
import { useApp } from "./etat";

const DUREE = 8000;

/** Visite guidée : un vrai scénario calculé en direct, pas une vidéo. */
export function Visite({ onFin }: { onFin: () => void }) {
  const { agir } = useApp();
  const [i, setI] = useState(0);
  const scenes = [
    { texte: "Exemple : devenir chef de produit marketing. La carte montre ce qu'il resterait chaque mois dans 40 villes.", faire: () => { agir({ type: "vue", vue: "lieu" }); agir({ type: "metier", metier: metierParId("chef-produit-marketing")! }); } },
    { texte: "À Lyon : salaire, tension de recrutement et loyer. En dessous, les formations classées sur des chiffres officiels.", faire: () => agir({ type: "ville", ville: villeParInsee("69123")! }) },
    { texte: "Master public contre école de commerce. La barre du temps avance et penche vers le parcours qui a rapporté le plus.", faire: () => agir({ type: "vue", vue: "duel" }) },
    { texte: "Le salaire, découpé en 30 jours : ceux qui paient le loyer et ceux qui restent pour vous.", faire: () => agir({ type: "vue", vue: "budget" }) },
    { texte: "À vous : changez de métier, de ville, ou bougez les curseurs.", faire: () => agir({ type: "vue", vue: "duel" }) },
  ];

  useEffect(() => {
    scenes[i].faire();
    const t = setTimeout(() => (i < scenes.length - 1 ? setI(i + 1) : onFin()), DUREE);
    return () => clearTimeout(t);
    // Chaque scène se joue une fois, à son tour.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [i]);

  return (
    <motion.aside
      aria-label="Visite guidée" initial={{ opacity: 0, y: 40 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 30 }} transition={pose}
      className="ecran fixed inset-x-4 bottom-[calc(5rem+env(safe-area-inset-bottom))] z-[65] mx-auto max-w-xl isolate overflow-hidden rounded-[1.75rem] shadow-petite md:bottom-6"
    >
      <Verre classe="verre-dense" />
      <div className="flex items-center gap-1 p-2 pl-6">
        <p className="flex-1 py-2 text-[0.9375rem] leading-snug" aria-live="polite">{scenes[i].texte}</p>
        <button onClick={() => (i < scenes.length - 1 ? setI(i + 1) : onFin())} aria-label="Étape suivante" className="grid size-11 shrink-0 place-items-center rounded-full hover:bg-voile"><ChevronRight size={20} aria-hidden /></button>
        <button onClick={onFin} aria-label="Quitter la visite" className="grid size-11 shrink-0 place-items-center rounded-full hover:bg-voile"><X size={18} aria-hidden /></button>
      </div>
      <motion.div key={i} className="h-1 origin-left bg-action" initial={{ scaleX: 0 }} animate={{ scaleX: 1 }} transition={{ duration: DUREE / 1000, ease: "linear" }} />
    </motion.aside>
  );
}
