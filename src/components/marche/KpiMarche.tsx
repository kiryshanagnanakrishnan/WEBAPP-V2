"use client";

import { motion } from "motion/react";
import { BadgeSource } from "@/components/ui/BadgeSource";
import { entree, pose } from "@/components/ui/mouvement";
import { Nombre } from "@/components/ui/Nombre";
import { SURFACES, loyerEstime } from "@/lib/budget";
import { LIBELLES_TENSION, departement, salaireLocal, tensionLocale } from "@/lib/donnees";
import { euros, nombre } from "@/lib/format";
import type { Metier, Ville } from "@/types";

const ratio = (v: number) => `${v.toLocaleString("fr-FR", { minimumFractionDigits: 1, maximumFractionDigits: 1 })} ×`;

function Bloc({ rang, titre, valeur, source, children }: { rang: number; titre: string; valeur: React.ReactNode; source: React.ReactNode; children: React.ReactNode }) {
  return (
    <motion.div {...entree(rang)} className="flex flex-col p-5 sm:p-6">
      <h2 className="font-sans text-[0.9375rem] font-medium tracking-normal text-encre-2">{titre}</h2>
      <p className="mt-2 font-titre text-[2.6rem] leading-none font-[650] tracking-tight">{valeur}</p>
      <div className="mt-4 flex-1">{children}</div>
      <div className="mt-3">{source}</div>
    </motion.div>
  );
}

export function KpiMarche({ metier, ville }: { metier: Metier; ville: Ville }) {
  const { montant, indice, national } = salaireLocal(metier, ville.departement);
  const tension = tensionLocale(metier.id, ville.departement);
  const loyer = loyerEstime(ville, "studio");
  const dep = departement(ville.departement);
  const ecart = Math.round((indice - 1) * 100);
  const officiel = metier.source_salaire === "insersup";

  return (
    <div className="carte grid divide-y divide-ligne md:grid-cols-3 md:divide-x md:divide-y-0">
      <Bloc
        rang={1} titre="Salaire net de sortie" valeur={<Nombre valeur={montant} />}
        source={
          <BadgeSource
            source="estimation"
            detail={officiel
              ? `Médiane nationale InserSup du diplôme de référence (${euros(national)}, 18 mois après le diplôme), ${metier.salaire_national ? "sans ajustement : la grille de salaire est nationale." : ecart === 0 ? `sans correction : les salaires du département (${dep?.nom}) sont proches de la moyenne.` : `ajustée de ${ecart > 0 ? "+" : ""}${ecart} % pour ${dep?.nom} : la moitié de l'écart de salaire mesuré par l'INSEE, car le reste tient à l'ancienneté et aux secteurs.`}`
              : metier.note}
          />
        }
      >
        <p className="text-[0.9375rem] text-encre-2">
          {metier.salaire_q1 && metier.salaire_q3 ? (
            <>En France, la moitié des diplômés gagnent entre <b className="chiffres font-semibold text-encre">{euros(metier.salaire_q1)}</b> et <b className="chiffres font-semibold text-encre">{euros(metier.salaire_q3)}</b>.</>
          ) : "Net avant impôt, par mois, à temps plein."}
        </p>
      </Bloc>

      <Bloc
        rang={2} titre={tension.portee === "departement" ? `Tension de recrutement, ${dep?.nom}` : "Tension de recrutement, France"}
        valeur={LIBELLES_TENSION[tension.niveau]}
        source={<BadgeSource source="officiel" detail={`Enquête Besoins en Main-d'Œuvre 2026 de France Travail, sur ${nombre(tension.projets)} projets de recrutement.${tension.portee === "france" ? " Trop peu de projets dans ce département pour un chiffre local." : ""}`} />}
      >
        <div className="flex items-center gap-1.5" role="img" aria-label={`Tension ${tension.niveau} sur 5`}>
          {[1, 2, 3, 4, 5].map((n) => (
            <span key={n} className="h-2 flex-1 overflow-hidden rounded-full bg-creux">
              <motion.span
                className="block h-full origin-left rounded-full bg-action"
                initial={{ scaleX: 0 }} animate={{ scaleX: n <= tension.niveau ? 1 : 0 }} transition={{ ...pose, delay: 0.2 + n * 0.06 }}
              />
            </span>
          ))}
        </div>
        <p className="mt-2.5 text-[0.9375rem] text-encre-2">
          <b className="chiffres font-semibold text-encre">{tension.pourcentage} %</b> des recrutements sont jugés difficiles par les employeurs.
        </p>
      </Bloc>

      <Bloc
        rang={3} titre="Salaire comparé au loyer d'un studio" valeur={loyer ? <Nombre valeur={montant / loyer} format={ratio} /> : "Inconnu"}
        source={<BadgeSource cote="droite" source="estimation" detail={`Le salaire est estimé, le loyer est officiel. Carte des loyers 2025 du ministère du Logement : ${ville.loyer_t1t2?.toLocaleString("fr-FR")} €/m² charges comprises${ville.source_loyer === "departement" ? ", moyenne du département" : ""}, pour un studio de ${SURFACES.studio.m2} m². Les très petits logements se louent souvent un peu plus cher au m².`} />}
      >
        {loyer ? (
          <p className="text-[0.9375rem] text-encre-2">
            Comptez <b className="chiffres font-semibold text-encre">{euros(loyer)}</b> de loyer. {montant / loyer >= 3 ? "Vous passez la règle des 3 loyers demandée par la plupart des bailleurs." : "Sous 3 fois le loyer, un bailleur demandera souvent un garant."}
          </p>
        ) : <p className="text-[0.9375rem] text-encre-2">La carte des loyers ne couvre pas Mayotte.</p>}
      </Bloc>
    </div>
  );
}

