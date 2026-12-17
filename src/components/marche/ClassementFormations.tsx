"use client";

import { ChevronDown, RotateCw, Search, X } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useMemo, useState } from "react";
import { useApp, type Cote } from "@/components/app/etat";
import { useAvis } from "@/components/app/Avis";
import { BadgeSource } from "@/components/ui/BadgeSource";
import { pose, vibrer } from "@/components/ui/mouvement";
import { Segments } from "@/components/ui/Segments";
import { departement, ECART_SALAIRE, evolutionEcole, PROMOS } from "@/lib/donnees";
import { salaireDixAns } from "@/lib/finance";
import { euros, nombre, normaliser, pourcent } from "@/lib/format";
import { fraisMoyens, GRANDE_ECOLE, placerFormation } from "@/lib/parcours";
import type { Formation, Metier, RegimeInscription, Ville } from "@/types";
import { useFormations } from "./useFormations";

type Tri = "salaire" | "emploi";
type FiltreSecteur = "tous" | "public" | "prive";
const PAS = 8;
const SECTEURS = { public: "Public", prive: "Privé", inconnu: "Statut non renseigné" } as const;

/** Le taux d'emploi se lit pour la promotion des salaires, ou pour la dernière publiée. Jamais un mélange des deux. */
type AnneeEmploi = "salaires" | "recente";
const emploi = (f: Formation, a: AnneeEmploi) => (a === "salaires"
  ? { taux: f.tauxEmploi, promos: f.promosEmploi, note: f.noteEmploi, sortants: f.sortants, avant: f.tauxPrecedent, promo: PROMOS.salaires }
  : { taux: f.tauxRecent, promos: f.promosRecent, note: f.noteRecent, sortants: f.sortantsRecent, avant: f.tauxRecentPrecedent, promo: PROMOS.emploi });

/** « insa » retrouve « Institut national des sciences appliquées ». */
const initiales = (nom: string) => normaliser(nom).split(/[^a-z0-9]+/).filter((m) => m && !/^(de|des|du|la|le|les|et|l|d|en|a)$/.test(m)).map((m) => m[0]).join("");
/** Noms courants qu'InserSup écrit en toutes lettres et que les initiales ne retrouvent pas. */
const NOMS_COURANTS: [RegExp, string][] = [
  [/hautes etudes commerciales de paris/, "hec"], [/hautes etudes commerciales du nord/, "edhec"], [/economie scientifique et de gestion/, "ieseg"], [/etudes economiques et commerciales de paris/, "inseec"],
];
function correspond(f: Formation, recherche: string) {
  const nom = normaliser(f.etablissement), sigle = initiales(f.etablissement);
  const texte = `${nom} ${normaliser(f.diplome)} ${NOMS_COURANTS.find(([r]) => r.test(nom))?.[1] ?? ""}`;
  return normaliser(recherche).split(/\s+/).every((mot) => texte.includes(mot) || (mot.length > 2 && sigle.startsWith(mot)));
}

