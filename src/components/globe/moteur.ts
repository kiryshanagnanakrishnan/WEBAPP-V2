import { geoDistance, geoInterpolate, geoOrthographic, geoPath, type GeoProjection } from "d3-geo";
import type { FeatureCollection } from "geojson";
import { feature } from "topojson-client";
import type { Topology } from "topojson-specification";
import carte from "@/data/globe-carte.json";
import { CERCLES, VILLES_MONDE, ZONES } from "./lieux";
import { Surface } from "./surface";

/**
 * Rendu du globe : la surface de la Terre en WebGL (surface.ts), la carte de France, les noms et les villes
 * en canvas 2D par-dessus. Une seule projection orthographique va du globe entier à la ville : changer
 * d'échelle suffit, le zoom n'a donc ni coupure ni changement de décor.
 */

export interface Marqueur {
  id: string; nom: string; lon: number; lat: number;
  /** 0 à 1, intensité du point */
  valeur: number;
  rayon: number;
  etiquette: boolean;
}

export interface Cadre {
  centre: [number, number];
  /** rayon du globe en pixels */
  echelle: number;
  /** position du centre du globe dans le canvas */
  x: number;
  y: number;
}

const t = carte as unknown as { departements: Topology; voisins: Topology };
const DEPARTEMENTS = feature(t.departements, t.departements.objects.d) as FeatureCollection;
const VOISINS = feature(t.voisins, t.voisins.objects.v) as FeatureCollection;

const doux = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x * x * (3 - 2 * x));
const entreDeux = (a: number, b: number, v: number) => doux((v - a) / (b - a));
const accelere = (x: number) => (x < 0.5 ? 4 * x ** 3 : 1 - (-2 * x + 2) ** 3 / 2);

/** Mer, terres et encres des deux thèmes, dans l'esprit d'un plan : le pays choisi ressort, le reste s'efface. */
const THEMES = {
  clair: { mer: [150, 207, 242], voisin: "#dcebc8", frontiere: "rgba(148, 112, 160, 0.45)", france: "#ffffff", trait: "rgba(60, 60, 67, 0.2)", encre: "#1d1d1f", halo: "rgba(255, 255, 255, 0.92)", ombre: "rgba(16, 66, 110, 0.28)" },
  sombre: { mer: [16, 50, 84], voisin: "#26382f", frontiere: "rgba(206, 180, 220, 0.22)", france: "#46494f", trait: "rgba(255, 255, 255, 0.16)", encre: "#f5f5f7", halo: "rgba(40, 42, 46, 0.92)", ombre: "rgba(0, 0, 0, 0.6)" },
} as const;
const ORANGE = "#f56300";
const BLEU = "#0a84ff";

export class Globe {
  private ctx: CanvasRenderingContext2D;
  private projection: GeoProjection = geoOrthographic().clipAngle(90).precision(0.4);
  private cadre: Cadre = { centre: [12, 32], echelle: 200, x: 0, y: 0 };
  private vol: { de: Cadre; vers: Cadre; debut: number; duree: number; saut: number; fin?: () => void } | null = null;
  private boucle = 0;
  private derniere = 0;
  private l = 0;
  private h = 0;
  private dpr = 1;
  private police = "sans-serif";
  /** Créée à la première vue du globe entier : les petites cartes n'en ont pas besoin. */
  private surface: Surface | null = null;
  marqueurs: Marqueur[] = [];
  survol: string | null = null;
  choisi: string | null = null;
  /** Rotation lente quand personne n'y touche. */
  rotation = true;
  trajet: { de: [number, number]; vers: [number, number] } | null = null;

  constructor(private canvas: HTMLCanvasElement, private reduit: boolean) {
    this.ctx = canvas.getContext("2d")!;
  }

  dimensionner(l: number, h: number) {
    this.l = l; this.h = h;
    this.dpr = Math.min(devicePixelRatio || 1, 2);
    this.canvas.width = Math.round(l * this.dpr);
    this.canvas.height = Math.round(h * this.dpr);
    this.surface?.dimensionner(this.canvas.width, this.canvas.height);
    this.police = getComputedStyle(this.canvas).fontFamily;
  }

  placer(c: Cadre) { this.cadre = { ...c }; this.vol = null; }
  get enVol() { return this.vol !== null; }
  get centreActuel() { return this.cadre.centre; }

