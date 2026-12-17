"use client";

import { motion } from "motion/react";
import { useMemo, useRef, useState } from "react";
import { useApp, type Cote } from "@/components/app/etat";
import { ressort, vibrer } from "@/components/ui/mouvement";
import { Segments } from "@/components/ui/Segments";
import { avecFrais, horizonMois, rentabiliteFace, seuils } from "@/lib/finance";
import { duree, euros } from "@/lib/format";
import type { Parcours } from "@/types";

/**
 * Carte de décision : chaque case est un duel complet, recalculé pour un couple (frais, salaire).
 * Le point est le parcours réglé. On le déplace pour chercher la frontière entre « rentable » et « pas en 10 ans ».
 */

const COLONNES = 26;
const LIGNES = 15;
const PAS_FRAIS = 1000;

const CLASSES = [
  { max: 36, label: "Moins de 3 ans", part: 100 },
  { max: 60, label: "3 à 5 ans", part: 72 },
  { max: 84, label: "5 à 7 ans", part: 46 },
  { max: Infinity, label: "7 à 10 ans", part: 24 },
] as const;

const fond = (mois: number | null, cote: Cote) =>
  mois === null ? "var(--creux)" : `color-mix(in oklab, var(--${cote}) ${CLASSES.find((c) => mois <= c.max)!.part}%, var(--fond))`;

type Delai = "3" | "5" | "10";

