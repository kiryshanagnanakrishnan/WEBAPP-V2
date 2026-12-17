"use client";

import { useState } from "react";
import { CartesianGrid, Line, LineChart, ReferenceArea, ReferenceDot, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Verre } from "@/components/ui/Verre";
import { nommerMois, zoneBascule, type Duel, type Place } from "@/lib/finance";
import { duree, euros, eurosCompacts } from "@/lib/format";

/** Pas rond (1, 2, 2,5 ou 5 × 10ⁿ) pour des graduations faciles à lire. */
function graduations(min: number, max: number, voulu = 5) {
  const brut = (max - min) / voulu;
  const p = 10 ** Math.floor(Math.log10(brut || 1));
  const pas = [1, 2, 2.5, 5, 10].map((k) => k * p).find((x) => x >= brut)!;
  const [bas, haut] = [Math.floor(min / pas), Math.ceil(max / pas)];
  return Array.from({ length: haut - bas + 1 }, (_, i) => (bas + i) * pas);
}

interface Point { mois: number; a: number; b: number }

/** Les deux courbes superposées sur un seul axe : c'est ici que se lit le croisement. */
export function GraphiqueRoi({ resultat, places, noms, mois, onMois }: { resultat: Duel; places: Place[] | null; noms: { a: string; b: string }; mois: number; onMois: (m: number) => void }) {
  const [tableau, setTableau] = useState(false);
  const { a, b, horizon, verdict } = resultat;
  const points: Point[] = a.cumul.map((v, m) => ({ mois: m, a: Math.round(v), b: Math.round(b.cumul[m]) }));
  const zone = places && zoneBascule(places, resultat);
  const an = (m: number) => Math.max(0, Math.round((m - verdict.moisRepere) / 12));
  const etiquette = !zone ? "" : an(zone[0]) === an(zone[1]) ? `Bascule vers ${an(zone[0])} ans` : places!.some((p) => p.mois === null || p.mois + verdict.moisRepere > horizon) ? `Bascule au plus tôt à ${an(zone[0])} ans` : `Bascule entre ${an(zone[0])} et ${an(zone[1])} ans`;
  const annees = Array.from({ length: horizon / 12 + 1 }, (_, i) => i * 12);
  const echelle = graduations(Math.min(0, ...a.cumul, ...b.cumul), Math.max(...a.cumul, ...b.cumul));
  const libelle = (m: number) => {
    const { diplome, annees: an } = nommerMois(resultat, m);
    return diplome ?? (an < 0 ? `${duree(m)} après le début` : `${duree(an * 12)} après le diplôme`);
  };
  const repere = (m: number) => {
    const { diplome, annees: an } = nommerMois(resultat, m);
    return diplome ?? (an > 0 && an % 2 === 0 ? `+${an} ans` : null);
  };

  return (
    <section className="mt-16" aria-labelledby="titre-courbe">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 id="titre-courbe" className="text-3xl">Le croisement des courbes</h2>
          <p className="mt-2 max-w-[60ch] text-encre-2">Revenu net cumulé, frais d&apos;études et intérêts déduits. Avant impôt, sans compter le coût de la vie.</p>
        </div>
        <button className="bouton bouton-contour" aria-pressed={tableau} onClick={() => setTableau((t) => !t)}>{tableau ? "Voir le graphique" : "Voir en tableau"}</button>
      </div>

      <ul className="mt-5 flex flex-wrap gap-x-6 gap-y-1 text-[0.9375rem]">
        {(["a", "b"] as const).map((c) => (
          <li key={c} className="flex items-center gap-2"><span className="h-[3px] w-5 rounded-full" style={{ background: `var(--${c})` }} />{c.toUpperCase()} : {noms[c]}</li>
        ))}
      </ul>

      {tableau ? (
        <div className="mt-5 overflow-x-auto">
          <table className="chiffres w-full min-w-[30rem] text-right text-[0.9375rem]">
            <thead><tr className="border-b border-ligne text-encre-3"><th className="py-2 text-left font-medium">Moment</th><th className="py-2 font-medium">Parcours A</th><th className="py-2 font-medium">Parcours B</th><th className="py-2 font-medium">Écart A − B</th></tr></thead>
            <tbody>
              {annees.map((m) => (
                <tr key={m} className="border-b border-ligne"><td className="py-2.5 text-left">{m === 0 ? "Début des études" : libelle(m)}</td><td>{euros(a.cumul[m])}</td><td>{euros(b.cumul[m])}</td><td className="font-semibold">{euros(a.cumul[m] - b.cumul[m])}</td></tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="mt-5 -ml-2 h-[22rem] sm:h-[26rem]">
          <ResponsiveContainer width="100%" height="100%" initialDimension={{ width: 600, height: 380 }}>
            <LineChart
              data={points} margin={{ top: 28, right: 14, bottom: 4, left: 4 }}
              onClick={(e) => { if (e?.activeLabel !== undefined) onMois(Number(e.activeLabel)); }}
            >
              <CartesianGrid vertical={false} stroke="var(--ligne)" />
              <XAxis
                dataKey="mois" type="number" domain={[0, horizon]} ticks={annees.filter((m) => m === 0 || repere(m))} tickLine={false} axisLine={{ stroke: "var(--ligne)" }}
                tick={{ fill: "var(--encre-3)", fontSize: 13 }} tickMargin={8} tickFormatter={(m: number) => (m === 0 ? "Début" : repere(m) ?? "")}
              />
              <YAxis width={64} domain={[echelle[0], echelle.at(-1)!]} ticks={echelle} tickLine={false} axisLine={false} tick={{ fill: "var(--encre-3)", fontSize: 13 }} tickFormatter={(v: number) => eurosCompacts(v)} />
              {zone && (
                <ReferenceArea
                  x1={zone[0]} x2={zone[1]} fill={`var(--${verdict.cher})`} fillOpacity={0.16} strokeOpacity={0}
                  label={({ viewBox }: { viewBox?: { x?: number; y?: number; width?: number } }) => (
                    <text x={(viewBox?.x ?? 0) + (zone[1] / horizon > 0.7 ? viewBox?.width ?? 0 : 0)} y={(viewBox?.y ?? 0) - 10} textAnchor={zone[1] / horizon > 0.7 ? "end" : "start"} fill="var(--encre-2)" fontSize={13} fontWeight={600}>{etiquette}</text>
                  )}
                />
              )}
              <ReferenceLine y={0} stroke="var(--encre-3)" />
              <ReferenceLine x={mois} stroke="var(--encre-3)" strokeWidth={1} />
              <Tooltip
                cursor={{ stroke: "var(--encre)", strokeWidth: 1 }} isAnimationActive={false}
                content={({ active, payload }) => {
                  const pt = payload?.[0]?.payload as Point | undefined;
                  if (!active || !pt) return null;
                  return (
                    <div className="chiffres relative isolate rounded-2xl px-4 py-3 text-[0.9375rem]">
                      <Verre classe="verre-dense" />
                      <p className="text-[0.8125rem] text-encre-3">{libelle(pt.mois)}</p>
                      {(["a", "b"] as const).map((c) => (
                        <p key={c} className="mt-1 flex items-center gap-2"><span className="h-[3px] w-3.5 rounded-full" style={{ background: `var(--${c})` }} /><b className="font-semibold">{euros(pt[c])}</b><span className="text-encre-3">{c.toUpperCase()}</span></p>
                      ))}
                    </div>
                  );
                }}
              />
              <Line dataKey="a" stroke="var(--a)" strokeWidth={3} dot={false} activeDot={{ r: 5, stroke: "var(--fond)", strokeWidth: 2 }} animationDuration={700} />
              <Line dataKey="b" stroke="var(--b)" strokeWidth={3} dot={false} activeDot={{ r: 5, stroke: "var(--fond)", strokeWidth: 2 }} animationDuration={700} />
              {verdict.moisBascule !== null && (
                <ReferenceDot
                  x={verdict.moisBascule} y={points[verdict.moisBascule].a} r={8} fill="var(--carte)" stroke="var(--encre)" strokeWidth={2.5}
                  label={({ viewBox }: { viewBox?: { x?: number; y?: number; width?: number } }) => (
                    <text x={(viewBox?.x ?? 0) + (viewBox?.width ?? 0) / 2} y={(viewBox?.y ?? 0) - 12} textAnchor={verdict.moisBascule! / horizon > 0.85 ? "end" : "middle"} fill="var(--encre)" fontSize={14} fontWeight={600}>Bascule</text>
                  )}
                />
              )}
            </LineChart>
          </ResponsiveContainer>
        </div>
      )}
    </section>
  );
}
