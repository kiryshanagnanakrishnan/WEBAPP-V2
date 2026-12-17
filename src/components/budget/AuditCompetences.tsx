"use client";

import { Check } from "lucide-react";
import { motion } from "motion/react";
import { useApp } from "@/components/app/etat";
import { pose, ressort, vibrer } from "@/components/ui/mouvement";
import { Nombre } from "@/components/ui/Nombre";
import { pourcent } from "@/lib/format";
import type { Metier } from "@/types";

const CONSEILS = ["Tout reste à apprendre : c'est le bon moment pour choisir la formation.", "Un premier socle est là. Visez une formation avec beaucoup de pratique.", "Vous avez des bases. Une alternance les consoliderait vite.", "À mi-chemin. Un projet concret comblerait l'écart.", "Presque prêt. Ciblez la compétence qui manque.", "Vous avez les compétences clés. Candidatez dès maintenant."];

export function AuditCompetences({ metier }: { metier: Metier }) {
  const { etat, agir } = useApp();
  const n = etat.competences.length;
  const score = n * 20;
  const R = 52;
  return (
    <section className="mt-16" aria-labelledby="titre-audit">
      <h2 id="titre-audit" className="text-3xl">Êtes-vous prêt ?</h2>
      <p className="mt-2 text-encre-2">Cochez ce que vous savez déjà faire.</p>
      <div className="mt-6 grid items-center gap-8 md:grid-cols-[1fr_16rem]">
        <ul className="space-y-2">
          {metier.competences_cles.map((c, i) => {
            const ok = etat.competences.includes(i);
            return (
              <li key={c}>
                <label className={`relative flex min-h-14 cursor-pointer items-center gap-3.5 rounded-2xl px-4 transition-[background-color,border-color,transform] duration-200 ease-vif active:scale-[0.99] has-focus-visible:outline-2 has-focus-visible:outline-a ${ok ? "bg-a-doux" : "bg-carte hover:bg-creux"}`}>
                  <input type="checkbox" className="sr-only" checked={ok} onChange={() => { vibrer(); agir({ type: "competence", index: i }); }} />
                  <span className={`grid size-6 shrink-0 place-items-center rounded-full border-[1.5px] transition-colors duration-200 ${ok ? "border-action bg-action text-white" : "border-encre-3"}`}>
                    {ok && <motion.span initial={{ scale: 0.5 }} animate={{ scale: 1 }} transition={ressort}><Check size={15} strokeWidth={3.5} aria-hidden /></motion.span>}
                  </span>
                  <span className="font-medium">{c}</span>
                </label>
              </li>
            );
          })}
        </ul>
        <div className="flex items-center gap-5 md:flex-col md:text-center">
          <div className="relative size-32 shrink-0">
            <svg viewBox="0 0 120 120" className="-rotate-90" aria-hidden>
              <circle cx="60" cy="60" r={R} fill="none" stroke="var(--creux)" strokeWidth="11" />
              <motion.circle cx="60" cy="60" r={R} fill="none" stroke="var(--a)" strokeWidth="11" strokeLinecap="round" initial={false} animate={{ pathLength: score / 100, opacity: score ? 1 : 0 }} transition={pose} />
            </svg>
            <span className="absolute inset-0 grid place-items-center font-titre text-3xl font-semibold"><Nombre valeur={score} format={pourcent} /></span>
          </div>
          <p className="max-w-[26ch] text-[0.9375rem] text-encre-2" aria-live="polite">{CONSEILS[n]}</p>
        </div>
      </div>
    </section>
  );
}