export function ZoneRentable({ cote, p, rival, milieu }: { cote: Cote; p: Parcours; rival: Parcours; milieu: boolean }) {
  const { agir } = useApp();
  const [delai, setDelai] = useState<Delai>("5");
  const grille = useRef<HTMLDivElement>(null);
  const saisi = useRef(false);
  const autre = cote === "a" ? "B" : "A";

  // L'échelle des salaires suit le rival : elle ne bouge donc pas quand on déplace le point.
  const bas = Math.round((rival.salaireSortie * 0.8) / 100) * 100;
  const pas = Math.max(50, Math.round((rival.salaireSortie * 0.9) / (LIGNES - 1) / 10) * 10);
  const haut = bas + pas * (LIGNES - 1);

  const { pret, duree: annees, remuneration, fraisAnnuels, salaireSortie } = p;
  const evaluer = useMemo(() => rentabiliteFace(rival, horizonMois(p, rival)), [rival, p]);
  const cases = useMemo(() => Array.from({ length: LIGNES * COLONNES }, (_, i) => {
    const frais = (i % COLONNES) * PAS_FRAIS;
    const salaire = haut - Math.floor(i / COLONNES) * pas;
    return evaluer({ ...avecFrais(p, frais), salaireSortie: salaire });
    // Seuls ces champs changent la grille : déplacer le point ne recalcule que sa part d'emprunt.
  }), [evaluer, p, haut, pas]);

  const ici = evaluer(p);
  const s = useMemo(() => seuils(p, rival, Number(delai) * 12), [p, rival, delai]);
  const dejaBon = ici !== null && ici <= Number(delai) * 12;

  const viser = (e: React.PointerEvent) => {
    const r = grille.current!.getBoundingClientRect();
    const fx = Math.max(0, Math.min(1, (e.clientX - r.left) / r.width)), fy = Math.max(0, Math.min(1, (e.clientY - r.top) / r.height));
    const frais = Math.round(Math.max(0, Math.min(COLONNES - 1, fx * COLONNES - 0.5)) * PAS_FRAIS / 250) * 250;
    const salaire = Math.round((haut - Math.max(0, Math.min(LIGNES - 1, fy * LIGNES - 0.5)) * pas) / 10) * 10;
    const neuf = avecFrais(p, frais);
    agir({ type: "parcours", cote, parcours: { fraisAnnuels: frais, salaireSortie: salaire, sourceSalaire: "manuel", pret: { ...pret, montant: Math.round(neuf.pret.montant / 500) * 500 } } });
  };

  const gauche = ((Math.min(COLONNES - 1, fraisAnnuels / PAS_FRAIS) + 0.5) / COLONNES) * 100;
  const hautPoint = ((Math.max(0, Math.min(LIGNES - 1, (haut - salaireSortie) / pas)) + 0.5) / LIGNES) * 100;
  const situation = ici === null
    ? `À ${euros(fraisAnnuels)} par an et ${euros(salaireSortie)} de salaire, il ne rattrape pas le parcours ${autre} en ${duree(horizonMois(p, rival) - annees * 12)}.`
    : ici === 0
      ? `À ${euros(fraisAnnuels)} par an et ${euros(salaireSortie)} de salaire, il est devant dès le diplôme.`
      : `À ${euros(fraisAnnuels)} par an et ${euros(salaireSortie)} de salaire, il passe devant en ${duree(ici)}.`;

  return (
    <section className="mt-16" aria-labelledby="titre-zone">
      <h2 id="titre-zone" className="text-3xl">À quel prix le parcours {cote.toUpperCase()} vaut le coup</h2>
      <p className="mt-2 max-w-[62ch] text-encre-2">Chaque case est un duel recalculé contre le parcours {autre}. Déplacez le point pour chercher la limite.{!milieu && " Elle part toujours du salaire du milieu."}</p>

      <div className="mt-6 grid gap-x-12 gap-y-8 lg:grid-cols-[minmax(0,1fr)_23rem]">
        <div>
          <div className="flex gap-3">
            <div className="chiffres flex w-14 shrink-0 flex-col justify-between text-right text-[0.8125rem] text-encre-3" aria-hidden>
              <span>{euros(haut)}</span><span>{euros(Math.round((haut + bas) / 20) * 10)}</span><span>{euros(bas)}</span>
            </div>
            <div
              ref={grille} role="img" aria-label={`Carte de rentabilité selon les frais et le salaire de sortie. ${situation}`}
              className="relative grid aspect-[4/3] flex-1 cursor-crosshair touch-pan-y gap-px select-none sm:aspect-[16/9] sm:gap-0.5"
              style={{ gridTemplateColumns: `repeat(${COLONNES}, 1fr)`, gridTemplateRows: `repeat(${LIGNES}, 1fr)` }}
              onPointerDown={(e) => { saisi.current = true; e.currentTarget.setPointerCapture(e.pointerId); vibrer(); viser(e); }}
              onPointerMove={(e) => { if (saisi.current) viser(e); }}
              onPointerUp={() => { saisi.current = false; }} onPointerCancel={() => { saisi.current = false; }}
            >
              {cases.map((m, i) => <span key={i} className="rounded-[2px] transition-[background-color] duration-300 sm:rounded-[3px]" style={{ background: fond(m, cote), transitionDelay: `${((i % COLONNES) + Math.floor(i / COLONNES)) * 4}ms` }} />)}
              <motion.span
                aria-hidden className="pointer-events-none absolute size-6 -translate-x-1/2 -translate-y-1/2 rounded-full bg-white shadow-[0_0_0_0.5px_rgb(0_0_0/0.2),0_3px_12px_rgb(0_0_0/0.4)]"
                initial={false} animate={{ left: `${gauche}%`, top: `${hautPoint}%` }} transition={ressort}
              />
            </div>
          </div>
          <div className="chiffres mt-2 flex justify-between pl-[4.25rem] text-[0.8125rem] text-encre-3" aria-hidden>
            <span>Gratuit</span><span>Frais par an</span><span>{euros((COLONNES - 1) * PAS_FRAIS)}</span>
          </div>
          <ul className="mt-4 flex flex-wrap gap-x-5 gap-y-1.5 pl-[4.25rem] text-[0.875rem] text-encre-2">
            {CLASSES.map((c) => <li key={c.label} className="flex items-center gap-2"><span className="size-3.5 rounded-[4px]" style={{ background: fond(Math.min(c.max, 200), cote) }} />{c.label}</li>)}
            <li className="flex items-center gap-2"><span className="size-3.5 rounded-[4px] bg-creux ring-1 ring-ligne" />Plus de 10 ans</li>
          </ul>
        </div>

        <div>
          <p className="chiffres min-h-[4.5rem] font-medium">{situation}</p>
          <p className="mt-5 mb-2 text-[0.9375rem] text-encre-2">Pour être rentable en</p>
          <Segments<Delai> plein label="Délai de rentabilité" valeur={delai} onChange={setDelai} options={[{ valeur: "3", contenu: "3 ans" }, { valeur: "5", contenu: "5 ans" }, { valeur: "10", contenu: "10 ans" }]} />
          <div className="mt-5">
            <Seuil
              titre="Payer au plus" valeur={s.fraisMax === null ? "Même gratuit, ça ne suffit pas" : s.fraisMax >= 40000 ? "Plus de 40 000 € par an" : `${euros(s.fraisMax)} par an`}
              onAppliquer={s.fraisMax === null || dejaBon || s.fraisMax > 25000 ? undefined : () => agir({ type: "parcours", cote, parcours: { fraisAnnuels: s.fraisMax!, pret: avecFrais(p, s.fraisMax!).pret } })}
            />
            <Seuil
              titre="Ou débuter au moins à" valeur={s.salaireMin === null ? "Plus de 6 000 € net par mois" : `${euros(s.salaireMin)} net par mois`}
              onAppliquer={s.salaireMin === null || dejaBon || s.salaireMin > 5000 ? undefined : () => agir({ type: "parcours", cote, parcours: { salaireSortie: s.salaireMin!, sourceSalaire: "manuel" } })}
            />
          </div>
          {dejaBon && <p className="mt-4 font-semibold text-ok">Objectif déjà atteint avec vos réglages.</p>}
          <p className="mt-4 text-[0.875rem] text-encre-3">Études de {duree(annees * 12)}{remuneration > 0 ? `, payées ${euros(remuneration)} par mois` : ""}. Les autres réglages ne bougent pas.</p>
        </div>
      </div>
    </section>
  );
}

function Seuil({ titre, valeur, onAppliquer }: { titre: string; valeur: string; onAppliquer?: () => void }) {
  return (
    <div className="flex items-center justify-between gap-3 border-b border-ligne py-3.5">
      <p><span className="block text-[0.875rem] text-encre-3">{titre}</span><span className="chiffres block text-lg font-semibold">{valeur}</span></p>
      {onAppliquer && <button className="bouton min-h-11 px-4 text-[0.9375rem]" onClick={onAppliquer}>Essayer</button>}
    </div>
  );
}
