"use client";

import { motion } from "motion/react";
import { useMemo } from "react";
import { pose } from "@/components/ui/mouvement";
import { Nombre } from "@/components/ui/Nombre";
import { imprevus, type Duel } from "@/lib/finance";
import { duree, eurosSignes } from "@/lib/format";
import type { Parcours } from "@/types";
import { sansSalaire } from "./verdict";

/** Le verdict tient-il si la sortie d'école se passe mal ? Une frise par imprévu, même échelle. */
export function Imprevus({ a, b, resultat }: { a: Parcours; b: Parcours; resultat: Duel }) {
  const { cher, moisApresDiplome, moisRepere, statut, ecartFinal } = resultat.verdict;
  const recul = resultat.horizon - moisRepere;
  const [p, rival] = cher === "a" ? [a, b] : [b, a];
  const liste = useMemo(() => imprevus(p, rival), [p, rival]);
  const reference = { id: "prevu", titre: "Tout se passe comme prévu", detail: "vos réglages actuels", bascule: statut === "jamais" ? null : Math.max(0, moisApresDiplome ?? 0), ecart: ecartFinal };
  const tient = liste.filter((i) => i.bascule !== null).length;

  return (
    <section className="mt-16" aria-labelledby="titre-imprevus">
      <h2 id="titre-imprevus" className="text-3xl">Et si ça se passe moins bien</h2>
      <p className="mt-2 max-w-[62ch] text-encre-2">
        {sansSalaire(p)
          ? "Cette école n'a pas de salaire publié. Ces calculs lui prêtent celui du public : entrez le vrai dans les réglages pour qu'ils aient un sens."
          : statut === "jamais"
          ? `Chaque imprévu touche les deux parcours. Le ${cher.toUpperCase()} n'est déjà pas rentable en ${duree(recul)} sans accident.`
          : tient === liste.length
            ? `Chaque imprévu touche les deux parcours. Le ${cher.toUpperCase()} reste rentable dans tous ces cas.`
            : `Chaque imprévu touche les deux parcours. Cela peut suffire à rendre le ${cher.toUpperCase()} perdant sur ${duree(recul)}.`}
      </p>
      <ol className="mt-6">
        {[reference, ...liste].map((i, rang) => (
          <li key={i.id} className="grid grid-cols-[1fr_auto] items-center gap-x-6 gap-y-2.5 border-b border-ligne py-4 md:grid-cols-[17rem_1fr_11rem]">
            <div><p className="font-semibold">{i.titre}</p><p className="text-[0.875rem] text-encre-3">{i.detail}</p></div>
            <div className="relative h-2.5 max-md:col-span-2 max-md:row-start-2" aria-hidden>
              <span className="absolute inset-0 rounded-full bg-creux" />
              {i.bascule !== null && (
                <>
                  <motion.span
                    className="absolute inset-y-0 right-0 rounded-full" style={{ background: `var(--${cher})` }}
                    initial={{ left: "100%" }} whileInView={{ left: `${Math.min(99, (i.bascule / recul) * 100)}%` }} viewport={{ once: true }} transition={{ ...pose, delay: rang * 0.08 }}
                  />
                </>
              )}
            </div>
            <div className="text-right">
              <p className="chiffres font-semibold">{i.bascule === null ? `Pas en ${duree(recul)}` : i.bascule === 0 ? "Dès le diplôme" : duree(i.bascule)}</p>
              <p className="text-[0.875rem] text-encre-3"><Nombre valeur={i.ecart} format={eurosSignes} /> à {duree(recul)}</p>
            </div>
          </li>
        ))}
      </ol>
      <p className="mt-3 text-[0.875rem] text-encre-3">
        La couleur marque la période où le parcours {cher.toUpperCase()} est devant, du diplôme à {duree(recul)} après.
      </p>
    </section>
  );
}
