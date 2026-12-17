"use client";

import { RotateCcw } from "lucide-react";
import { motion } from "motion/react";
import { useAvis } from "@/components/app/Avis";
import { useApp, type Cote } from "@/components/app/etat";
import { BadgeSource } from "@/components/ui/BadgeSource";
import { Curseur } from "@/components/ui/Curseur";
import { vif } from "@/components/ui/mouvement";
import { Segments } from "@/components/ui/Segments";
import { EVOLUTION } from "@/lib/donnees";
import { pretPlafonne, salaireDixAns, simuler, viserDixAns } from "@/lib/finance";
import { duree, euros, taux } from "@/lib/format";
import { ANNEES_CONTRAT, avecSpecialite, baseSalaire, effetSpecialite, enContrat, estModifie, formationsDerriere, hausseReglee, rythmeDepart, specialitesDe } from "@/lib/parcours";
import type { Frais, Parcours } from "@/types";

const SPECIALITES = ["Finance", "Comptabilité et audit", "Contrôle de gestion", "Marketing"];
const TYPES = { public: "Public", prive: "Privé" } as const;

const SANS_APPRENTIS = " Celui des seuls apprentis n'est pas publié : on garde le salaire de tous les diplômés.";

/** D'où vient le prix affiché, et ce qui peut le faire changer. */
function sourceFrais({ annees, bornes, rentree, portee, source }: Frais) {
  const origine = source === "Onisep" ? "relevé par l'Onisep" : `relevé sur le ${source}`;
  if (bornes) return { source: "estimation" as const, detail: `Le prix suit les revenus de la famille : de ${euros(bornes[0])} à ${euros(bornes[1])} par an, rentrée ${rentree} (${origine}). On affiche le milieu : mettez le vôtre.` };
  if (portee === "ecole") return { source: "estimation" as const, detail: `Prix médian des formations de cet établissement, rentrée ${rentree} (${origine}). Celui de ce diplôme n'est pas publié.` };
  if (portee === "national") return { source: "publie" as const, detail: `Tarif national des écoles d'ingénieurs publiques, rentrée ${rentree}.` };
  return { source: "publie" as const, detail: `Tarif de la rentrée ${rentree}, ${origine}${new Set(annees).size > 1 ? ", en moyenne sur vos années d'études" : ""}. Entrer directement en 4e année, partir en césure ou être boursier peut changer le prix.` };
}