export function ClassementFormations({ metier, ville }: { metier: Metier; ville: Ville }) {
  const [regime, setRegime] = useState<RegimeInscription>("ensemble");
  const [tri, setTri] = useState<Tri>("salaire");
  const [secteur, setSecteur] = useState<FiltreSecteur>("tous");
  const [proche, setProche] = useState(false);
  const [annee, setAnnee] = useState<AnneeEmploi>("salaires");
  const [recherche, setRecherche] = useState("");
  const [visibles, setVisibles] = useState(PAS);
  const { etat, reessayer } = useFormations(metier.id, regime);
  const { etat: app, agir } = useApp();
  const annoncer = useAvis();
  const region = departement(ville.departement)?.region ?? "";

  /** Rangs calculés avant la recherche : une école cherchée garde sa vraie place. */
  const { formations, nonClassees } = useMemo(() => {
    if (etat.statut !== "ok") return { formations: [], nonClassees: [] };
    const note = (f: Formation) => (tri === "salaire" ? f.noteSalaire : emploi(f, annee).note);
    const retenues = etat.donnees.formations.filter((f) => (secteur === "tous" || f.secteur === secteur) && (!proche || f.region === region));
    return {
      formations: retenues.filter((f) => note(f) !== null)
        .sort((a, b) => note(b)! - note(a)! || (b.sortants ?? 0) - (a.sortants ?? 0)).map((f, i) => ({ f, rang: i + 1 as number | null })),
      nonClassees: retenues.filter((f) => note(f) === null && (f.salaireMedian !== null || emploi(f, annee).taux !== null)).map((f) => ({ f, rang: null })),
    };
  }, [etat, tri, secteur, proche, region, annee]);
  const cherche = recherche.trim() !== "";
  const trouvees = useMemo(() => (recherche.trim() ? [...formations, ...nonClassees].filter(({ f }) => correspond(f, recherche)) : formations), [formations, nonClassees, recherche]);

  /** Échelle commune à toutes les lignes, pour que les positions se comparent d'un coup d'œil. */
  const echelle = useMemo(() => {
    const v = etat.statut === "ok" ? etat.donnees.formations.flatMap((f) => [f.salaireQ1, f.salaireMedian, f.salaireQ3].filter((x) => x !== null)) : [];
    return v.length ? [Math.floor(Math.min(...v) / 100) * 100, Math.ceil(Math.max(...v) / 100) * 100] as const : null;
  }, [etat]);

  const placer = (f: Formation, cote: Cote) => {
    const adverse = app[cote === "a" ? "b" : "a"];
    if (!adverse) return;
    const { parcours, dureeAdverse, depart } = placerFormation(f, metier, ville, regime === "apprentissage", adverse);
    vibrer();
    agir({ type: "placer", cote, parcours, dureeAdverse });
    const note = dureeAdverse !== adverse.duree ? ` Les deux partent maintenant de ${depart ? `bac+${depart}` : "la terminale"}.` : "";
    annoncer(`${f.etablissement} est maintenant le parcours ${cote.toUpperCase()}.${note}`, { label: "Voir le duel", faire: () => agir({ type: "vue", vue: "duel" }) });
  };

  if (metier.source_salaire === "estimation") {
    return (
      <section className="mt-14">
        <h2 className="text-3xl">Pas de classement officiel pour ce métier</h2>
        <p className="mt-3 max-w-[60ch] text-encre-2">{metier.note} Le duel et le budget restent utilisables, avec des valeurs que vous pouvez modifier.</p>
      </section>
    );
  }

  return (
    <section className="mt-14" aria-labelledby="titre-classement">
      <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
        <div>
          <h2 id="titre-classement" className="text-3xl">Où se former</h2>
          <p className="mt-2 max-w-[62ch] text-encre-2">
            {etat.statut === "ok" && formations.length > 0 && <><b className="chiffres font-semibold text-encre">{nombre(formations.length)}</b> formations classées. </>}
            Salaire net médian {annee === "recente" ? `de la promotion ${PROMOS.salaires} et emploi salarié en France de la promotion ${PROMOS.emploi}` : `et emploi salarié en France de la promotion ${PROMOS.salaires}`}, 18 mois après le diplôme.
          </p>
        </div>
        <BadgeSource cote="droite" source="insersup" detail={`Promotion ${PROMOS.salaires} : la dernière dont les salaires sont publiés. Le taux d'emploi ne compte ni les indépendants ni les départs à l'étranger : il peut sous-estimer certaines écoles.`} />
      </div>

      <div className="relative mt-6 max-w-md">
        <Search size={18} aria-hidden className="pointer-events-none absolute top-1/2 left-4 -translate-y-1/2 text-encre-3" />
        <input
          type="text" role="searchbox" aria-label="Chercher une université ou une école dans le classement" placeholder="Chercher une université, une école…" autoComplete="off" spellCheck={false}
          value={recherche} onChange={(e) => setRecherche(e.target.value)} onKeyDown={(e) => { if (e.key === "Escape") setRecherche(""); }}
          className="h-12 w-full rounded-full bg-carte pr-12 pl-11 text-base font-medium text-encre shadow-[inset_0_0_0_1px_var(--voile-fort)] transition-shadow duration-200 ease-vif outline-none placeholder:font-normal placeholder:text-encre-3 focus:shadow-[inset_0_0_0_2px_var(--action)]"
        />
        {cherche && <button aria-label="Effacer la recherche" onClick={() => setRecherche("")} className="absolute top-0.5 right-0.5 grid size-11 place-items-center rounded-full text-encre-3 hover:text-encre"><X size={18} aria-hidden /></button>}
      </div>

      <div className="sans-barre -mx-5 mt-3 flex gap-3 overflow-x-auto px-5 pb-1 sm:mx-0 sm:flex-wrap sm:px-0">
        <Segments label="Trier par" valeur={tri} onChange={setTri} options={[{ valeur: "salaire", contenu: "Salaire" }, { valeur: "emploi", contenu: "Emploi" }]} />
        {PROMOS.emploi > PROMOS.salaires && (
          <Segments label="Promotion du taux d'emploi" valeur={annee} onChange={setAnnee} options={[{ valeur: "salaires", contenu: `Emploi ${PROMOS.salaires}` }, { valeur: "recente", contenu: `Emploi ${PROMOS.emploi}` }]} />
        )}
        <Segments label="Régime" valeur={regime} onChange={(r) => { setRegime(r); setVisibles(PAS); }} options={[{ valeur: "ensemble", contenu: "Tous" }, { valeur: "apprentissage", contenu: "Alternance" }]} />
        <Segments label="Statut" valeur={secteur} onChange={(s) => { setSecteur(s); setVisibles(PAS); }} options={[{ valeur: "tous", contenu: "Public et privé" }, { valeur: "public", contenu: "Public" }, { valeur: "prive", contenu: "Privé" }]} />
        <label className={`relative flex min-h-12 cursor-pointer items-center gap-2 rounded-full px-4 text-[0.9375rem] font-medium whitespace-nowrap transition-colors duration-200 ease-vif has-focus-visible:outline-2 has-focus-visible:outline-a ${proche ? "bg-action text-white" : "bg-voile text-encre-2 hover:text-encre"}`}>
          <input type="checkbox" className="sr-only" checked={proche} onChange={(e) => { setProche(e.target.checked); setVisibles(PAS); }} />
          {region}
        </label>
      </div>

      {etat.statut === "ok" && tri === "salaire" && (
        <p className="mt-4 max-w-[70ch] text-[0.9375rem] text-encre-2">L&apos;ordre tient aussi compte de la promotion {PROMOS.salaires - 1}, qui compte moitié moins, et du nombre de sortants&nbsp;: à chiffres égaux, la plus grande formation passe devant. Un salaire bouge d&apos;environ {euros(ECART_SALAIRE)} d&apos;une année à l&apos;autre&nbsp;: un écart plus petit ne départage pas deux écoles.</p>
      )}
      {etat.statut === "ok" && tri === "emploi" && (
        <p className="mt-4 max-w-[70ch] text-[0.9375rem] text-encre-2">Ce taux ne compte que les salariés en France. Les écoles dont beaucoup de diplômés partent à l&apos;étranger ou créent leur entreprise paraissent plus basses qu&apos;elles ne sont. L&apos;ordre tient aussi compte de la promotion précédente et du nombre de sortants.</p>
      )}

      {etat.statut === "attente" && (
        <div className="mt-6" role="status" aria-label="Chargement des formations">
          {Array.from({ length: 6 }, (_, i) => <div key={i} className="attente mb-2 h-[4.5rem] rounded-2xl" style={{ opacity: 1 - i * 0.14 }} />)}
        </div>
      )}

      {etat.statut === "erreur" && (
        <div className="mt-6 rounded-2xl bg-creux p-6">
          <p className="font-semibold">Le classement n&apos;a pas pu se charger.</p>
          <p className="mt-1 text-encre-2">Le duel et le budget fonctionnent toujours avec les médianes nationales déjà chargées.</p>
          <button className="bouton bouton-plein mt-4" onClick={reessayer}><RotateCw size={16} aria-hidden /> Réessayer</button>
        </div>
      )}

      {etat.statut === "ok" && cherche && (
        <p role="status" className="mt-4 text-[0.9375rem] text-encre-2">
          {trouvees.length ? <><b className="chiffres font-semibold text-encre">{nombre(trouvees.length)}</b> {trouvees.length > 1 ? "formations trouvées, avec leur rang" : "formation trouvée, avec son rang"} parmi les {nombre(formations.length)} classées.</> : <>Aucune formation ne correspond à « {recherche.trim()} » avec ces filtres.</>}
        </p>
      )}

      {etat.statut === "ok" && !cherche && !formations.length && (
        <div className="mt-6 rounded-2xl bg-creux p-6">
          <p className="font-semibold">Aucune formation ne publie {tri === "salaire" ? "de salaire" : "de taux d'emploi"} avec ces filtres.</p>
          <p className="mt-1 text-encre-2">Sous 20 diplômés, InserSup masque les chiffres.</p>
          <button className="bouton bouton-plein mt-4" onClick={() => { setSecteur("tous"); setProche(false); setRegime("ensemble"); setAnnee("salaires"); }}>Retirer les filtres</button>
        </div>
      )}

      {trouvees.length > 0 && (
        <>
        <div aria-hidden className="mt-7 hidden grid-cols-[2.5rem_minmax(0,1.5fr)_minmax(0,1fr)_6rem_6.5rem_6rem] gap-x-5 border-b border-ligne pb-2 text-[0.8125rem] text-encre-3 md:grid">
          <span />
          <span>Établissement</span>
          <span className="chiffres flex justify-between">{echelle && <><span>{euros(echelle[0])}</span><span>{euros(echelle[1])}</span></>}</span>
          <span className="text-right">Salaire {PROMOS.salaires}</span>
          <span className="text-right">Salariés {annee === "recente" ? PROMOS.emploi : PROMOS.salaires}</span>
          <span className="text-right">Comparer</span>
        </div>
        <ol className="max-md:mt-4">
          <AnimatePresence initial={false} mode="popLayout">
            {trouvees.slice(0, visibles).map(({ f, rang }) => (
              <Ligne key={f.id} f={f} rang={rang} tri={tri} annee={annee} regime={regime} echelle={echelle} placer={placer} />
            ))}
          </AnimatePresence>
        </ol>
        </>
      )}
      {trouvees.length > visibles && (
        <button className="bouton mt-5 w-full sm:w-auto" onClick={() => setVisibles((v) => v + 12)}>
          Afficher la suite <ChevronDown size={18} aria-hidden />
        </button>
      )}
      {etat.statut === "ok" && (
        <p className="mt-5 text-[0.8125rem] text-encre-3">Les sortants sont les diplômés qui n&apos;ont pas poursuivi d&apos;études. Source : InserSup, données relevées le {new Date(etat.donnees.extraitLe).toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric" })}.</p>
      )}
    </section>
  );
}

function Ligne({ f, rang, tri, annee, regime, echelle, placer }: {
  f: Formation; rang: number | null; tri: Tri; annee: AnneeEmploi; regime: RegimeInscription; echelle: readonly [number, number] | null; placer: (f: Formation, c: Cote) => void;
}) {
  const pos = (v: number) => (echelle ? ((v - echelle[0]) / (echelle[1] - echelle[0])) * 100 : 0);
  const e = emploi(f, annee);
  const sortants = tri === "emploi" ? e.sortants : f.sortants ?? e.sortants;
  /** Sous le taux : la promotion précédente, qui pèse dans l'ordre, ou les deux années d'un cumul. */
  const appui = e.promos.length > 1 ? e.promos.join(" et ") : tri === "emploi" && e.avant !== null ? `${e.promo - 1} : ${pourcent(e.avant)}` : null;
  const dixAns = f.salaireMedian && Math.round(salaireDixAns({ salaireSortie: f.salaireMedian, evolution: evolutionEcole(f.avance) }) / 50) * 50;
  const prix = f.frais && fraisMoyens(f.frais.annees, Math.min(2, f.frais.annees.length));
  const details = [tri === "salaire" && dixAns && `Environ ${euros(dixAns)} à 10 ans`, prix && regime === "ensemble" && `${f.frais!.bornes ? "environ " : ""}${euros(prix)} par an d'études`].filter(Boolean);
  return (
    <motion.li
      layout="position" initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={pose}
      className="group grid grid-cols-[2rem_1fr_auto] items-center gap-x-3 gap-y-2 border-b border-ligne py-4 md:grid-cols-[2.5rem_minmax(0,1.5fr)_minmax(0,1fr)_6rem_6.5rem_6rem] md:gap-x-5"
    >
      <span className="chiffres self-start pt-0.5 font-titre text-lg font-semibold text-encre-3 md:self-center">{rang ?? <><span aria-hidden>–</span><span className="sr-only">Non classée</span></>}</span>
      <div className="min-w-0">
        <p className="leading-snug font-semibold">{f.etablissement}</p>
        <p className="text-[0.875rem] leading-snug text-encre-3">
          {f.diplome}{f.diplome === GRANDE_ECOLE && ", toutes spécialités"} · {SECTEURS[f.secteur]}{sortants !== null && ` · ${nombre(sortants)} sortants`}
        </p>
        {details.length > 0 && <p className="chiffres text-[0.8125rem] leading-snug text-encre-2 first-letter:uppercase">{details.join(" · ")}</p>}
      </div>

      <div className="relative col-span-2 col-start-2 row-start-2 h-6 md:col-span-1 md:col-start-3 md:row-start-1" aria-hidden>
        <span className="absolute inset-x-0 top-1/2 h-px bg-ligne" />
        {f.salaireQ1 !== null && f.salaireQ3 !== null && (
          <motion.span
            className="absolute top-1/2 h-1.5 origin-left -translate-y-1/2 rounded-full bg-a/35"
            style={{ left: `${pos(f.salaireQ1)}%`, width: `${pos(f.salaireQ3) - pos(f.salaireQ1)}%` }}
            initial={{ scaleX: 0 }} whileInView={{ scaleX: 1 }} viewport={{ once: true }} transition={pose}
          />
        )}
        {f.salaireMedian !== null && (
          <span className="absolute top-1/2 size-3.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-[3px] border-fond bg-action" style={{ left: `${pos(f.salaireMedian)}%` }} />
        )}
      </div>

      <p className="chiffres col-start-3 row-start-1 text-right md:col-start-4">
        {tri === "emploi" && <span className="block text-lg leading-tight font-semibold md:hidden">{e.taux !== null ? pourcent(e.taux) : "Non publié"}</span>}
        <span className={tri === "emploi" ? "block text-[0.8125rem] text-encre-3 md:text-base md:font-semibold md:text-encre" : "block text-lg leading-tight font-semibold"}>
          {f.salaireMedian ? euros(f.salaireMedian) : <>{tri === "emploi" && <span className="md:hidden">Salaire </span>}{tri === "emploi" ? <><span className="md:hidden">non publié</span><span className="max-md:hidden">Non publié</span></> : "Non publié"}</>}
        </span>
        {tri === "salaire" && f.salairePrecedent !== null && <span className="block text-[0.8125rem] text-encre-3">{PROMOS.salaires - 1} : {euros(f.salairePrecedent)}</span>}
        {tri === "salaire" && e.taux !== null && <span className="block text-[0.8125rem] text-encre-3 md:hidden">{pourcent(e.taux)} salariés</span>}
        {appui && <span className="block text-[0.8125rem] text-encre-3 md:hidden">{appui}</span>}
      </p>
      <p className={`chiffres hidden text-right md:block ${tri === "emploi" ? "text-lg font-semibold" : "text-encre-2"}`}>
        {e.taux !== null ? <>{pourcent(e.taux)}{appui && <span className="block text-[0.8125rem] font-normal text-encre-3">{appui}</span>}</> : "Non publié"}
      </p>

      <div className="col-span-2 col-start-2 row-start-3 flex gap-2 md:col-span-1 md:col-start-6 md:row-start-1">
        {(["a", "b"] as const).map((c) => (
          <button
            key={c} onClick={() => placer(f, c)} aria-label={`Mettre ${f.etablissement} en parcours ${c.toUpperCase()}`} title={`Parcours ${c.toUpperCase()}`}
            className={`bouton min-h-11 min-w-11 px-3 max-md:flex-1 ${c === "a" ? "bg-a-doux! text-action-texte hover:bg-[#0062c4]! hover:text-white" : "bg-b-doux! hover:bg-[#f56300]! hover:text-[#1d1d1f]"}`}
          >
            <span className="md:hidden">Parcours</span>{c.toUpperCase()}
          </button>
        ))}
      </div>
    </motion.li>
  );
}
