"use client";

import { motion } from "motion/react";
import { useId, type ReactNode } from "react";
import { ressort } from "./mouvement";

/** Choix exclusif dont le fond glisse vers l'option active. */
export function Segments<T extends string>({ label, options, valeur, onChange, plein }: {
  label: string; options: { valeur: T; contenu: ReactNode }[]; valeur: T; onChange: (v: T) => void; plein?: boolean;
}) {
  const id = useId();
  return (
    <div role="radiogroup" aria-label={label} className={`${plein ? "flex" : "inline-flex"} rounded-full bg-voile p-[3px]`}>
      {options.map((o) => {
        const actif = o.valeur === valeur;
        return (
          <label key={o.valeur} className={`relative flex min-h-9 cursor-pointer items-center justify-center gap-1.5 rounded-full px-3.5 text-[0.9375rem] font-medium whitespace-nowrap transition-colors duration-200 ease-vif has-focus-visible:outline-2 has-focus-visible:outline-a ${plein ? "flex-1" : ""} ${actif ? "text-encre" : "text-encre-2 hover:text-encre"}`}>
            <input type="radio" className="sr-only" name={id} checked={actif} onChange={() => onChange(o.valeur)} />
            {actif && <motion.span layoutId={id} transition={ressort} className="absolute inset-0 rounded-full bg-pouce shadow-[0_0_0_0.5px_rgb(0_0_0/0.05),0_3px_10px_rgb(0_0_0/0.12)]" />}
            <span className="relative inline-flex items-center gap-1.5">{o.contenu}</span>
          </label>
        );
      })}
    </div>
  );
}
