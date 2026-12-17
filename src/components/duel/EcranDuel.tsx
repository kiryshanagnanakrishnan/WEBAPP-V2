"use client";

import { ArrowRight, ChevronDown } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import dynamic from "next/dynamic";
import { memo, useCallback, useDeferredValue, useMemo, useState } from "react";
import { useApp, type Cote } from "@/components/app/etat";
import { entree, pose } from "@/components/ui/mouvement";
import { Nombre } from "@/components/ui/Nombre";
import { auNiveau, duel, type Niveau } from "@/lib/finance";
import { Fourchette } from "./Fourchette";
import { Imprevus } from "./Imprevus";
import { Reglages } from "./Reglages";
import { SceneDuel } from "./SceneDuel";
import { ZoneRentable } from "./ZoneRentable";
import { niveauxDuel, phraseFourchette, phraseVerdict } from "./verdict";

// Recharts pèse lourd et sert sous la ligne de flottaison : il se charge à part.
const GraphiqueRoi = dynamic(() => import("./GraphiqueRoi").then((m) => m.GraphiqueRoi), { ssr: false, loading: () => <div className="attente mt-16 h-[34rem] rounded-[1.25rem]" /> });
const Perspective = dynamic(() => import("./Perspective").then((m) => m.Perspective), { ssr: false, loading: () => <div className="attente mt-16 h-[30rem] rounded-[1.25rem]" /> });

// La lecture change le mois 60 fois par seconde : seule la scène suit chaque image, le reste attend un temps mort.
const Courbes = memo(GraphiqueRoi);
const Avenir = memo(Perspective);
const Zone = memo(ZoneRentable);
const Aleas = memo(Imprevus);
const Echelle = memo(Fourchette);
const Panneau = memo(Reglages);

