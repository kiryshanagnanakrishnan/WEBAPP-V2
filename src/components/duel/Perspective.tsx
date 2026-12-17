"use client";

import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { BadgeSource } from "@/components/ui/BadgeSource";
import { Verre } from "@/components/ui/Verre";
import { EVOLUTION, PROMOS_HAUSSE } from "@/lib/donnees";
import { salaireApres, salaireAuMois } from "@/lib/finance";
import { euros, taux } from "@/lib/format";
import { hausseReglee } from "@/lib/parcours";
import type { Parcours } from "@/types";

const COTES = ["a", "b"] as const;
const REPERES = [["À la sortie", 1], ["À 3 ans", 36], ["À 5 ans", 60], ["À 10 ans", 120]] as const;
const dizaine = (v: number) => Math.round(v / 10) * 10;

/** Ce que l'on sait, en une phrase, de la progression d'un parcours. */
function explication(p: Parcours) {
  const { premiere, ensuite, avance } = p.evolution ?? EVOLUTION;
  const suite = `, puis ${taux(ensuite)} par an${hausseReglee(p) ? ", selon votre réglage" : ""}`;
  const debut = `${taux(premiere)} la première année`;
  if (avance === null) return `${debut}${suite}. C'est la moyenne nationale : aucune mesure propre à ce parcours.`;
  const points = Math.abs(avance * 100).toLocaleString("fr-FR", { maximumFractionDigits: 1 });
  const position = Math.abs(avance) < 0.0015 ? "comme les établissements du même type" : `${points} point${Math.abs(avance) >= 0.0195 ? "s" : ""} de ${avance > 0 ? "plus" : "moins"} que les établissements du même type`;
  return `${debut}, ${position}${suite}.`;
}