  aller(vers: Cadre, duree: number, fin?: () => void) {
    if (this.reduit) { this.placer(vers); fin?.(); return; }
    const de = { ...this.cadre, centre: [...this.cadre.centre] as [number, number] };
    const distance = geoDistance(de.centre, vers.centre);
    // Entre deux villes éloignées à fort zoom, on prend de la hauteur avant de redescendre.
    const large = Math.min(de.echelle, vers.echelle);
    const saut = distance * large > 500 ? Math.log(Math.min(8, (distance * large) / 400)) : 0;
    this.vol = { de, vers, debut: performance.now(), duree, saut, fin };
  }

  tourner(dx: number, dy: number) {
    const k = 57 / this.cadre.echelle;
    const [lon, lat] = this.cadre.centre;
    this.cadre.centre = [lon - dx * k, Math.max(-60, Math.min(70, lat + dy * k))];
  }

  demarrer() {
    const tic = (maintenant: number) => {
      const dt = Math.min(50, maintenant - (this.derniere || maintenant));
      this.derniere = maintenant;
      this.avancer(maintenant, dt);
      this.dessiner(maintenant);
      this.boucle = requestAnimationFrame(tic);
    };
    this.boucle = requestAnimationFrame(tic);
  }

  arreter() { cancelAnimationFrame(this.boucle); this.surface?.detruire(); }

  private avancer(maintenant: number, dt: number) {
    if (!this.vol) {
      if (this.rotation && !this.reduit) this.cadre.centre = [this.cadre.centre[0] + dt * 0.003, this.cadre.centre[1]];
      return;
    }
    const { de, vers, debut, duree, saut, fin } = this.vol;
    const brut = Math.min(1, (maintenant - debut) / duree);
    const k = accelere(brut);
    // L'orientation arrive avant l'échelle : on vise d'abord, on plonge ensuite.
    const vise = accelere(Math.min(1, brut * 1.25));
    const [lon, lat] = geoInterpolate(de.centre, vers.centre)(vise);
    this.cadre = {
      centre: [lon, lat],
      echelle: Math.exp(Math.log(de.echelle) + (Math.log(vers.echelle) - Math.log(de.echelle)) * k - saut * Math.sin(Math.PI * k)),
      x: de.x + (vers.x - de.x) * k,
      y: de.y + (vers.y - de.y) * k,
    };
    if (brut === 1) { this.vol = null; this.cadre = { ...vers }; fin?.(); }
  }

  /** Position écran d'un point, null s'il est sur la face cachée. */
  projeter(lon: number, lat: number): [number, number] | null {
    if (geoDistance([lon, lat], this.cadre.centre) > 1.55) return null;
    return this.projection([lon, lat]);
  }

  /**
   * Position des villes à l'écran. Celles qui se chevauchent (Île-de-France, Lyon et Villeurbanne) s'écartent
   * juste assez pour rester visibles et cliquables ; en zoomant, chacune retrouve sa vraie place.
   */
  placerVilles(): { m: Marqueur; p: [number, number] }[] {
    const villes = this.marqueurs.flatMap((m) => {
      const p = this.projeter(m.lon, m.lat);
      return p && p[0] > -20 && p[1] > -20 && p[0] < this.l + 20 && p[1] < this.h + 20 ? [{ m, p }] : [];
    });
    for (let tour = 0; tour < 8; tour++) {
      let bouge = false;
      for (let i = 0; i < villes.length; i++) {
        for (let j = i + 1; j < villes.length; j++) {
          const [u, v] = [villes[i], villes[j]];
          const dx = v.p[0] - u.p[0], dy = v.p[1] - u.p[1];
          const d = Math.hypot(dx, dy) || 0.01, manque = u.m.rayon + v.m.rayon + 4 - d;
          if (manque <= 0.2) continue;
          // La plus grande ville bouge le moins.
          const part = v.m.rayon / (u.m.rayon + v.m.rayon), k = manque / d;
          u.p = [u.p[0] - dx * k * part * 0.6, u.p[1] - dy * k * part * 0.6];
          v.p = [v.p[0] + dx * k * (1 - part * 0.6), v.p[1] + dy * k * (1 - part * 0.6)];
          bouge = true;
        }
      }
      if (!bouge) break;
    }
    return villes;
  }

