"use client";

import { motion, useReducedMotion } from "motion/react";
import type { ResteAVivre } from "@/lib/budget";
import { euros } from "@/lib/format";

type Poste = "loyer" | "charges" | "pret" | "reste";
const POSTES: { cle: Poste; label: string; fond: string; texte: string }[] = [
  { cle: "loyer", label: "Loyer", fond: "var(--jour-loyer)", texte: "var(--encre)" },
  { cle: "charges", label: "Charges fixes", fond: "var(--jour-charges)", texte: "var(--encre)" },
  { cle: "pret", label: "Prêt étudiant", fond: "var(--jour-pret)", texte: "var(--encre)" },
  { cle: "reste", label: "À vous", fond: "var(--jour-reste)", texte: "var(--jour-reste-texte)" },
];

/** Répartit 30 jours au prorata des dépenses, au plus fort reste, pour que le total tombe juste. */
export function joursParPoste(r: ResteAVivre): Record<Poste, number> {
  const valeurs: Record<Poste, number> = { loyer: r.loyer, charges: r.charges, pret: r.pret, reste: Math.max(0, r.reste) };
  const total = Math.max(r.salaire, r.loyer + r.charges + r.pret);
  const cles = Object.keys(valeurs) as Poste[];
  const exact = cles.map((k) => (valeurs[k] / total) * 30);
  const jours = exact.map(Math.floor);
  let manque = 30 - jours.reduce((s, j) => s + j, 0);
  for (const i of [...exact.keys()].sort((x, y) => (exact[y] % 1) - (exact[x] % 1))) {
    if (manque-- <= 0) break;
    jours[i]++;
  }
  return Object.fromEntries(cles.map((k, i) => [k, jours[i]])) as Record<Poste, number>;
}

/** Le salaire découpé en jours : on voit pour qui l'on travaille, et jusqu'à quand. */
export function MoisEnJours({ r }: { r: ResteAVivre }) {
  const reduit = useReducedMotion();
  const jours = joursParPoste(r);
  const suite = POSTES.flatMap((p) => Array<(typeof POSTES)[number]>(jours[p.cle]).fill(p));
  const contraint = 30 - jours.reste;
  return (
    <div>
      <p className="max-w-[46ch] text-[1.0625rem] text-encre-2">
        {jours.reste > 0
          ? <>Jusqu&apos;au <b className="font-semibold text-encre">{contraint} du mois</b>, votre salaire paie le logement et les charges. Les <b className="font-semibold text-encre">{jours.reste} jours</b> suivants sont pour vous, courses comprises.</>
          : <>Le mois entier part dans les dépenses fixes, et il manque <b className="font-semibold text-encre">{euros(Math.abs(r.reste))}</b>.</>}
      </p>
      <div className="mt-5 grid grid-cols-6 gap-1.5 sm:grid-cols-10 sm:gap-2" role="img" aria-label={POSTES.filter((p) => jours[p.cle]).map((p) => `${p.label} : ${jours[p.cle]} jours`).join(", ")}>
        {suite.map((p, i) => (
          <motion.span
            key={i} className="chiffres grid aspect-square place-items-center rounded-xl text-[0.9375rem] font-semibold sm:rounded-2xl"
            initial={reduit ? false : { opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1, backgroundColor: p.fond, color: p.texte }}
            transition={{ duration: 0.3, delay: reduit ? 0 : i * 0.016, ease: [0.22, 1, 0.36, 1] }}
          >{i + 1}</motion.span>
        ))}
      </div>
      <ul className="mt-5 grid gap-x-8 gap-y-2 sm:grid-cols-2">
        {POSTES.map((p) => {
          const v = p.cle === "reste" ? r.reste : r[p.cle];
          if (p.cle === "pret" && !v) return null;
          return (
            <li key={p.cle} className="chiffres flex items-center gap-2.5 text-[0.9375rem]">
              <span className="size-3.5 rounded-full" style={{ background: p.fond }} />
              <span className="flex-1 text-encre-2">{p.label}</span><b className="font-semibold">{euros(v)}</b>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
