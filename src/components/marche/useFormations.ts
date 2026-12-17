"use client";

import { useEffect, useState } from "react";
import { VERSION_DONNEES } from "@/lib/donnees";
import type { RegimeInscription, ReponseFormations } from "@/types";

type Etat = { statut: "attente" } | { statut: "erreur" } | { statut: "ok"; donnees: ReponseFormations };

const memoire = new Map<string, ReponseFormations>();

export function useFormations(metierId: string, regime: RegimeInscription) {
  const cle = `${metierId}|${regime}|${VERSION_DONNEES}`;
  const [reponse, setReponse] = useState<{ cle: string; etat: Etat } | null>(null);
  const [essai, setEssai] = useState(0);

  useEffect(() => {
    if (memoire.has(cle)) return;
    const abandon = new AbortController();
    fetch(`/api/insersup?metier=${metierId}&regime=${regime}&v=${VERSION_DONNEES}`, { signal: abandon.signal })
      .then(async (r) => {
        if (!r.ok) throw new Error(String(r.status));
        const donnees = (await r.json()) as ReponseFormations;
        memoire.set(cle, donnees);
        setReponse({ cle, etat: { statut: "ok", donnees } });
      })
      .catch(() => { if (!abandon.signal.aborted) setReponse({ cle, etat: { statut: "erreur" } }); });
    return () => abandon.abort();
  }, [cle, metierId, regime, essai]);

  const connu = memoire.get(cle);
  const etat: Etat = connu ? { statut: "ok", donnees: connu } : reponse?.cle === cle ? reponse.etat : { statut: "attente" };
  return { etat, reessayer: () => { setReponse(null); setEssai((n) => n + 1); } };
}
