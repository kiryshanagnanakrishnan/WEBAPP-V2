"use client";

import { CircleAlert, CircleCheck, TriangleAlert } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import dynamic from "next/dynamic";
import { useMemo, useState } from "react";
import { useApp } from "@/components/app/etat";
import { useAvis } from "@/components/app/Avis";
import { useSynthese } from "@/components/app/useSynthese";
import { BadgeSource } from "@/components/ui/BadgeSource";
import { Curseur } from "@/components/ui/Curseur";
import { entree, pose, ressort } from "@/components/ui/mouvement";
import { Nombre } from "@/components/ui/Nombre";
import { Segments } from "@/components/ui/Segments";
import { SURFACES } from "@/lib/budget";
import { deVille, euros, eurosSignes } from "@/lib/format";
import type { TailleLogement, Ville } from "@/types";
import { AuditCompetences } from "./AuditCompetences";
import { MoisEnJours } from "./MoisEnJours";
import { PassageAction } from "./PassageAction";

const CarteAlternatives = dynamic(() => import("./CarteAlternatives"), { ssr: false, loading: () => <div className="size-full rounded-[1.1rem] bg-a" /> });

const VIABILITE = {
  confortable: { Icone: CircleCheck, label: "Confortable", classe: "text-ok" },
  tendu: { Icone: TriangleAlert, label: "Tendu", classe: "text-alerte" },
  critique: { Icone: CircleAlert, label: "Critique", classe: "text-critique" },
} as const;

