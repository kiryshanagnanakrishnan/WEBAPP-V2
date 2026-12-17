"use client";

import { SURFACES, chargesFixes } from "@/lib/budget";
import { PROMOS } from "@/lib/donnees";
import { salaireDixAns } from "@/lib/finance";
import { deVille, euros, eurosSignes } from "@/lib/format";
import { useSynthese } from "./useSynthese";

/** Une page A4, visible uniquement à l'impression. */
export function FeuilleImprimable() {
  const s = useSynthese();
  if (!s) return null;
  const { resultat: r, reste } = s;
  const W = 640, H = 200;
  const tous = [...r.a.cumul, ...r.b.cumul];
  const [min, max] = [Math.min(0, ...tous), Math.max(...tous)];
  const ligne = (c: number[]) => c.map((v, i) => `${i ? "L" : "M"}${((i / r.horizon) * W).toFixed(1)},${(H - ((v - min) / (max - min)) * H).toFixed(1)}`).join("");
  return (
    <div className="feuille-imprimable">
      <p style={{ fontWeight: 600 }}>Bascule · {new Date().toLocaleDateString("fr-FR")}</p>
      <h1 style={{ fontSize: "22pt", marginTop: 4 }}>{s.metier.titre} {deVille(s.ville.nom)}</h1>
      <p style={{ marginTop: 8 }}><b>{s.verdict.titre}.</b> {s.verdict.detail}</p>
      <svg viewBox={`-2 -6 ${W + 4} ${H + 12}`} style={{ width: "100%", marginTop: 14 }} aria-hidden>
        <path d={ligne(r.a.cumul)} fill="none" stroke="#0071e3" strokeWidth="2.5" />
        <path d={ligne(r.b.cumul)} fill="none" stroke="#f56300" strokeWidth="2.5" strokeDasharray="8 4" />
      </svg>
      <table style={{ width: "100%", marginTop: 10, textAlign: "left" }}>
        <thead><tr><th>Parcours</th><th>Coût total</th><th>Salaire de sortie</th><th>À 10 ans (estimé)</th><th>Cumul final</th></tr></thead>
        <tbody>
          {(["a", "b"] as const).map((c) => (
            <tr key={c}><td>{c.toUpperCase()} ({c === "a" ? "bleu" : "orange, pointillé"}) : {s[c].intitule}</td><td>{euros(r[c].coutTotal)}</td><td>{euros(s[c].salaireSortie)}</td><td>{euros(Math.round(salaireDixAns(s[c]) / 10) * 10)}</td><td>{euros(r[c].cumul[r.horizon])}</td></tr>
          ))}
        </tbody>
      </table>
      {reste && <p style={{ marginTop: 14 }}><b>Budget mensuel :</b> {euros(reste.salaire)} de salaire − {euros(reste.loyer)} de loyer ({SURFACES[s.budget.logement].label}) − {euros(chargesFixes(s.budget))} de charges{reste.pret ? ` − ${euros(reste.pret)} de prêt` : ""} = <b>{euros(reste.reste)} de reste à vivre</b> ({reste.viabilite}).</p>}
      {s.alternatives.length > 0 && <p style={{ marginTop: 6 }}><b>Villes plus favorables :</b> {s.alternatives.map((x) => `${x.ville.nom} (${eurosSignes(x.gain)})`).join(", ")}.</p>}
      <p style={{ marginTop: 14 }}><b>Prochaines étapes</b></p>
      <ul>{s.etapes.map((e) => <li key={e}>☐ {e}</li>)}</ul>
      <p style={{ marginTop: 14, fontSize: "8.5pt" }}>Sources : InserSup (promotion {PROMOS.salaires}, 18 mois), INSEE 2024, Carte des loyers 2025, France Travail BMO 2026, Céreq Génération 2017. Montants nets avant impôt. Simulation indicative.</p>
    </div>
  );
}
