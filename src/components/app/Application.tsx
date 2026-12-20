"use client";

import { AnimatePresence, MotionConfig, motion } from "motion/react";
import dynamic from "next/dynamic";
import { useCallback, useEffect, useState } from "react";
import { EcranBudget } from "@/components/budget/EcranBudget";
import { EcranDuel } from "@/components/duel/EcranDuel";
import { EcranMarche } from "@/components/marche/EcranMarche";
import { pose } from "@/components/ui/mouvement";
import { Avertissement } from "./Avertissement";
import { FournisseurAvis } from "./Avis";
import { Entete, ETAPES } from "./Entete";
import { FournisseurApp, useApp } from "./etat";
import { FeuilleImprimable } from "./FeuilleImprimable";
import { Palette } from "./Palette";
import { PiedDePage } from "./PiedDePage";
import { Tiroir } from "./Tiroir";
import { Visite } from "./Visite";

const Attente = () => <div className="min-h-dvh bg-fond" />;
const SceneGlobe = dynamic(() => import("@/components/globe/SceneGlobe"), { ssr: false, loading: Attente });

const ECRANS = { marche: EcranMarche, duel: EcranDuel, budget: EcranBudget };

function Contenu() {
  const { etat, pret } = useApp();
  const [tiroir, setTiroir] = useState(false);
  const [palette, setPalette] = useState(false);
  const [visite, setVisite] = useState(false);
  const { vue } = etat;
  const finVisite = useCallback(() => setVisite(false), []);
  const ouvrirTiroir = useCallback(() => setTiroir(true), []);

  useEffect(() => {
    const raccourci = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") { e.preventDefault(); setPalette((p) => !p); }
    };
    addEventListener("keydown", raccourci);
    return () => removeEventListener("keydown", raccourci);
  }, []);

  useEffect(() => {
    scrollTo({ top: 0, behavior: "instant" });
    document.title = vue === "lieu" ? "Bascule : vos études valent-elles leur prix ?" : `${ETAPES.find((e) => e.vue === vue)!.label}, ${etat.metier?.titre} | Bascule`;
  }, [vue, etat.metier]);

  if (!pret) return <Attente />;
  const Ecran = vue === "lieu" ? null : ECRANS[vue];
  return (
    <>
      <Entete onTiroir={ouvrirTiroir} onPalette={() => setPalette(true)} />
      <main className="ecran">
        <AnimatePresence mode="wait" initial={false}>
          {Ecran ? (
            <motion.div
              key={vue} initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, transition: { duration: 0.12 } }} transition={pose}
              className="mx-auto max-w-[1360px] px-5 pt-24 pb-36 sm:px-8 md:pt-28 md:pb-24"
            >
              <Ecran />
              <PiedDePage />
            </motion.div>
          ) : <SceneGlobe key="lieu" onDemo={() => setVisite(true)} />}
        </AnimatePresence>
      </main>
      <Tiroir ouvert={tiroir} onFermer={() => setTiroir(false)} />
      <Palette ouvert={palette} onFermer={() => setPalette(false)} onTiroir={ouvrirTiroir} />
      <AnimatePresence>{visite && <Visite onFin={finVisite} />}</AnimatePresence>
      {vue === "lieu" && <Avertissement />}
      <FeuilleImprimable />
    </>
  );
}

export default function Application() {
  return (
    <MotionConfig reducedMotion="user">
      <FournisseurApp>
        <FournisseurAvis><Contenu /></FournisseurAvis>
      </FournisseurApp>
    </MotionConfig>
  );
}
