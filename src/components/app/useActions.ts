"use client";

import { vibrer } from "@/components/ui/mouvement";
import { dessinerCarte } from "@/lib/carte";
import { versMarkdown } from "@/lib/export";
import { simulations } from "@/lib/stockage";
import { useAvis } from "./Avis";
import { useApp } from "./etat";
import { useSynthese } from "./useSynthese";

export function useActions() {
  const { etat, lienPartage } = useApp();
  const synthese = useSynthese();
  const annoncer = useAvis();

  const sauvegarder = () => {
    const { metier, ville, a, b, budget, competences } = etat;
    if (!metier || !ville || !a || !b) return;
    const ok = simulations.ajouter({ id: crypto.randomUUID(), creeLe: new Date().toISOString(), metierId: metier.id, ville, a, b, budget, competences });
    vibrer(12);
    annoncer(ok ? "Scénario sauvegardé sur cet appareil." : "Votre navigateur refuse l'enregistrement. Le scénario disparaîtra à la fermeture.");
  };

  const partager = async () => {
    try {
      await navigator.clipboard.writeText(lienPartage());
      annoncer("Lien copié. Il contient vos réglages, sans donnée personnelle.");
    } catch {
      annoncer("Copie bloquée par le navigateur. Utilisez l'export Markdown.");
    }
  };

  const telecharger = (contenu: Blob, extension: string) => {
    const url = URL.createObjectURL(contenu);
    Object.assign(document.createElement("a"), { href: url, download: `bascule-${synthese!.metier.id}-${synthese!.ville.insee}.${extension}` }).click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  /** Sur mobile, ouvre la feuille de partage du téléphone. Ailleurs, télécharge l'image. */
  const partagerImage = async () => {
    if (!synthese) return;
    const image = await dessinerCarte(synthese);
    if (!image) { annoncer("Votre navigateur n'a pas pu créer l'image."); return; }
    const fichier = new File([image], "bascule.png", { type: "image/png" });
    if (matchMedia("(pointer: coarse)").matches && navigator.canShare?.({ files: [fichier] })) {
      try { await navigator.share({ files: [fichier], title: synthese.verdict.titre }); } catch { /* partage annulé par la personne */ }
      return;
    }
    telecharger(image, "png");
    annoncer("Image téléchargée.");
  };

  const telechargerMarkdown = () => {
    if (!synthese) return;
    telecharger(new Blob([versMarkdown(synthese)], { type: "text/markdown;charset=utf-8" }), "md");
    annoncer("Synthèse Markdown téléchargée.");
  };

  return { sauvegarder, partager, partagerImage, telechargerMarkdown };
}