  /** Marqueur le plus proche du pointeur : la cible est plus large que le point. */
  trouver(x: number, y: number, portee = 26): Marqueur | null {
    let mieux: Marqueur | null = null;
    let dist = portee;
    for (const { m, p } of this.placerVilles()) {
      const d = Math.hypot(p[0] - x, p[1] - y) - (m.etiquette ? 1 : 0);
      if (d < dist) { dist = d; mieux = m; }
    }
    return mieux;
  }

  private dessiner(maintenant: number) {
    const { ctx, l, h } = this;
    const { centre, echelle: R, x, y } = this.cadre;
    const taille = Math.min(l, h) || 1;
    const zoom = R / taille;
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    ctx.clearRect(0, 0, l, h);
    this.projection.rotate([-centre[0], -centre[1]]).scale(R).translate([x, y])
      .clipExtent(zoom > 1.2 ? [[-40, -40], [l + 40, h + 40]] : null);

    const vueGlobe = 1 - entreDeux(1.1, 2.4, zoom);
    if (vueGlobe > 0 && !this.surface) {
      this.surface = new Surface(this.canvas);
      this.surface.dimensionner(this.canvas.width, this.canvas.height);
    }
    // Sans WebGL, la carte vectorielle prend le relais à toutes les échelles.
    const vueCarte = !this.surface || this.surface.active ? entreDeux(0.9, 2.2, zoom) : 1;

    const c = this.couleurs;
    this.surface?.dessiner({ centre, R: R * this.dpr, x: x * this.dpr, y: y * this.dpr }, vueGlobe, c === THEMES.sombre);
    if (vueCarte > 0) {
      ctx.globalAlpha = vueCarte;
      ctx.fillStyle = `rgb(${c.mer.join(",")})`;
      ctx.beginPath(); ctx.arc(x, y, R, 0, 7); ctx.fill();
      ctx.globalAlpha = 1;
      this.dessinerCarte(vueCarte);
    }
    const noms = 1 - entreDeux(0.6, 1.1, zoom);
    if (noms > 0 && this.surface?.active) this.dessinerNoms(noms);
    this.dessinerVilles(maintenant, entreDeux(1.6, 3.4, zoom), vueGlobe);
  }

  private get couleurs() { return THEMES[document.documentElement.dataset.theme === "sombre" ? "sombre" : "clair"]; }

  /** Noms des continents, des océans et des capitales, parallèles remarquables en pointillés. */
  private dessinerNoms(alpha: number) {
    const { ctx } = this;
    const { centre, echelle: R } = this.cadre;
    const sombre = this.couleurs === THEMES.sombre;
    const halo = sombre ? "rgba(20, 28, 38, 0.62)" : "rgba(255, 255, 255, 0.8)";
    const chemin = geoPath(this.projection, ctx);
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.setLineDash([2, 5]); ctx.lineWidth = 1; ctx.strokeStyle = "rgba(255, 255, 255, 0.5)";
    ctx.beginPath(); chemin(CERCLES); ctx.stroke();
    ctx.setLineDash([]);

    // Un nom s'efface en approchant du bord : il ne se plie donc jamais sur la tranche.
    const place = (lon: number, lat: number, marge: number) => {
      const face = Math.cos(geoDistance([lon, lat], centre));
      const force = entreDeux(marge, marge + 0.16, face);
      return force > 0 ? { p: this.projection([lon, lat])!, force: force * alpha } : null;
    };
    ctx.textBaseline = "middle"; ctx.lineJoin = "round"; ctx.textAlign = "center";
    const corps = Math.max(9.5, Math.min(15, R * 0.034));
    for (const z of ZONES) {
      const ou = place(z.lon, z.lat, 0.45);
      if (!ou) continue;
      ctx.globalAlpha = ou.force;
      ctx.font = z.ocean ? `italic 500 ${corps}px ${this.police}` : `600 ${corps}px ${this.police}`;
      if ("letterSpacing" in ctx) ctx.letterSpacing = z.ocean ? "0.04em" : "0.2em";
      z.lignes.forEach((ligne, i) => {
        const y = ou.p[1] + (i - (z.lignes.length - 1) / 2) * corps * 1.25;
        if (!z.ocean) { ctx.strokeStyle = halo; ctx.lineWidth = 3.5; ctx.strokeText(ligne, ou.p[0], y); }
        ctx.fillStyle = z.ocean ? "rgba(214, 236, 255, 0.92)" : sombre ? "#ecd4ff" : "#7d4f96";
        ctx.fillText(ligne, ou.p[0], y);
      });
    }
    if ("letterSpacing" in ctx) ctx.letterSpacing = "0px";
    ctx.textAlign = "left";
    ctx.font = `500 ${Math.max(10.5, Math.min(13, R * 0.031))}px ${this.police}`;
    for (const [nom, lon, lat, rang, gauche] of VILLES_MONDE) {
      if (rang * 130 > R) continue;
      const ou = place(lon, lat, 0.3);
      if (!ou) continue;
      ctx.globalAlpha = ou.force;
      ctx.fillStyle = "#4b4b55"; ctx.strokeStyle = "#ffffff"; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.arc(ou.p[0], ou.p[1], 2.6, 0, 7); ctx.fill(); ctx.stroke();
      const px = gauche ? ou.p[0] - 7 - ctx.measureText(nom).width : ou.p[0] + 7;
      ctx.strokeStyle = halo; ctx.lineWidth = 3;
      ctx.strokeText(nom, px, ou.p[1]);
      ctx.fillStyle = sombre ? "#ffffff" : "#1d1d1f"; ctx.fillText(nom, px, ou.p[1]);
    }
    ctx.restore();
  }

