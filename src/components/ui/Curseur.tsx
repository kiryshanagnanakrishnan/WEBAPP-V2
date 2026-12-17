"use client";

import { useId, type ReactNode } from "react";

export function Curseur({ label, valeur, onChange, min, max, pas, format, teinte, aide }: {
  label: string; valeur: number; onChange: (v: number) => void; min: number; max: number; pas: number;
  format: (v: number) => string; teinte?: string; aide?: ReactNode;
}) {
  const id = useId();
  const borne = Math.min(max, Math.max(min, valeur));
  return (
    <div>
      <div className="flex items-center justify-between gap-3">
        <label htmlFor={id} className="text-[0.9375rem] text-encre-2">{label}</label>
        <output htmlFor={id} className="chiffres shrink-0 rounded-full bg-voile px-2.5 py-0.5 text-[0.9375rem] font-semibold whitespace-nowrap">{format(valeur)}</output>
      </div>
      <input
        id={id} type="range" className="curseur block" min={min} max={max} step={pas} value={borne}
        aria-valuetext={format(valeur)}
        onChange={(e) => onChange(Number(e.target.value))}
        style={{ "--part": `${max > min ? ((borne - min) / (max - min)) * 100 : 0}%`, ...(teinte ? { "--teinte": teinte } : {}) } as React.CSSProperties}
      />
      {aide && <div className="mt-1.5 text-[0.8125rem] text-encre-3">{aide}</div>}
    </div>
  );
}
