"use client";

import { ArrowRight, Play } from "lucide-react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useApp } from "@/components/app/etat";
import { SelecteurMetier, SelecteurVille } from "@/components/app/Selecteurs";
import { entree, pose, vibrer } from "@/components/ui/mouvement";
import { Verre } from "@/components/ui/Verre";
import { villeParInsee } from "@/lib/donnees";
import { euros } from "@/lib/format";
import type { Ville } from "@/types";
import { Globe, teinte, type Cadre, type Marqueur } from "./moteur";
import { villesPour } from "./marqueurs";

type Phase = "monde" | "france";

/** Place le globe à droite du texte sur grand écran, sous le texte sur mobile. */
function cadrage(l: number, h: number, phase: Phase | { lon: number; lat: number }): Cadre {
  const large = l >= 900 || (l >= 640 && l > h * 1.3); // grand écran, ou téléphone couché
  const x = large ? l * (l >= 900 ? 0.68 : 0.74) : l / 2;
  const zone = large ? Math.min(l * 0.58, h * 0.92) : Math.min(l * 0.96, h * 0.46);
  const y = large ? h * 0.53 : h - zone * 0.58 - 24;
  if (phase === "monde") return { centre: [12, 32], echelle: zone * (large ? 0.46 : 0.5), x, y: large ? y : h - zone * 0.42 };
  if (phase === "france") return { centre: [2.55, 46.5], echelle: zone / 0.2, x, y };
  return { centre: [phase.lon, phase.lat], echelle: (zone / 0.2) * 3.4, x, y };
}