  private dessinerCarte(alpha: number) {
    const { ctx } = this;
    const c = this.couleurs;
    const chemin = geoPath(this.projection, ctx);
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.beginPath(); chemin(VOISINS);
    ctx.fillStyle = c.voisin; ctx.fill();
    ctx.strokeStyle = c.frontiere; ctx.lineWidth = 1; ctx.stroke();
    // Le pays flotte au-dessus de la carte : une seule ombre douce, portée par le remplissage.
    const fr = new Path2D(geoPath(this.projection)(DEPARTEMENTS) ?? "");
    ctx.lineJoin = "round";
    ctx.save();
    ctx.shadowColor = c.ombre; ctx.shadowBlur = 26 * this.dpr; ctx.shadowOffsetY = 9 * this.dpr;
    ctx.fillStyle = c.france; ctx.fill(fr);
    ctx.restore();
    ctx.strokeStyle = c.trait; ctx.lineWidth = 0.8; ctx.stroke(fr);
    ctx.restore();
  }

  private dessinerVilles(maintenant: number, alpha: number, vueGlobe: number) {
    const { ctx, couleurs: c } = this;

    // Vu de loin, la France se signale par le point bleu « vous êtes ici », posé sur Paris.
    if (vueGlobe > 0.05) {
      const p = this.projeter(2.35, 48.86);
      if (p) {
        const bat = this.reduit ? 0.3 : (maintenant % 2400) / 2400;
        ctx.globalAlpha = vueGlobe;
        ctx.fillStyle = `rgba(10, 132, 255, ${0.34 * (1 - bat)})`;
        ctx.beginPath(); ctx.arc(p[0], p[1], 10 + bat * 24, 0, 7); ctx.fill();
        ctx.save();
        ctx.shadowColor = "rgba(0, 30, 80, 0.4)"; ctx.shadowBlur = 8 * this.dpr; ctx.shadowOffsetY = 2 * this.dpr;
        ctx.fillStyle = "#ffffff"; ctx.beginPath(); ctx.arc(p[0], p[1], 10, 0, 7); ctx.fill();
        ctx.restore();
        ctx.fillStyle = BLEU; ctx.beginPath(); ctx.arc(p[0], p[1], 7, 0, 7); ctx.fill();
        ctx.globalAlpha = 1;
      }
    }

    if (this.trajet) this.dessinerTrajet();
    if (alpha <= 0) return;

    const places: { x0: number; y0: number; x1: number; y1: number }[] = [];
    const visibles = this.placerVilles();
    ctx.globalAlpha = alpha;
    for (const { m, p } of visibles) {
      const actif = m.id === this.survol || m.id === this.choisi;
      const r = m.rayon * (actif ? 1.35 : 1);
      if (m.id === this.choisi) {
        const bat = this.reduit ? 0.3 : (maintenant % 1800) / 1800;
        ctx.strokeStyle = `rgba(245, 99, 0, ${1 - bat})`; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.arc(p[0], p[1], r + bat * 26, 0, 7); ctx.stroke();
      }
      ctx.fillStyle = m.id === this.choisi ? ORANGE : teinte(m.valeur);
      ctx.beginPath(); ctx.arc(p[0], p[1], r, 0, 7); ctx.fill();
      ctx.strokeStyle = "rgba(0, 0, 0, 0.2)"; ctx.lineWidth = actif ? 5 : 3.5; ctx.stroke();
      ctx.strokeStyle = "#ffffff"; ctx.lineWidth = actif ? 3.5 : 2; ctx.stroke();
      places.push({ x0: p[0] - r, y0: p[1] - r, x1: p[0] + r, y1: p[1] + r });
    }

    ctx.font = `600 ${this.l < 640 ? 12 : 13}px ${this.police}`;
    ctx.textBaseline = "middle";
    const ordre = [...visibles].sort((a, b) => Number(prioritaire(b.m, this)) - Number(prioritaire(a.m, this)) || b.m.rayon - a.m.rayon);
    for (const { m, p } of ordre) {
      const force = prioritaire(m, this);
      if (!m.etiquette && !force) continue;
      const large = ctx.measureText(m.nom).width;
      const r = m.rayon + 6;
      const essais: [number, number][] = [[p[0] + r, p[1]], [p[0] - r - large, p[1]], [p[0] - large / 2, p[1] - r - 6], [p[0] - large / 2, p[1] + r + 6]];
      const libre = essais.find(([ex, ey]) => {
        const b = { x0: ex - 2, y0: ey - 8, x1: ex + large + 2, y1: ey + 8 };
        return b.x0 > 4 && b.x1 < this.l - 4 && !places.some((q) => b.x0 < q.x1 && b.x1 > q.x0 && b.y0 < q.y1 && b.y1 > q.y0);
      });
      const choix = libre ?? (force ? essais[0] : null);
      if (!choix) continue;
      places.push({ x0: choix[0] - 2, y0: choix[1] - 8, x1: choix[0] + large + 2, y1: choix[1] + 8 });
      ctx.lineWidth = 5; ctx.strokeStyle = c.halo; ctx.lineJoin = "round";
      ctx.strokeText(m.nom, choix[0], choix[1]);
      ctx.fillStyle = c.encre;
      ctx.fillText(m.nom, choix[0], choix[1]);
    }
    ctx.globalAlpha = 1;
  }

