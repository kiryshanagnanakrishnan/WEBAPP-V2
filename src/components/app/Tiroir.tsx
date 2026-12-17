"use client";

import { Trash2, X } from "lucide-react";
import { AnimatePresence, motion, useDragControls } from "motion/react";
import { useMemo, useState, useSyncExternalStore } from "react";
import { verdictComplet } from "@/components/duel/verdict";
import { pose } from "@/components/ui/mouvement";
import { Segments } from "@/components/ui/Segments";
import { Verre } from "@/components/ui/Verre";
import { resteAVivre } from "@/lib/budget";
import { metierParId } from "@/lib/donnees";
import { duel } from "@/lib/finance";
import { euros } from "@/lib/format";
import { simulations } from "@/lib/stockage";
import type { Simulation } from "@/types";
import { useAvis } from "./Avis";
import { Dialogue } from "./Dialogue";
import { useApp } from "./etat";

/** Reste à vivre de chaque parcours, prêt déduit. Null à Mayotte, sans loyer publié. */
function restes(s: Simulation) {
  const metier = metierParId(s.metierId);
  if (!metier) return null;
  const r = duel(s.a, s.b);
  const [a, b] = (["a", "b"] as const).map((c) => resteAVivre(s[c].salaireSortie, s.ville, s.budget, r[c].mensualite)?.reste ?? null);
  return a === null || b === null ? null : { a, b, meilleur: Math.max(a, b) };
}

export function Tiroir({ ouvert, onFermer }: { ouvert: boolean; onFermer: () => void }) {
  const liste = useSyncExternalStore(simulations.sabonner, simulations.instantane, simulations.instantaneServeur);
  const [tri, setTri] = useState<"date" | "reste">("date");
  const triee = useMemo(
    () => (tri === "date" ? liste : liste.map((s) => ({ s, m: restes(s)?.meilleur ?? -Infinity })).sort((x, y) => y.m - x.m).map((x) => x.s)),
    [liste, tri],
  );
  const { ouvrir } = useApp();
  const annoncer = useAvis();
  const glisse = useDragControls();
  return (
    <Dialogue ouvert={ouvert} onFermer={onFermer} label="Mes simulations sauvegardées" className="m-0 ml-auto h-dvh max-h-none w-full max-w-md bg-transparent p-2.5">
      <motion.div
        initial={{ x: "100%" }} animate={{ x: 0 }} transition={pose}
        drag="x" dragListener={false} dragControls={glisse} dragConstraints={{ left: 0, right: 0 }} dragElastic={{ left: 0, right: 0.8 }}
        onDragEnd={(_, i) => { if (i.offset.x > 110 || i.velocity.x > 500) onFermer(); }}
        className="relative isolate flex h-full flex-col rounded-[2rem]"
      >
        <Verre classe="verre-dense" flou={26} />
        <div className="flex touch-pan-y items-center justify-between px-5 pt-[max(1.1rem,env(safe-area-inset-top))] pb-3" onPointerDown={(e) => glisse.start(e)}>
          <h2 className="text-2xl">Mes simulations</h2>
          <button onClick={onFermer} aria-label="Fermer" className="grid size-11 place-items-center rounded-full bg-voile hover:bg-voile-fort"><X size={20} aria-hidden /></button>
        </div>
        <div className="flex-1 overflow-y-auto overscroll-contain px-5 pb-8">
          {!liste.length && (
            <div className="mt-10 max-w-[30ch]">
              <p className="text-lg font-semibold">Rien d&apos;enregistré pour l&apos;instant.</p>
              <p className="mt-1 text-encre-2">Dans l&apos;écran Budget, touchez « Sauvegarder ce scénario » pour le retrouver ici, sur cet appareil.</p>
            </div>
          )}
          {liste.length > 1 && (
            <div className="pb-2">
              <Segments plein label="Classer mes simulations" valeur={tri} onChange={setTri} options={[{ valeur: "date", contenu: "Les plus récentes" }, { valeur: "reste", contenu: "Le plus à vivre" }]} />
            </div>
          )}
          <ul>
            <AnimatePresence initial={false}>
              {triee.map((s) => (
                <motion.li key={s.id} layout exit={{ opacity: 0, x: 60 }} transition={pose} className="border-b border-ligne">
                  <Carte
                    s={s} onOuvrir={() => { ouvrir(s); onFermer(); }}
                    onSupprimer={() => { simulations.supprimer(s.id); annoncer("Simulation supprimée.", { label: "Annuler", faire: () => simulations.restaurer(s) }); }}
                  />
                </motion.li>
              ))}
            </AnimatePresence>
          </ul>
        </div>
      </motion.div>
    </Dialogue>
  );
}

function Carte({ s, onOuvrir, onSupprimer }: { s: Simulation; onOuvrir: () => void; onSupprimer: () => void }) {
  const metier = metierParId(s.metierId);
  const r = useMemo(() => (metier ? duel(s.a, s.b) : null), [metier, s]);
  const reste = useMemo(() => restes(s), [s]);
  if (!metier || !r) return null;
  const tous = [...r.a.cumul, ...r.b.cumul];
  const [min, max] = [Math.min(...tous), Math.max(...tous)];
  const ligne = (c: number[]) => c.filter((_, i) => i % 6 === 0).map((v, i, t) => `${i ? "L" : "M"}${((i / (t.length - 1)) * 84 + 2).toFixed(1)},${(42 - ((v - min) / (max - min || 1)) * 38).toFixed(1)}`).join("");
  return (
    <div className="flex items-center gap-2 py-3">
      <button onClick={onOuvrir} className="flex min-w-0 flex-1 items-center gap-4 rounded-xl py-1 text-left">
        <svg width="88" height="46" viewBox="0 0 88 46" aria-hidden className="shrink-0">
          <motion.path d={ligne(r.a.cumul)} fill="none" stroke="var(--a)" strokeWidth="2" strokeLinecap="round" initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 0.7, delay: 0.15 }} />
          <motion.path d={ligne(r.b.cumul)} fill="none" stroke="var(--b)" strokeWidth="2" strokeLinecap="round" initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 0.7, delay: 0.25 }} />
        </svg>
        <span className="min-w-0">
          <span className="line-clamp-2 font-semibold">{metier.titre}, {s.ville.nom}</span>
          <span className="line-clamp-2 text-[0.875rem] leading-snug text-encre-3">{verdictComplet(metier, r, s.a, s.b).titre}</span>
          {reste && (
            <span className="chiffres mt-1.5 flex flex-wrap items-center gap-x-3 text-[0.875rem] font-medium">
              {(["a", "b"] as const).map((c) => (
                <span key={c} className="inline-flex items-center gap-1.5"><span aria-hidden className="size-2 rounded-full" style={{ background: `var(--${c})` }} />{c.toUpperCase()} : {euros(reste[c])}</span>
              ))}
              <span className="font-normal text-encre-3">à vivre par mois</span>
            </span>
          )}
        </span>
      </button>
      <button onClick={onSupprimer} aria-label={`Supprimer la simulation ${metier.titre}, ${s.ville.nom}`} className="grid size-11 shrink-0 place-items-center rounded-full text-encre-3 hover:bg-voile hover:text-critique"><Trash2 size={18} aria-hidden /></button>
    </div>
  );
}