export function Reglages({ cote, onCote, vu }: { cote: Cote; onCote: (c: Cote) => void; /** Salaire affiché dans le duel quand ce n'est pas celui du milieu. */ vu: number | null }) {
  const { etat, agir } = useApp();
  const annoncer = useAvis();
  const p = etat[cote];
  if (!p || !etat.metier) return null;
  const regler = (parcours: Partial<Parcours>) => agir({ type: "parcours", cote, parcours });
  const reinitialiser = () => {
    agir({ type: "reinitialiser", cote });
    annoncer(`Parcours ${cote.toUpperCase()} : chiffres de départ rétablis.`, { label: "Annuler", faire: () => agir({ type: "remettre", cote, parcours: p }) });
  };
  const contrat = enContrat(p);
  const statut = p.type === "prive" ? "prive" : "public";
  const choisirStatut = (preset: keyof typeof TYPES) => {
    if (preset === statut) return;
    agir({ type: "preset", cote, preset });
    if (p.formation) annoncer(`${p.intitule} est remplacé par un parcours ${preset === "prive" ? "privé" : "public"} type.`, { label: "Annuler", faire: () => agir({ type: "remettre", cote, parcours: p }) });
  };
  /** Années payées par l'élève avant le contrat. */
  const avantContrat = contrat && p.horsAlternance?.fraisAnnuels ? Math.max(0, p.duree - ANNEES_CONTRAT) : 0;
  const specialites = SPECIALITES.filter((s) => s === p.specialite || specialitesDe(etat.metier!).includes(s));
  const ecoles = etat.metier.parcours_types.prive.ecoles;
  const teinte = `var(--${cote})`;
  const frais = p.fraisAnnuels * p.duree;
  const pret = pretPlafonne(p);
  const { mensualite } = simuler(p, p.duree * 12 + 1);
  const n = formationsDerriere(etat.metier, p.type);
  const base = etat.ville && baseSalaire(etat.metier, etat.ville, etat[cote === "a" ? "b" : "a"]);
  const niveau = !base ? "." : base.lieu === "ville" ? ", corrigée du niveau des salaires dans le département (INSEE)."
    : base.lieu === "france" ? ", sans correction de ville : la formation d'en face recrute et place partout en France."
      : `, mise au niveau des salaires en ${base.region}${base.indice === 1 ? "" : ` (${taux(base.indice - 1)})`}, comme la formation d'en face.`;
  const detail = p.sourceSalaire === "insersup" && !p.formation && n
    ? `Médiane InserSup de ${n} formations du même type, 18 mois après le diplôme${niveau}`
    : p.sourceSalaire === "insersup"
    ? contrat && p.formation?.apprentis ? "Salaire net médian des seuls apprentis de cette formation, publié par InserSup, 18 mois après le diplôme."
      : `Salaire net médian publié par InserSup, 18 mois après le diplôme, sans correction.${contrat ? SANS_APPRENTIS : ""}`
    : p.sourceSalaire === "ajuste" && p.salaireEcole && p.specialite
      ? `${p.formation ? `Cette école publie un seul salaire ${contrat && p.formation.apprentis ? "d'apprentis " : ""}pour toutes ses spécialités` : `Médiane de ${n} écoles de commerce, toutes spécialités`} : ${euros(p.salaireEcole)}. En gestion, « ${p.specialite} » paie ${taux(effetSpecialite(p.specialite))} par rapport à la moyenne de la même université (InserSup).${contrat && !p.formation?.apprentis ? SANS_APPRENTIS : ""}`
    : p.sourceSalaire === "ajuste"
      ? `Médiane InserSup de ${n} formations du même type, 18 mois après le diplôme${niveau}`
      : p.sourceSalaire === "estimation" ? "Moins de 3 formations de ce type publient leur salaire. On reprend celui du parcours public, sans supposer de prime : demandez le sien à l'école." : undefined;
  const evolution = p.evolution ?? EVOLUTION;
  const aDixAns = (ensuite: number) => Math.round(salaireDixAns({ ...p, evolution: { ...evolution, ensuite } }) / 10) * 10;
  /** Revenir sur la valeur de départ rend le rythme exact d'origine, sans écart d'arrondi. */
  const viser = (v: number) => regler({ evolution: { ...evolution, ensuite: v === aDixAns(rythmeDepart(p)) ? rythmeDepart(p) : viserDixAns(p, v) } });
  const detailHausse = hausseReglee(p) ? undefined
    : `${evolution.avance === null ? "Hausse moyenne de tous les diplômés la première année (InserSup)" : "Hausse mesurée pour cet établissement la première année (InserSup), tempérée selon son nombre de diplômés"}, puis ${taux(evolution.ensuite)} par an (Céreq). Hors inflation.`;

  return (
    <div className="reglages p-5 sm:p-6">
      <Segments
        plein label="Parcours à régler" valeur={cote} onChange={onCote}
        options={(["a", "b"] as const).map((c) => ({ valeur: c, contenu: <><span className="size-2.5 rounded-full" style={{ background: `var(--${c})` }} />Parcours {c.toUpperCase()}</> }))}
      />
      <motion.div key={cote} initial={{ opacity: 0, x: cote === "a" ? -10 : 10 }} animate={{ opacity: 1, x: 0 }} transition={vif}>
        <label className="mt-5 block">
          <span className="sr-only">Nom du parcours</span>
          <input
            value={p.intitule} maxLength={80} onChange={(e) => regler({ intitule: e.target.value })}
            className="w-full truncate border-b border-transparent bg-transparent pb-1 font-titre text-xl font-semibold tracking-tight outline-none transition-colors duration-200 hover:border-ligne focus:border-encre"
          />
        </label>
        <div className="mt-3 flex flex-wrap gap-2" role="group" aria-label="Statut de l'école et alternance">
          {(Object.keys(TYPES) as (keyof typeof TYPES)[]).map((t) => (
            <button
              key={t} aria-pressed={statut === t} onClick={() => choisirStatut(t)}
              className={`min-h-10 rounded-full px-4 text-[0.9375rem] font-medium transition-[background-color,color,transform] duration-200 ease-vif active:scale-[0.97] ${statut === t ? "bg-action text-white" : "bg-voile text-encre-2 hover:text-encre"}`}
            >{TYPES[t]}</button>
          ))}
          <button
            role="switch" aria-checked={contrat} onClick={() => agir({ type: "alternance", cote, actif: !contrat })}
            className={`ml-auto flex min-h-10 items-center gap-2.5 rounded-full pl-1 text-[0.9375rem] font-medium transition-colors duration-200 ease-vif ${contrat ? "text-encre" : "text-encre-2 hover:text-encre"}`}
          >
            En alternance
            <span aria-hidden className={`relative h-7 w-12 rounded-full transition-colors duration-200 ease-vif ${contrat ? "bg-action" : "bg-voile-fort"}`}>
              <span className={`absolute top-0.5 left-0.5 size-6 rounded-full bg-white shadow-[0_1px_4px_rgb(0_0_0/0.25)] transition-transform duration-200 ease-vif ${contrat ? "translate-x-5" : ""}`} />
            </span>
          </button>
        </div>

        <div className="mt-6 space-y-4">
          <Curseur label="Durée des études" teinte={teinte} valeur={p.duree} min={1} max={5} pas={1} format={(v) => duree(v * 12)} onChange={(v) => regler({ duree: v })} />
          <Curseur label="Frais de scolarité par an" teinte={teinte} valeur={p.fraisAnnuels} min={0} max={25000} pas={p.fraisAnnuels < 1000 ? 50 : 250} format={euros} onChange={(v) => regler({ fraisAnnuels: v })}
            aide={contrat ? p.type !== "alternance" && p.fraisAnnuels === p.origine?.fraisAnnuels && (avantContrat
              ? `L'employeur paie les ${ANNEES_CONTRAT} dernières années. Il vous reste ${avantContrat === 1 ? "la première" : `les ${avantContrat} premières`}, à ${euros(p.horsAlternance!.fraisAnnuels)}, étalée${avantContrat === 1 ? "" : "s"} ici sur ${duree(p.duree * 12)}.`
              : "L'employeur paie l'école pendant le contrat.")
              : p.fraisAnnuels === p.origine?.fraisAnnuels && (p.formation?.frais
              ? <BadgeSource {...sourceFrais(p.formation.frais)} />
              : p.type === "prive" && <BadgeSource source="estimation" detail={ecoles && !p.formation
                ? `Prix médian de ${ecoles} établissements privés qui mènent à ce métier (Onisep). Il varie beaucoup d'une école à l'autre : mettez celui de la vôtre.`
                : "Ordre de grandeur pour ce type d'école : aucun prix publié. Il change le verdict, mettez celui de votre école."} />)}
          />
          <Curseur label={contrat ? "Salaire d'alternance" : "Job étudiant"} teinte={teinte} valeur={p.remuneration} min={0} max={1600} pas={50} format={(v) => (v ? `${euros(v)}/mois` : "Aucun")} onChange={(v) => regler({ remuneration: v })}
            aide={contrat && `${p.duree > ANNEES_CONTRAT ? `Moyenne sur ${duree(p.duree * 12)}, dont ${ANNEES_CONTRAT} sous contrat. ` : ""}Il faut que l'école propose l'alternance et qu'un employeur signe.`} />
          <Curseur
            label="Salaire net à la sortie" teinte={teinte} valeur={p.salaireSortie} min={1400} max={5000} pas={10} format={(v) => `${euros(v)}/mois`}
            onChange={(v) => regler({ salaireSortie: v, sourceSalaire: "manuel" })} aide={<><BadgeSource source={p.sourceSalaire} detail={detail} />{vu !== null && <span className="chiffres mt-1.5 block text-[0.875rem] text-encre-3">Salaire du milieu. Le duel affiche {euros(vu)}.</span>}</>}
          />
          {p.salaireEcole && (
            <div role="group" aria-label="Spécialité suivie dans cette école">
              <p className="text-[0.9375rem] text-encre-2">Spécialité suivie</p>
              <div className="mt-2 flex flex-wrap gap-2">
                {[null, ...specialites].map((s) => {
                  const actif = p.sourceSalaire !== "manuel" && (p.specialite ?? null) === s;
                  return (
                    <button
                      key={s ?? "toutes"} aria-pressed={actif} onClick={() => agir({ type: "parcours", cote, parcours: avecSpecialite(p, s) })}
                      className={`min-h-10 rounded-full px-3.5 text-[0.875rem] font-medium transition-[background-color,color,transform] duration-200 ease-vif active:scale-[0.97] ${actif ? "bg-action text-white" : "bg-voile text-encre-2 hover:text-encre"}`}
                    >{s ?? "Toutes"}</button>
                  );
                })}
              </div>
            </div>
          )}
          <Curseur
            label="Salaire à 10 ans" teinte={teinte} valeur={aDixAns(evolution.ensuite)} min={Math.round((p.salaireSortie * 0.9) / 10) * 10} max={Math.round((p.salaireSortie * 2.5) / 10) * 10} pas={10}
            format={(v) => `${euros(v)}/mois`} onChange={viser}
            aide={<BadgeSource source={hausseReglee(p) ? "manuel" : evolution.avance === null ? "estimation" : "ajuste"} detail={detailHausse} />}
          />
          {frais >= 1000 && (
            <>
              <Curseur label="Prêt étudiant" teinte={teinte} valeur={pret} min={0} max={Math.floor(frais / 500) * 500} pas={500} format={(v) => (v ? euros(v) : "Aucun")} onChange={(v) => regler({ pret: { ...p.pret, montant: v } })} />
              {pret > 0 && (
                <div className="grid grid-cols-2 gap-5">
                  <Curseur label="Taux" teinte={teinte} valeur={p.pret.taux} min={0} max={8} pas={0.1} format={(v) => `${v.toLocaleString("fr-FR")} %`} onChange={(v) => regler({ pret: { ...p.pret, taux: v } })} />
                  <Curseur label="Sur" teinte={teinte} valeur={p.pret.dureeAnnees} min={1} max={10} pas={1} format={(v) => duree(v * 12)} onChange={(v) => regler({ pret: { ...p.pret, dureeAnnees: v } })} />
                </div>
              )}
              {pret > 0 && <p className="chiffres text-[0.9375rem] text-encre-2">Soit <b className="font-semibold text-encre">{euros(mensualite)} par mois</b> après le diplôme.</p>}
            </>
          )}
        </div>
        <button className="bouton mt-6 w-full disabled:cursor-default disabled:opacity-45" disabled={!estModifie(p)} onClick={reinitialiser}>
          <RotateCcw size={17} aria-hidden /> {estModifie(p) ? "Réinitialiser les chiffres" : "Chiffres de départ"}
        </button>
      </motion.div>
    </div>
  );
}