/** Le salaire mois par mois pendant 10 ans : l'écart de progression entre deux écoles se lit ici. */
export function Perspective({ a, b }: { a: Parcours; b: Parcours }) {
  const p = { a, b };
  const points = Array.from({ length: 11 }, (_, an) => ({ an, a: dizaine(salaireApres(a, Math.min(9, an))), b: dizaine(salaireApres(b, Math.min(9, an))) }));
  const valeurs = points.flatMap((x) => [x.a, x.b]);
  const bas = Math.floor((Math.min(...valeurs) - 150) / 500) * 500, haut = Math.ceil((Math.max(...valeurs) + 50) / 500) * 500;
  const pas = haut - bas > 3000 ? 1000 : 500;
  const [avant, apres] = [1, 120].map((m) => dizaine(salaireAuMois(a, m)) - dizaine(salaireAuMois(b, m)));
  const devant = (e: number) => (e > 0 ? "A" : "B");
  const resume = avant === 0 && apres === 0
    ? "Les deux salaires avancent ensemble."
    : avant !== 0 && apres !== 0 && Math.sign(avant) !== Math.sign(apres)
      ? `Le parcours ${devant(avant)} démarre devant, mais c'est le parcours ${devant(apres)} qui gagne ${euros(Math.abs(apres))} de plus par mois à 10 ans.`
      : apres === 0 ? `Les ${euros(Math.abs(avant))} d'avance du parcours ${devant(avant)} disparaissent en 10 ans.`
        : `Le parcours ${devant(apres)} gagne ${euros(Math.abs(avant))} de plus par mois à la sortie, et ${euros(Math.abs(apres))} de plus à 10 ans.`;

  return (
    <section className="mt-16" aria-labelledby="titre-perspective">
      <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
        <div>
          <h2 id="titre-perspective" className="text-3xl">Où en sera le salaire dans 10 ans</h2>
          <p className="chiffres mt-2 max-w-[62ch] text-encre-2">{resume}</p>
        </div>
        <BadgeSource
          cote="droite" source="ajuste"
          detail={`La première hausse est mesurée par InserSup entre 12-18 mois et 24-30 mois, promotions ${PROMOS_HAUSSE.join(" et ")}. Le rythme suivant vient de l'enquête Génération 2017 du Céreq. Montants hors inflation.`}
        />
      </div>

      <ul className="mt-5 grid gap-x-10 gap-y-3 text-[0.9375rem] md:grid-cols-2">
        {COTES.map((c) => (
          <li key={c} className="flex gap-3">
            <span className="mt-2.5 h-[3px] w-5 shrink-0 rounded-full" style={{ background: `var(--${c})` }} />
            <span><b className="font-semibold">{c.toUpperCase()} : {p[c].intitule}</b><span className="chiffres block text-[0.875rem] text-pretty text-encre-2">{explication(p[c])}</span></span>
          </li>
        ))}
      </ul>

      <div className="mt-6 grid items-center gap-x-12 gap-y-6 lg:grid-cols-[minmax(0,1fr)_25rem]">
        <div className="-ml-2 h-[17rem] sm:h-[20rem]">
          <ResponsiveContainer width="100%" height="100%" initialDimension={{ width: 600, height: 300 }}>
            <LineChart data={points} margin={{ top: 12, right: 18, bottom: 4, left: 4 }}>
              <CartesianGrid vertical={false} stroke="var(--ligne)" />
              <XAxis
                dataKey="an" type="number" domain={[0, 10]} ticks={[0, 2, 4, 6, 8, 10]} tickLine={false} axisLine={{ stroke: "var(--ligne)" }}
                tick={{ fill: "var(--encre-3)", fontSize: 13 }} tickMargin={8} tickFormatter={(n: number) => (n === 0 ? "Sortie" : `+${n} ans`)}
              />
              <YAxis
                width={64} domain={[bas, haut]} ticks={Array.from({ length: Math.floor((haut - bas) / pas) + 1 }, (_, i) => bas + i * pas)} tickLine={false} axisLine={false}
                tick={{ fill: "var(--encre-3)", fontSize: 13 }} tickFormatter={(v: number) => euros(v)}
              />
              <Tooltip
                cursor={{ stroke: "var(--encre)", strokeWidth: 1 }} isAnimationActive={false}
                content={({ active, payload }) => {
                  const pt = payload?.[0]?.payload as (typeof points)[number] | undefined;
                  if (!active || !pt) return null;
                  return (
                    <div className="chiffres relative isolate rounded-2xl px-4 py-3 text-[0.9375rem]">
                      <Verre classe="verre-dense" />
                      <p className="text-[0.8125rem] text-encre-3">{pt.an === 0 ? "Première année d'emploi" : pt.an === 10 ? "10 ans après le diplôme" : `Après ${pt.an} an${pt.an > 1 ? "s" : ""} d'emploi`}</p>
                      {COTES.map((c) => (
                        <p key={c} className="mt-1 flex items-center gap-2"><span className="h-[3px] w-3.5 rounded-full" style={{ background: `var(--${c})` }} /><b className="font-semibold">{euros(pt[c])}</b><span className="text-encre-3">{c.toUpperCase()}</span></p>
                      ))}
                    </div>
                  );
                }}
              />
              {COTES.map((c) => (
                <Line key={c} type="stepAfter" dataKey={c} stroke={`var(--${c})`} strokeWidth={3} strokeLinejoin="round" dot={false} activeDot={{ r: 5, stroke: "var(--fond)", strokeWidth: 2 }} animationDuration={700} />
              ))}
            </LineChart>
          </ResponsiveContainer>
        </div>

        <table className="chiffres w-full text-right text-[0.9375rem]">
          <caption className="sr-only">Salaire net mensuel estimé selon le temps passé depuis le diplôme</caption>
          <thead><tr className="border-b border-ligne text-[0.875rem] text-encre-3"><th className="py-2 text-left font-medium">Net par mois</th><th className="py-2 font-medium">A</th><th className="py-2 font-medium">B</th><th className="py-2 font-medium">Écart</th></tr></thead>
          <tbody>
            {REPERES.map(([nom, mois]) => {
              const [va, vb] = COTES.map((c) => dizaine(salaireAuMois(p[c], mois)));
              return <tr key={nom} className="border-b border-ligne"><th scope="row" className="py-2.5 text-left font-normal">{nom}</th><td>{euros(va)}</td><td>{euros(vb)}</td><td className="font-semibold">{euros(Math.abs(va - vb))}</td></tr>;
            })}
          </tbody>
        </table>
      </div>
      <p className="mt-5 max-w-[75ch] text-[0.875rem] text-encre-3">
        Aucune source publique ne suit les salaires école par école au-delà de 30 mois. On garde donc l&apos;avance mesurée, sans supposer qu&apos;elle continue de grandir&nbsp;: une très grande école peut faire mieux. Le réglage «&nbsp;Salaire à 10 ans&nbsp;» permet de tester votre propre hypothèse.
      </p>
    </section>
  );
}
