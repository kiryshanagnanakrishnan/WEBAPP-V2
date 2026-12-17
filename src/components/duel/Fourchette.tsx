"use client";

import { motion } from "motion/react";
import type { Cote } from "@/components/app/etat";
import { pose, vibrer } from "@/components/ui/mouvement";
import { ANNEES_MAX, type Niveau, type Place } from "@/lib/finance";
import { duree, euros } from "@/lib/format";
import type { Parcours } from "@/types";

const TITRES = { bas: "Salaire bas", milieu: "Salaire du milieu", haut: "Salaire haut" } as const;

const FONDS = { a: "linear-gradient(90deg, #0a6fe0, #0054bd)", b: "linear-gradient(90deg, #f56300, #ea5a00)" } as const;
const arrondi = (v: number) => euros(Math.round(v / 10) * 10);

/**
 * Une ligne par niveau de salaire, du diplôme à la fin de l'échelle : la couleur dit qui est devant.
 * Les trois changements de couleur dessinent la fourchette, sans rien avoir à lire.
 * Les lignes servent aussi de choix : la plus grande est celle que montre tout l'écran.
 */
export function Fourchette({ places, propres, cher, a, b, niveau, onNiveau }: { places: Place[]; propres: boolean; cher: Cote; a: Parcours; b: Parcours; niveau: Niveau; onNiveau: (n: Niveau) => void }) {
  const rival: Cote = cher === "a" ? "b" : "a";
  const noms = { a: a.intitule, b: b.intitule };
  const connus = places.flatMap((p) => (p.mois === null ? [] : [p.mois]));
  // Un peu d'air après la dernière bascule, pour que la couleur du gagnant se voie toujours.
  const annees = connus.length < places.length ? ANNEES_MAX : Math.max(12, Math.ceil((Math.max(...connus) / 12 + 2) / 4) * 4);
  const pas = annees > 16 ? 5 : annees > 12 ? 4 : 2;
  const pos = (mois: number) => Math.min(100, (mois / (annees * 12)) * 100);
  const regle = a.sourceSalaire === "manuel" || b.sourceSalaire === "manuel";
  const ajuste = a.sourceSalaire === "ajuste" || b.sourceSalaire === "ajuste";

  return (
    <section className="mt-16" aria-labelledby="titre-fourchette">
      <h2 id="titre-fourchette" className="text-3xl">Tout dépend de votre salaire</h2>
      <p className="mt-2 max-w-[62ch] text-encre-2">La couleur montre qui est devant. Plus elle change tôt, plus vite le parcours {cher.toUpperCase()} est rentable. Touchez une ligne pour voir tout le duel avec ce salaire.</p>

      <ul className="mt-5 flex flex-wrap gap-x-6 gap-y-1.5 text-[0.9375rem]">
        {([rival, cher] as const).map((c) => (
          <li key={c} className="flex min-w-0 items-center gap-2"><span aria-hidden className="size-3.5 shrink-0 rounded-full" style={{ background: FONDS[c] }} /><span className="truncate"><b className="font-semibold">{c.toUpperCase()} devant</b> · {noms[c]}</span></li>
        ))}
      </ul>

      <ol className="mt-6 space-y-5 sm:space-y-3">
        {places.map((p, rang) => {
          const part = p.mois === null ? 100 : pos(p.mois);
          const texte = p.mois === null ? `Pas en ${ANNEES_MAX} ans` : p.mois === 0 ? "Dès le diplôme" : duree(p.mois);
          const choisi = p.id === niveau;
          return (
            <li key={p.id}>
              <button aria-pressed={choisi} onClick={() => { vibrer(); onNiveau(p.id); }} className="group grid w-full items-center gap-x-6 gap-y-2 rounded-3xl text-left sm:grid-cols-[13rem_minmax(0,1fr)]">
              <span className="flex items-baseline justify-between gap-3 sm:block">
                <span className={`block origin-left transition-[font-size] duration-300 ease-vif ${choisi ? "text-lg font-bold" : "font-semibold"}`}>{TITRES[p.id]}</span>
                <span className="chiffres block text-[0.875rem] text-encre-3">A {arrondi(p.a)} · B {arrondi(p.b)}</span>
              </span>
              <span className={`relative block overflow-hidden rounded-full transition-[height] duration-300 ease-vif ${choisi ? "h-16" : "h-11"}`}>
                <span className={`absolute inset-0 overflow-hidden rounded-full transition-opacity duration-300 ${choisi ? "" : "opacity-60 group-hover:opacity-100"}`} style={{ background: FONDS[cher] }}>
                <motion.span
                  className="absolute inset-y-0 left-0" style={{ background: FONDS[rival] }}
                  initial={{ width: "100%" }} whileInView={{ width: `${part}%` }} viewport={{ once: true, amount: 0.6 }} transition={{ ...pose, delay: 0.1 + rang * 0.12 }}
                />
                </span>
                <motion.span
                  className={`chiffres absolute top-1/2 rounded-full bg-white font-bold whitespace-nowrap text-[#1d1d1f] shadow-[0_2px_10px_rgb(0_0_0/0.22)] ${choisi ? "px-5 py-2 text-lg" : "px-4 py-1.5 text-[0.9375rem]"}`}
                  style={{ y: "-50%", x: `${-Math.max(4, Math.min(96, part))}%` }}
                  initial={{ left: "100%", opacity: 0 }} whileInView={{ left: `${Math.max(1.5, Math.min(98.5, part))}%`, opacity: 1 }} viewport={{ once: true }} transition={{ ...pose, delay: 0.1 + rang * 0.12 }}
                >
                  {texte}
                </motion.span>
              </span>
              </button>
            </li>
          );
        })}
      </ol>

      <div className="mt-2 sm:ml-[14.5rem]" aria-hidden>
        <div className="chiffres relative h-5 text-[0.8125rem] text-encre-3">
          {Array.from({ length: annees / pas + 1 }, (_, i) => i * pas).map((n) => (
            <span key={n} className={`absolute whitespace-nowrap ${pas === 2 && n % 4 ? "max-sm:hidden" : ""}`} style={{ left: `${(n / annees) * 100}%`, transform: `translateX(${-(n / annees) * 100}%)` }}>{n === 0 ? "Diplôme" : `${n} ans`}</span>
          ))}
        </div>
      </div>

      <p className="mt-4 max-w-[75ch] text-[0.875rem] text-encre-3">
        Salaires nets par mois à la sortie. Salaire bas : un diplômé sur quatre gagne moins. Salaire haut : un sur quatre gagne plus. Chaque ligne compare deux diplômés à la même place dans leur promotion. {propres ? "Les écarts sont ceux publiés par InserSup pour chaque formation." : "Un parcours type n'a pas d'écart publié : il prend celui du diplôme le plus courant pour ce métier."}
        {ajuste && " Un salaire ajusté reste une estimation."}
        {regle && " Le milieu suit le salaire que vous avez entré."}
      </p>
    </section>
  );
}