  /** Arc tracé d'une ville à l'autre pendant le déménagement. */
  private dessinerTrajet() {
    const { ctx } = this;
    const { de, vers } = this.trajet!;
    const k = this.vol ? accelere(Math.min(1, (performance.now() - this.vol.debut) / this.vol.duree)) : 1;
    const entre = geoInterpolate(de, vers);
    ctx.beginPath();
    let trace = false;
    for (let i = 0; i <= 48; i++) {
      const s = (i / 48) * k;
      const p = this.projeter(...(entre(s) as [number, number]));
      if (!p) { trace = false; continue; }
      const hauteur = Math.sin(Math.PI * s) * Math.min(90, geoDistance(de, vers) * this.cadre.echelle * 0.22);
      if (trace) ctx.lineTo(p[0], p[1] - hauteur); else ctx.moveTo(p[0], p[1] - hauteur);
      trace = true;
    }
    ctx.lineCap = "round";
    ctx.strokeStyle = "rgba(255, 255, 255, 0.95)"; ctx.lineWidth = 7; ctx.stroke();
    ctx.strokeStyle = ORANGE; ctx.lineWidth = 3.5; ctx.stroke();
  }
}

const prioritaire = (m: Marqueur, g: Globe) => m.id === g.survol || m.id === g.choisi;

/** Échelle séquentielle à une teinte, du vert pâle au vert profond : plus le point est foncé, plus il reste d'argent. */
export function teinte(v: number): string {
  const k = Math.max(0, Math.min(1, v));
  const c = (a: number, b: number) => Math.round(a + (b - a) * k);
  return `rgb(${c(190, 14)}, ${c(240, 122)}, ${c(204, 52)})`;
}