export function EcranDuel() {
  const { etat, agir, resultat } = useApp();
  const { metier, a, b } = etat;
  const [moisChoisi, setMois] = useState(0);
  const [cote, setCote] = useState<Cote>("b");
  const [nomA, nomB] = [a?.intitule ?? "", b?.intitule ?? ""];
  const noms = useMemo(() => ({ a: nomA, b: nomB }), [nomA, nomB]);
  // Calculé à part : la lecture redessine l'écran 60 fois par seconde, le verdict ne change pas.
  const niveaux = useMemo(() => (metier && a && b ? niveauxDuel(metier, a, b) : null), [metier, a, b]);
  const niveau: Niveau = niveaux && etat.niveau in MOTS ? etat.niveau : "milieu";
  // Tout l'écran suit le niveau de salaire choisi. Les réglages et la carte des prix gardent celui du milieu.
  const vu = useMemo(() => {
    if (!resultat || !a || !b) return null;
    if (!niveaux || niveau === "milieu") return { a, b, resultat };
    const [x, y] = [auNiveau(a, niveaux.qa, niveau), auNiveau(b, niveaux.qb, niveau)];
    return { a: x, b: y, resultat: duel(x, y) };
  }, [niveaux, niveau, a, b, resultat]);
  const choisir = useCallback((n: Niveau) => agir({ type: "niveau", niveau: n }), [agir]);
  const verdict = useMemo(() => (!vu ? null : niveaux ? phraseFourchette(vu.resultat, vu.a, vu.b, niveaux.places) : { ...phraseVerdict(vu.resultat, vu.a, vu.b), suite: null }), [vu, niveaux]);
  const moisCalme = useDeferredValue(Math.min(moisChoisi, resultat?.horizon ?? 0));
  if (!metier || !a || !b || !resultat || !vu || !verdict) return null;
  const places = niveaux?.places ?? null;
  // L'horizon raccourcit si l'on réduit la durée des études.
  const mois = Math.min(moisChoisi, resultat.horizon);

  const lignes = [
    { titre: "Coût total des études", a: vu.resultat.a.coutTotal, b: vu.resultat.b.coutTotal, aide: "frais et intérêts du prêt" },
    { titre: "Gagné pendant les études", a: a.remuneration * a.duree * 12, b: b.remuneration * b.duree * 12, aide: "alternance ou job étudiant" },
    { titre: "Mensualité du prêt", a: vu.resultat.a.mensualite, b: vu.resultat.b.mensualite, aide: "après le diplôme" },
    { titre: "Patrimoine en fin de simulation", a: vu.resultat.a.cumul[vu.resultat.horizon], b: vu.resultat.b.cumul[vu.resultat.horizon], aide: "10 ans après le dernier diplôme" },
  ].filter((l) => l.a !== 0 || l.b !== 0);

  return (
    <>
      <div className="min-h-[8.5rem] sm:min-h-[9rem]" aria-live="polite">
        <AnimatePresence mode="wait" initial={false}>
          <motion.div key={verdict.titre} initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8, transition: { duration: 0.12 } }} transition={pose}>
            <h1 className="max-w-[24ch] text-[clamp(2rem,1.2rem+3vw,3.6rem)]">{verdict.titre}</h1>
            <p className="chiffres mt-3 max-w-[60ch] text-encre-2 sm:text-[1.0625rem]">
              {verdict.suite === null ? verdict.detail : <>Avec un salaire <ChoixNiveau niveau={niveau} onNiveau={choisir} />{verdict.suite}</>}
            </p>
          </motion.div>
        </AnimatePresence>
      </div>

      <motion.div {...entree(1)} className="mt-6 grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_23rem]">
        <SceneDuel a={vu.a} b={vu.b} resultat={vu.resultat} places={places} mois={mois} onMois={setMois} actif={cote} onActif={setCote} />
        <Panneau cote={cote} onCote={setCote} vu={niveau === "milieu" ? null : vu[cote].salaireSortie} />
      </motion.div>

      {niveaux && <Echelle places={niveaux.places} propres={niveaux.propres} cher={resultat.verdict.cher} a={a} b={b} niveau={niveau} onNiveau={choisir} />}

      <Courbes resultat={vu.resultat} places={places} noms={noms} mois={Math.min(moisCalme, resultat.horizon)} onMois={setMois} />

      <Avenir a={vu.a} b={vu.b} />

      <Zone cote={cote} p={cote === "a" ? a : b} rival={cote === "a" ? b : a} milieu={niveau === "milieu"} />

      <Aleas a={vu.a} b={vu.b} resultat={vu.resultat} />

      <section className="mt-16" aria-labelledby="titre-comparaison">
        <h2 id="titre-comparaison" className="text-3xl">Ce qui fait la différence</h2>
        <div className="mt-6 space-y-7">
          {lignes.map((l) => {
            const max = Math.max(Math.abs(l.a), Math.abs(l.b), 1);
            return (
              <div key={l.titre} className="grid gap-x-8 gap-y-2 md:grid-cols-[15rem_1fr]">
                <div><h3 className="font-sans text-base font-semibold tracking-normal">{l.titre}</h3><p className="text-[0.875rem] text-encre-3">{l.aide}</p></div>
                <div className="space-y-1.5">
                  {(["a", "b"] as const).map((c) => (
                    <div key={c} className="grid grid-cols-[1.25rem_1fr_6.5rem] items-center gap-2">
                      <span className="text-[0.875rem] font-semibold text-encre-3">{c.toUpperCase()}</span>
                      <span className="h-4"><motion.span className="block h-full origin-left rounded-[4px]" style={{ background: `var(--${c})` }} initial={{ scaleX: 0 }} whileInView={{ scaleX: Math.max(0, l[c]) / max }} viewport={{ once: true }} transition={pose} /></span>
                      <Nombre valeur={l[c]} className="text-right font-semibold" />
                    </div>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      </section>

      <div className="mt-12">
        <button className="bouton bouton-plein" onClick={() => agir({ type: "vue", vue: "budget" })}>Tester mon budget <ArrowRight size={18} aria-hidden /></button>
      </div>
    </>
  );
}

const MOTS: Record<Niveau, string> = { bas: "bas", milieu: "du milieu", haut: "haut" };

/** Le niveau de salaire se change dans la phrase même : pas de bouton de plus, et le menu est celui du téléphone. */
function ChoixNiveau({ niveau, onNiveau }: { niveau: Niveau; onNiveau: (n: Niveau) => void }) {
  return (
    <span className="relative -my-1 inline-flex items-center rounded-full bg-action/10 font-semibold text-action-texte transition-colors duration-200 hover:bg-action/18 has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-action">
      <span aria-hidden className="py-1 pl-3">{MOTS[niveau]}</span>
      <ChevronDown aria-hidden size={16} className="mr-2 ml-0.5" />
      <select aria-label="Niveau de salaire" value={niveau} onChange={(e) => onNiveau(e.target.value as Niveau)} className="absolute -inset-y-1.5 inset-x-0 cursor-pointer text-base text-black opacity-0">
        {(Object.keys(MOTS) as Niveau[]).map((n) => <option key={n} value={n}>{MOTS[n]}</option>)}
      </select>
    </span>
  );
}
