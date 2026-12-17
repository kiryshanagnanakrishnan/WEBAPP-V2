"use client";

import { useReducedMotion } from "motion/react";
import { useEffect, useRef } from "react";
import { Globe, type Cadre } from "@/components/globe/moteur";
import type { Ville } from "@/types";

/** Petite carte : l'arc se trace vers la ville survolée ou choisie. */
export default function CarteAlternatives({ depart, villes, visee }: { depart: Ville; villes: Ville[]; visee: Ville | null }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const globe = useRef<Globe | null>(null);
  const cadre = useRef<Cadre | null>(null);
  const reduit = useReducedMotion() ?? false;

  useEffect(() => {
    const el = canvas.current!;
    const g = new Globe(el, reduit);
    g.rotation = false;
    globe.current = g;
    const obs = new ResizeObserver(([e]) => {
      const { width: l, height: h } = e.contentRect;
      g.dimensionner(l, h);
      cadre.current = { centre: [2.4, 46.5], echelle: Math.min(l, h) / 0.185, x: l / 2, y: h / 2 };
      g.placer(cadre.current);
    });
    obs.observe(el);
    // La carte ne tourne que lorsqu'elle est à l'écran.
    const vue = new IntersectionObserver(([e]) => { g.arreter(); if (e.isIntersecting) g.demarrer(); });
    vue.observe(el);
    return () => { obs.disconnect(); vue.disconnect(); g.arreter(); };
  }, [reduit]);

  useEffect(() => {
    const g = globe.current;
    if (!g) return;
    g.marqueurs = [depart, ...villes].map((v) => ({ id: v.insee, nom: v.nom, lon: v.lon, lat: v.lat, valeur: v.insee === depart.insee ? 0.2 : 1, rayon: 7, etiquette: true }));
    g.choisi = depart.insee;
    g.survol = visee?.insee ?? null;
    g.trajet = visee ? { de: [depart.lon, depart.lat], vers: [visee.lon, visee.lat] } : null;
    if (visee && cadre.current) g.aller(cadre.current, 700);
  }, [depart, villes, visee]);

  return <canvas ref={canvas} aria-hidden className="size-full rounded-[1.1rem] font-sans" />;
}