export function EcranBudget() {
  const { etat, agir } = useApp();
  const annoncer = useAvis();
  const s = useSynthese();
  const [visee, setVisee] = useState<Ville | null>(null);
  const villes = useMemo(() => s?.alternatives.map((x) => x.ville) ?? [], [s]);
  if (!s) return null;
  const { metier, ville, a, b, budget, reste: r, alternatives } = s;
  const v = r && VIABILITE[r.viabilite];

  const demenager = (nouvelle: Ville) => {
    const ancienne = ville;
    agir({ type: "ville", ville: nouvelle, garderVue: true });
    setVisee(null);
    annoncer(`Simulation déplacée ${deVille(nouvelle.nom)}.`, { label: "Annuler", faire: () => agir({ type: "ville", ville: ancienne, garderVue: true }) });
  };

  return (
    <>
      <motion.h1 {...entree(0)} className="text-[clamp(2rem,1.2rem+3vw,3.6rem)]">
        {r ? <>Il vous reste <Nombre valeur={r.reste} /> par mois {deVille(ville.nom)}</> : `Pas de loyer publié ${deVille(ville.nom)}`}
      </motion.h1>
      {r && v && (
        <motion.p {...entree(1)} className="mt-4 flex flex-wrap items-center gap-x-3 gap-y-1 text-[1.0625rem]" aria-live="polite">
          <AnimatePresence mode="popLayout" initial={false}>
            <motion.span key={r.viabilite} initial={{ opacity: 0, scale: 0.92 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0 }} transition={ressort} className={`inline-flex items-center gap-1.5 font-semibold ${v.classe}`}>
              <v.Icone size={20} aria-hidden /> {v.label}
            </motion.span>
          </AnimatePresence>
          <span className="chiffres text-encre-2">Le loyer prend {Math.round(r.effort * 100)} % du salaire, le repère des bailleurs est de 33 %.</span>
        </motion.p>
      )}

      <motion.div {...entree(2)} className="mt-10 grid items-start gap-10 lg:grid-cols-[minmax(0,1fr)_23rem]">
        {r ? <MoisEnJours r={r} /> : <p className="max-w-[50ch] text-encre-2">La carte des loyers ne couvre pas Mayotte. Choisissez une autre commune pour tester un budget.</p>}
        <div className="reglages space-y-6 p-5 sm:p-6">
          <div>
            <p className="mb-2 text-[0.9375rem] text-encre-2">Avec le salaire du parcours</p>
            <Segments
              plein label="Parcours retenu" valeur={etat.retenu} onChange={(cote) => agir({ type: "retenu", cote })}
              options={(["a", "b"] as const).map((c) => ({ valeur: c, contenu: <><span className="size-2.5 rounded-full" style={{ background: `var(--${c})` }} /><span className="chiffres">{c.toUpperCase()} · {euros((c === "a" ? a : b).salaireSortie)}</span></> }))}
            />
          </div>
          <div>
            <p className="mb-2 text-[0.9375rem] text-encre-2">Logement</p>
            <Segments<TailleLogement>
              plein label="Taille du logement" valeur={budget.logement} onChange={(logement) => agir({ type: "budget", budget: { logement } })}
              options={(Object.keys(SURFACES) as TailleLogement[]).map((t) => ({ valeur: t, contenu: SURFACES[t].label }))}
            />
            <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
              <span className="text-[0.8125rem] text-encre-3">{SURFACES[budget.logement].m2} m², charges comprises</span>
              <BadgeSource cote="droite" court source="officiel" detail="Carte des loyers 2025, loyers d'annonce. En studio, le prix au m² est souvent un peu plus élevé que cet indicateur, calculé pour un 37 m²." />
            </div>
          </div>
          <Curseur label="Énergie et internet" valeur={budget.energie} min={0} max={250} pas={5} format={euros} onChange={(x) => agir({ type: "budget", budget: { energie: x } })} />
          <Curseur label="Transport" valeur={budget.transport} min={0} max={400} pas={5} format={euros} onChange={(x) => agir({ type: "budget", budget: { transport: x } })} />
          <Curseur label="Assurances, mutuelle, téléphone" valeur={budget.assurances} min={0} max={250} pas={5} format={euros} onChange={(x) => agir({ type: "budget", budget: { assurances: x } })} aide={<BadgeSource source="estimation" detail="Les charges de départ sont des ordres de grandeur pour une personne seule. Ajustez-les à votre situation." />} />
        </div>
      </motion.div>

      {r && (
        <section className="mt-16" aria-labelledby="titre-villes">
          <h2 id="titre-villes" className="text-3xl">{alternatives.length ? "Où ce métier vous offre un meilleur reste à vivre ?" : "Vous êtes déjà au mieux"}</h2>
          <p className="mt-2 max-w-[62ch] text-encre-2">
            {alternatives.length ? "Même métier, même logement. Le salaire suit le niveau de chaque département, le loyer celui de la commune." : "Aucune des 40 plus grandes villes ne laisse davantage avec ces réglages."}
          </p>
          {alternatives.length > 0 && (
            <div className="mt-6 grid gap-6 lg:grid-cols-2">
              <ul onPointerLeave={() => setVisee(null)}>
                {alternatives.map((x, i) => (
                  <motion.li key={x.ville.insee} layout="position" initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ ...pose, delay: i * 0.07 }} className="border-b border-ligne">
                    <button
                      onClick={() => demenager(x.ville)} onPointerEnter={() => setVisee(x.ville)} onFocus={() => setVisee(x.ville)}
                      className="group flex w-full items-center gap-4 py-4 text-left transition-[padding] duration-200"
                    >
                      <span className="min-w-0 flex-1">
                        <span className="block font-titre text-xl font-semibold tracking-tight underline-offset-4 group-hover:underline">{x.ville.nom}</span>
                        <span className="chiffres block text-[0.875rem] text-encre-3">Salaire {euros(x.salaire)}, loyer {euros(x.loyer)}</span>
                      </span>
                      <span className="chiffres text-right"><span className="block text-xl font-semibold">{euros(x.reste)}</span><span className="block text-[0.875rem] font-medium text-ok">{eurosSignes(x.gain)} par mois</span></span>
                    </button>
                  </motion.li>
                ))}
              </ul>
              <div className="carte h-72 overflow-hidden lg:h-auto lg:min-h-80"><CarteAlternatives depart={ville} villes={villes} visee={visee} /></div>
            </div>
          )}
        </section>
      )}

      <AuditCompetences metier={metier} />
      <PassageAction etapes={s.etapes} />
    </>
  );
}