export default function SceneGlobe({ onDemo }: { onDemo: () => void }) {
  const { etat, agir } = useApp();
  const { metier, ville } = etat;
  const reduit = useReducedMotion() ?? false;
  const canvas = useRef<HTMLCanvasElement>(null);
  const globe = useRef<Globe | null>(null);
  const taille = useRef({ l: 0, h: 0 });
  const [survol, setSurvol] = useState<{ m: Marqueur; x: number; y: number } | null>(null);
  const [depart, setDepart] = useState(false);
  const phase: Phase = metier ? "france" : "monde";
  const phaseRef = useRef(phase);
  const { marqueurs, resteParVille, min, max } = useMemo(() => villesPour(metier), [metier]);

  useEffect(() => {
    const el = canvas.current;
    if (!el) return;
    const g = new Globe(el, reduit);
    globe.current = g;
    const mesure = () => {
      const { width, height } = el.getBoundingClientRect();
      taille.current = { l: width, h: height };
      g.dimensionner(width, height);
      const c = cadrage(width, height, phaseRef.current);
      g.placer(phaseRef.current === "monde" ? { ...c, centre: g.rotation ? c.centre : g.centreActuel } : c);
    };
    mesure();
    const obs = new ResizeObserver(mesure);
    obs.observe(el);
    g.demarrer();
    return () => { obs.disconnect(); g.arreter(); globe.current = null; };
  }, [reduit]);

  useEffect(() => {
    const g = globe.current;
    if (!g) return;
    g.marqueurs = marqueurs;
    g.choisi = ville?.insee ?? null;
    const { l, h } = taille.current;
    if (phaseRef.current !== phase) {
      phaseRef.current = phase;
      g.rotation = phase === "monde";
      g.aller(cadrage(l, h, phase), 2400);
    } else if (phase === "france") g.rotation = false;
  }, [phase, marqueurs, ville]);

  /** Plongée sur la ville, puis passage aux résultats. */
  const choisirVille = useCallback((v: Ville) => {
    const g = globe.current;
    vibrer(12);
    if (!metier) { agir({ type: "ville", ville: v }); return; }
    if (!g || depart) return;
    setDepart(true);
    setSurvol(null);
    if (!g.marqueurs.some((m) => m.id === v.insee))
      g.marqueurs = [...g.marqueurs, { id: v.insee, nom: v.nom, lon: v.lon, lat: v.lat, valeur: 0.6, rayon: 6, etiquette: true }];
    g.choisi = v.insee;
    const { l, h } = taille.current;
    g.aller(cadrage(l, h, v), 1500, () => agir({ type: "ville", ville: v }));
  }, [metier, depart, agir]);

  // Glisser pour tourner le globe, toucher pour choisir une ville.
  const geste = useRef<{ x: number; y: number; bouge: boolean } | null>(null);
  const position = (e: React.PointerEvent) => {
    const b = e.currentTarget.getBoundingClientRect();
    return [e.clientX - b.left, e.clientY - b.top] as const;
  };

  const reste = survol ? resteParVille.get(survol.m.id) : null;

  return (
    <motion.section
      aria-label="Choix du métier et de la ville"
      className="group/scene relative isolate min-h-dvh overflow-hidden bg-fond text-encre dark:bg-[#15181e]"
      exit={{ opacity: 0, transition: { duration: 0.35 } }}
    >
      <canvas
        ref={canvas} aria-hidden
        className={`absolute inset-0 size-full touch-pan-y font-sans ${survol ? "cursor-pointer" : phase === "monde" ? "cursor-grab active:cursor-grabbing" : ""}`}
        onPointerDown={(e) => {
          const [x, y] = position(e);
          geste.current = { x, y, bouge: false };
          if (phase === "monde") { globe.current!.rotation = false; e.currentTarget.setPointerCapture(e.pointerId); }
        }}
        onPointerMove={(e) => {
          const g = globe.current;
          if (!g || depart) return;
          const [x, y] = position(e);
          if (geste.current) {
            const dx = x - geste.current.x, dy = y - geste.current.y;
            if (Math.hypot(dx, dy) > 6 || geste.current.bouge) {
              if (phase === "monde" && !g.enVol) g.tourner(dx, dy);
              geste.current = { x, y, bouge: true };
            }
          }
          if (phase !== "france" || g.enVol) return;
          const m = g.trouver(x, y);
          g.survol = m?.id ?? null;
          const p = m && g.placerVilles().find((v) => v.m.id === m.id)?.p;
          setSurvol(m && p ? { m, x: p[0], y: p[1] } : null);
        }}
        onPointerUp={(e) => {
          const g = globe.current;
          const clic = geste.current && !geste.current.bouge;
          geste.current = null;
          if (!g) return;
          if (phase === "monde") { g.rotation = true; return; }
          const m = clic ? g.trouver(...position(e), e.pointerType === "touch" ? 34 : 26) : null;
          const v = m && villeParInsee(m.id);
          if (v) choisirVille(v);
        }}
        onPointerCancel={() => { geste.current = null; }}
        onPointerLeave={() => { if (globe.current) globe.current.survol = null; setSurvol(null); }}
      />

      {survol && reste !== null && reste !== undefined && (
        <div
          className="pointer-events-none absolute z-20 hidden w-max -translate-x-1/2 isolate rounded-2xl px-3.5 py-2 sm:block"
          style={survol.y < 170
            ? { left: `clamp(9.5rem, ${survol.x}px, 100% - 9.5rem)`, top: survol.y + survol.m.rayon + 12 }
            : { left: `clamp(9.5rem, ${survol.x}px, 100% - 9.5rem)`, top: survol.y - survol.m.rayon - 12, translate: "-50% -100%" }}
        >
          <Verre classe="verre-dense" />
          <span className="chiffres block text-lg leading-tight font-semibold">{euros(reste)}</span>
          <span className="block text-[0.8125rem] text-encre-3">de reste à vivre à {survol.m.nom}, en studio</span>
        </div>
      )}

      <div className="pointer-events-none relative z-10 mx-auto flex min-h-dvh max-w-[1360px] flex-col px-5 pt-20 pb-[max(1.5rem,env(safe-area-inset-bottom))] sm:px-8 lg:justify-center lg:pt-20">
        <motion.div className={`couche-etroit ${metier ? "couche-compact" : ""} pointer-events-auto w-full max-w-[31rem] relative isolate rounded-[2rem] transition-[padding] duration-500 ease-vif ${metier ? "p-5 sm:p-7" : ""}`} animate={{ opacity: depart ? 0 : 1 }} transition={pose}>
          {metier && <motion.div className="absolute inset-0 -z-10 rounded-[inherit]" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.5 }}><Verre force={46} bord={30} flou={20} /></motion.div>}
          <motion.h1 {...entree(0)} className={metier ? "text-[clamp(1.6rem,1rem+2.4vw,3.4rem)]" : "text-[clamp(2.4rem,1.5rem+3.6vw,4.4rem)]"}>
            Vos études valent&#8209;elles leur prix&nbsp;?
          </motion.h1>
          <motion.p {...entree(1)} className={`mt-3 max-w-[26rem] text-encre-2 sm:mt-4 sm:text-[1.0625rem] ${metier ? "max-sm:sr-only" : ""}`}>
            {metier
              ? "Choisissez une ville sur la carte. Plus un point est foncé, plus il vous reste d'argent en fin de mois."
              : "Choisissez un métier. On calcule ce que rapporte chaque parcours, à partir des salaires officiels des diplômés."}
          </motion.p>
          <motion.div {...entree(2)} className="relative z-30 mt-5 sm:mt-7">
            <SelecteurMetier metier={metier} onChoix={(m) => agir({ type: "metier", metier: m })} />
          </motion.div>
          <AnimatePresence initial={false}>
            {metier && (
              <motion.div
                key="ville" className="relative z-20 mt-4"
                initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={pose}
              >
                <SelecteurVille ville={ville} onChoix={choisirVille} />
              </motion.div>
            )}
          </AnimatePresence>
          {(!metier || ville) && (<motion.div {...entree(3)} className="relative z-10 mt-5 flex flex-wrap items-center gap-3">
            {metier && ville ? (
              <button className="bouton bouton-plein" onClick={() => choisirVille(ville)}>
                Continuer à {ville.nom} <ArrowRight size={18} aria-hidden />
              </button>
            ) : (
              <button className="bouton bouton-eclat" onClick={onDemo}>
                <Play size={16} aria-hidden /> Voir un exemple guidé
              </button>
            )}
          </motion.div>)}
        </motion.div>
      </div>

      <AnimatePresence>
        {metier && !depart && (
          <motion.div
            className="pointer-events-none absolute left-5 bottom-[max(1rem,env(safe-area-inset-bottom))] isolate z-10 rounded-3xl px-4 py-3 group-has-[[role=listbox]]/scene:invisible sm:left-[max(2rem,calc(50vw-40.5rem))] short:hidden"
            initial={{ opacity: 0 }} animate={{ opacity: 1, transition: { delay: 1.6 } }} exit={{ opacity: 0 }}
          >
            <Verre />
            <p className="text-[0.8125rem] text-encre-2">Reste à vivre estimé, en studio</p>
            <div className="mt-1.5 flex items-center gap-2 text-[0.8125rem] font-medium">
              <span className="chiffres">{euros(min)}</span>
              <span className="h-3 w-24 rounded-full sm:w-32" style={{ background: `linear-gradient(to right, ${teinte(0)}, ${teinte(1)})` }} />
              <span className="chiffres">{euros(max)}</span>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.section>
  );
}
