"use client";

import { useEffect, useId, useRef, useState } from "react";

interface Forme { l: number; h: number; carte: string }

const cartes = new Map<string, string>();

/**
 * Carte de déplacement d'une lentille : neutre au centre, elle courbe l'image dans la bordure.
 * Rouge = décalage horizontal, vert = vertical, 128 = aucun.
 */
function carteLentille(l: number, h: number, rayon: number, bord: number): string {
  const cle = `${l}x${h}x${rayon}x${bord}`;
  const connue = cartes.get(cle);
  if (connue) return connue;
  const c = Object.assign(document.createElement("canvas"), { width: l, height: h });
  const ctx = c.getContext("2d")!;
  const image = ctx.createImageData(l, h);
  const [cx, cy] = [l / 2 - rayon, h / 2 - rayon];
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < l; x++) {
      const px = x + 0.5 - l / 2, py = y + 0.5 - h / 2;
      const qx = Math.abs(px) - cx, qy = Math.abs(py) - cy;
      const [ex, ey] = [Math.max(qx, 0), Math.max(qy, 0)];
      const coin = Math.hypot(ex, ey);
      const profondeur = rayon - coin - Math.min(Math.max(qx, qy), 0); // distance au bord, vers l'intérieur
      const t = Math.max(0, 1 - Math.max(0, profondeur) / bord);
      const force = t * t;
      const [nx, ny] = coin > 0 ? [(ex / coin) * Math.sign(px), (ey / coin) * Math.sign(py)] : qx > qy ? [Math.sign(px), 0] : [0, Math.sign(py)];
      const i = (y * l + x) * 4;
      image.data[i] = 128 - nx * force * 127;
      image.data[i + 1] = 128 - ny * force * 127;
      image.data[i + 2] = 128;
      image.data[i + 3] = 255;
    }
  }
  ctx.putImageData(image, 0, 0);
  const url = c.toDataURL();
  if (cartes.size > 60) cartes.clear();
  cartes.set(cle, url);
  return url;
}

/**
 * Couche de verre à poser dans un parent `relative isolate` arrondi. Chrome et Edge réfractent vraiment
 * le décor sur les bords ; Safari et Firefox gardent le flou et les reflets.
 */
export function Verre({ force = 28, bord = 18, flou = 10, classe = "" }: { force?: number; bord?: number; flou?: number; classe?: string }) {
  const id = `v${useId().replace(/[^a-zA-Z0-9]/g, "")}`;
  const ref = useRef<HTMLSpanElement>(null);
  const [forme, setForme] = useState<Forme | null>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el || !("userAgentData" in navigator) || matchMedia("(prefers-reduced-transparency: reduce)").matches) return;
    let attente = 0;
    const mesure = () => {
      const [l, h] = [el.offsetWidth, el.offsetHeight];
      if (l < 8 || h < 8) return;
      const rayon = Math.min(parseFloat(getComputedStyle(el).borderTopLeftRadius) || 0, l / 2, h / 2);
      setForme({ l, h, carte: carteLentille(l, h, rayon, Math.min(bord, h / 2)) });
    };
    // Pendant une animation de taille, on attend la taille finale plutôt que de recalculer chaque image.
    const obs = new ResizeObserver(() => { clearTimeout(attente); attente = window.setTimeout(mesure, 60); });
    obs.observe(el);
    return () => { clearTimeout(attente); obs.disconnect(); };
  }, [bord]);

  // Flouter avant de réfracter : dans l'ordre inverse, Chrome laisse le texte lisible à travers le verre.
  const filtre = `blur(${flou}px)${forme ? ` url(#${id})` : ""} saturate(1.8)`;
  return (
    <>
      <span ref={ref} aria-hidden className={`verre pointer-events-none absolute inset-0 -z-10 rounded-[inherit] ${classe}`} style={{ backdropFilter: filtre, WebkitBackdropFilter: filtre }} />
      {forme && (
        <svg aria-hidden width="0" height="0" className="pointer-events-none absolute">
          <filter id={id} x="0" y="0" width={forme.l} height={forme.h} filterUnits="userSpaceOnUse" primitiveUnits="userSpaceOnUse" colorInterpolationFilters="sRGB">
            <feImage href={forme.carte} x="0" y="0" width={forme.l} height={forme.h} preserveAspectRatio="none" result="carte" />
            <feDisplacementMap in="SourceGraphic" in2="carte" scale={force * 2} xChannelSelector="R" yChannelSelector="G" />
          </filter>
        </svg>
      )}
    </>
  );
}
