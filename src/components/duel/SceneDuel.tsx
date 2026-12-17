"use client";

import { Flag, Pause, Play } from "lucide-react";
import { AnimatePresence, animate, motion, useMotionValue, useMotionValueEvent, useReducedMotion, useSpring, useTransform, type MotionValue } from "motion/react";
import { memo, useCallback, useEffect, useId, useMemo, useRef, useState } from "react";
import type { Cote } from "@/components/app/etat";
import { vibrer } from "@/components/ui/mouvement";
import { Verre } from "@/components/ui/Verre";
import { nommerMois, salaireAuMois, zoneBascule, type Courbe, type Duel, type Place } from "@/lib/finance";
import { duree, euros } from "@/lib/format";
import type { Parcours } from "@/types";

/**
 * Le duel en écran partagé. La barre centrale est la ligne du temps : on la parcourt à l'horizontale,
 * et elle monte ou descend selon le parcours qui possède le plus. Les deux aires partagent la même
 * échelle, en miroir, pour que leurs hauteurs se comparent vraiment.
 *
 * Le temps est une valeur continue que React ne voit pas : tout ce qui bouge la suit à chaque image.
 * React n'est prévenu qu'au changement de mois, pour les textes, et l'écran qu'à l'arrêt.
 */

const AMPLITUDE = 0.13;

/** `court` : sur téléphone, la pastille donne déjà la durée et une ligne longue croiserait la courbe. */
function statut(c: Courbe, mois: number, p: Parcours, court = false) {
  if (mois < c.moisDiplome) return `En études, année ${Math.floor(mois / 12) + 1} sur ${p.duree}`;
  const depuis = mois - c.moisDiplome;
  return depuis === 0 ? "Diplôme en poche" : `${court ? "" : `${duree(depuis)} de salaire, `}${euros(salaireAuMois(p, depuis))} par mois`;
}

/** Valeur entre deux mois, pour que rien ne saute de l'un à l'autre. */
function entre(cumul: number[], mois: number) {
  const m = Math.max(0, Math.min(cumul.length - 1, mois)), bas = Math.floor(m);
  return cumul[bas] + (cumul[Math.min(cumul.length - 1, bas + 1)] - cumul[bas]) * (m - bas);
}

// Le verre de la barre ne dépend pas du temps : inutile de le recalculer à chaque mois.
const VerreBarre = memo(() => <Verre classe="verre-clair" flou={12} force={26} bord={26} />);
VerreBarre.displayName = "VerreBarre";

/** Aire au-dessus d'une ligne de base à 0. `signe` vaut -1 vers le haut, 1 vers le bas. */
function tracer(cumul: number[], x: (m: number) => number, h: (v: number) => number, signe: 1 | -1, garder: (v: number) => boolean) {
  const fin = cumul.length - 1;
  const pts = cumul.map((v, m) => `${x(m).toFixed(1)},${(garder(v) ? signe * h(Math.abs(v)) : 0).toFixed(1)}`);
  return { aire: `M${x(0)},0L${pts.join("L")}L${x(fin)},0Z`, ligne: `M${pts.join("L")}` };
}

export function SceneDuel({ a, b, resultat, places, mois: moisEcran, onMois, actif, onActif }: {
  a: Parcours; b: Parcours; resultat: Duel; places: Place[] | null;
  mois: number; onMois: (m: number) => void; actif: Cote; onActif: (c: Cote) => void;
}) {
  const id = useId();
  const reduit = useReducedMotion() ?? false;
  const scene = useRef<HTMLDivElement>(null);
  const [dim, setDim] = useState({ l: 0, h: 0 });
  const [lecture, setLecture] = useState(false);
  const controle = useRef<{ stop: () => void } | null>(null);
  const { horizon, verdict } = resultat;
  const temps = useMotionValue(moisEcran);
  const [moisVu, setMoisVu] = useState(moisEcran);
  const mois = Math.min(moisVu, horizon);
  useMotionValueEvent(temps, "change", (v) => setMoisVu(Math.round(v)));
  const [ca, cb] = [resultat.a, resultat.b];

  useEffect(() => {
    const el = scene.current!;
    const obs = new ResizeObserver(([e]) => setDim({ l: e.contentRect.width, h: e.contentRect.height }));
    obs.observe(el);
    return () => obs.disconnect();
  }, []);

  const mobile = dim.l < 640;
  const marge = mobile ? 22 : 44;
  // Deux pistes dans la barre : le temps et sa pastille en haut, la bascule en bas. Elles ne se croisent jamais.
  const barre = 74;
  const piste = 18;
  const x = useCallback((m: number) => marge + (m / horizon) * Math.max(0, dim.l - 2 * marge), [marge, horizon, dim.l]);

  const { sommet, ecartMax } = useMemo(() => {
    let s = 1, e = 1;
    for (let m = 0; m <= horizon; m++) {
      s = Math.max(s, Math.abs(ca.cumul[m]), Math.abs(cb.cumul[m]));
      e = Math.max(e, Math.abs(ca.cumul[m] - cb.cumul[m]));
    }
    return { sommet: s, ecartMax: e };
  }, [ca, cb, horizon]);

  // La moitié perdante garde toujours la hauteur de son texte.
  const amplitude = dim.h ? Math.max(0.04, Math.min(AMPLITUDE, 0.5 - (barre / 2 + (mobile ? 122 : 136)) / dim.h)) : AMPLITUDE;

  const traces = useMemo(() => {
    const place = Math.max(40, dim.h * (0.5 - amplitude) - barre / 2 - 14);
    const h = (v: number) => (v / sommet) * place;
    const plus = (v: number) => v > 0, moins = (v: number) => v < 0;
    return {
      h,
      a: tracer(ca.cumul, x, h, -1, plus), aRouge: tracer(ca.cumul, x, h, -1, moins),
      b: tracer(cb.cumul, x, h, 1, plus), bRouge: tracer(cb.cumul, x, h, 1, moins),
    };
  }, [ca, cb, x, dim.h, barre, sommet, amplitude]);

  // La barre penche vers le perdant : la racine rend visibles les petits écarts du début.
  const ecart = ca.cumul[mois] - cb.cumul[mois];
  const penche = useTransform(temps, (t) => {
    const e = entre(ca.cumul, t) - entre(cb.cumul, t);
    return 0.5 + amplitude * Math.sign(e) * Math.sqrt(Math.abs(e) / ecartMax);
  });
  const y = useSpring(penche, reduit ? { duration: 0 } : { stiffness: 140, damping: 22 });
  const yHaut = useTransform(y, (v) => v * dim.h - barre / 2);
  const yBas = useTransform(y, (v) => v * dim.h + barre / 2);
  const yMilieu = useTransform(y, (v) => v * dim.h);
  const px = useTransform(temps, (t) => x(Math.min(horizon, t)));
  // La pastille glisse contre les bords sans jamais en sortir.
  const recul = useTransform(px, (v) => `translate(${-Math.max(8, Math.min(92, (v / (dim.l || 1)) * 100))}%, -50%)`);

  const enCours = useRef(false);
  const arreter = useCallback(() => {
    controle.current?.stop(); controle.current = null; setLecture(false);
    if (enCours.current) onMois(Math.round(temps.get()));
    enCours.current = false;
  }, [onMois, temps]);
  const jouer = useCallback((de: number, a: number, secondes: number) => {
    controle.current?.stop();
    if (reduit) { temps.jump(a); onMois(a); return; }
    setLecture(true);
    enCours.current = true;
    temps.jump(de);
    controle.current = animate(temps, a, {
      duration: secondes, ease: [0.35, 0.12, 0.6, 0.94],
      onComplete: () => { setLecture(false); controle.current = null; enCours.current = false; onMois(a); },
    });
  }, [onMois, reduit, temps]);
  /** Va à un mois choisi ailleurs : un clic sur le graphique, la bascule, un horizon raccourci. */
  useEffect(() => {
    if (enCours.current || Math.round(temps.get()) === moisEcran) return;
    if (reduit) { temps.jump(moisEcran); return; }
    const c = animate(temps, moisEcran, { duration: 0.6, ease: [0.22, 1, 0.36, 1] });
    return () => c.stop();
  }, [moisEcran, reduit, temps]);

  // À l'arrivée, le temps défile une fois jusqu'à l'instant décisif.
  const cible = verdict.moisBascule ?? horizon;
  const premiere = useRef(true);
  useEffect(() => {
    if (!premiere.current || !dim.l) return;
    premiere.current = false;
    const t = setTimeout(() => jouer(0, Math.min(horizon, cible + (verdict.moisBascule ? 6 : 0)), 1.8), 300);
    return () => { clearTimeout(t); premiere.current = true; };
    // Une seule lecture d'ouverture, dès que la scène est mesurée.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dim.l > 0]);
  useEffect(() => () => { controle.current?.stop(); enCours.current = false; }, []);

  // Onde et vibration au moment où le parcours cher passe devant.
  const [onde, setOnde] = useState(0);
  const avant = useRef(mois);
  useEffect(() => {
    const s = verdict.moisBascule;
    if (s !== null && (avant.current < s) !== (mois < s)) { setOnde((n) => n + 1); vibrer(18); }
    avant.current = mois;
  }, [mois, verdict.moisBascule]);

  const viser = (e: React.PointerEvent<HTMLDivElement>) => {
    const r = scene.current!.getBoundingClientRect();
    temps.set(Math.max(0, Math.min(horizon, ((e.clientX - r.left - marge) / (dim.l - 2 * marge)) * horizon)));
  };
  const saisi = useRef(false);
  const lacher = () => { if (saisi.current) onMois(Math.round(temps.get())); saisi.current = false; };

  const ici = nommerMois(resultat, mois);
  const texteTemps = ici.diplome ?? (ici.annees < 0 ? `Année ${Math.floor(mois / 12) + 1}` : duree(ici.annees * 12));
  const annees = Array.from({ length: horizon / 12 + 1 }, (_, i) => i * 12);
  const devant: Cote | null = Math.abs(ecart) < 1 ? null : ecart > 0 ? "a" : "b";
  const perdant = verdict.cher;
  const zone = useMemo(() => places && zoneBascule(places, resultat), [places, resultat]);

  const moitie = (cote: Cote) => {
    const [p, c] = cote === "a" ? [a, ca] : [b, cb];
    const gagne = devant === cote;
    return (
      <div className={`pointer-events-none absolute inset-x-0 px-5 sm:px-11 ${cote === "a" ? "text-white" : "text-[#1d1d1f]"} ${cote === "a" ? "top-4 sm:top-7" : "bottom-4 sm:bottom-7"}`}>
        <div className={`flex ${cote === "a" ? "flex-col" : "flex-col-reverse"} items-start gap-1`}>
          <button
            onClick={() => onActif(cote)} onPointerDown={(e) => e.stopPropagation()}
            className="pointer-events-auto flex max-w-full items-center gap-2 rounded-lg text-left text-[0.9375rem] font-semibold focus-visible:outline-current sm:text-base"
          >
            <span className={`grid size-6 shrink-0 place-items-center rounded-md text-sm transition-colors duration-200 ${actif === cote ? "bg-white text-[#1d1d1f]" : cote === "a" ? "bg-white/25" : "bg-black/15"}`}>{cote.toUpperCase()}</span>
            <span className="truncate">{p.intitule}</span>
            <span className="chiffres shrink-0 font-normal max-sm:hidden">{statut(c, mois, p)}</span>
          </button>
          <p className="chiffres flex flex-wrap items-center gap-x-3 font-titre text-[clamp(2rem,1.2rem+3.4vw,4rem)] leading-none font-[680] tracking-tight text-white">
            <Montant temps={temps} cumul={c.cumul} />
            <AnimatePresence>{gagne && (
              <motion.span key="devant" className="rounded-full bg-white/90 px-3 py-0.5 font-sans text-[0.9375rem] leading-snug font-semibold tracking-normal text-[#1d1d1f] sm:text-lg" initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0 }}>
                +{euros(Math.abs(ecart))}
              </motion.span>
            )}</AnimatePresence>
          </p>
          <p className="chiffres text-[0.875rem] sm:hidden">
            {statut(c, mois, p, true)}
          </p>
        </div>
      </div>
    );
  };

  // Formes fixes : elles ne changent qu'avec les réglages, la découpe les révèle au fil du temps.
  const formes = useMemo(() => {
    const dessiner = (cote: Cote) => {
      const [t, r, signe, c] = cote === "a" ? [traces.a, traces.aRouge, -1, ca] : [traces.b, traces.bRouge, 1, cb];
      return {
        fond: <><path d={t.aire} fill="#fff" opacity={0.13} /><path d={r.aire} fill={`url(#${id}h)`} opacity={0.5} /></>,
        vues: (
          <>
            <path d={t.aire} fill="#fff" opacity={0.24} />
            {Array.from({ length: horizon / 12 + 1 }, (_, i) => i * 12).map((m) => (c.cumul[m] > 0
              ? <line key={m} x1={x(m)} x2={x(m)} y1={0} y2={signe * traces.h(c.cumul[m])} stroke="#fff" strokeWidth={1} opacity={0.3} /> : null))}
            <path d={t.ligne} fill="none" stroke="#fff" strokeWidth={3.5} strokeLinejoin="round" />
            <path d={r.aire} fill={`url(#${id}h)`} />
          </>
        ),
      };
    };
    return { a: dessiner("a"), b: dessiner("b") };
  }, [traces, ca, cb, horizon, x, id]);

  return (
    <div className="carte overflow-hidden">
      <div
        ref={scene}
        className="relative isolate h-[clamp(27rem,calc(100dvh-26rem),38rem)] cursor-ew-resize touch-pan-y overflow-hidden bg-linear-to-br from-[#0a6fe0] to-[#0054bd] select-none"
        onPointerDown={(e) => { arreter(); saisi.current = true; e.currentTarget.setPointerCapture(e.pointerId); viser(e); }}
        onPointerMove={(e) => { if (saisi.current) viser(e); }}
        onPointerUp={lacher}
        onPointerCancel={lacher}
      >
        <motion.div className="absolute inset-x-0 top-0 h-full bg-linear-to-br from-[#f56300] to-[#ea5a00]" style={{ y: yMilieu }} />

        {dim.l > 0 && (
          <svg className="absolute inset-0 size-full overflow-visible" aria-hidden>
            <defs>
              <clipPath id={`${id}t`}><motion.rect x={0} y={-dim.h} width={px} height={dim.h * 2} /></clipPath>
              <pattern id={`${id}h`} width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="2" height="6" fill="#1d1d1f" /></pattern>
            </defs>
            <motion.g style={{ y: yHaut }}>
              {formes.a.fond}<g clipPath={`url(#${id}t)`}>{formes.a.vues}</g>
              <Curseur temps={temps} px={px} moi={ca.cumul} autre={cb.cumul} h={traces.h} signe={-1} large={dim.l} />
            </motion.g>
            <motion.g style={{ y: yBas }}>
              {formes.b.fond}<g clipPath={`url(#${id}t)`}>{formes.b.vues}</g>
              <Curseur temps={temps} px={px} moi={cb.cumul} autre={ca.cumul} h={traces.h} signe={1} large={dim.l} />
            </motion.g>
          </svg>
        )}

        {moitie("a")}
        {moitie("b")}

        {/* Ligne du temps */}
        <motion.div className="absolute inset-x-0 top-0 isolate text-[#1d1d1f]" style={{ y: yHaut, height: barre }}>
          <VerreBarre />
          <div className="absolute inset-0">
            {annees.map((m) => {
              const { diplome, annees: an } = nommerMois(resultat, m);
              const ecrit = diplome ?? (an > 0 && an % (mobile ? 5 : 2) === 0 ? `+${an} ans` : "");
              const cache = Math.abs(x(m) - x(mois)) < (mobile ? 70 : 92);
              return (
                <span key={m} className="absolute top-0 flex -translate-x-1/2 items-center justify-center" style={{ left: x(m), height: barre - piste }}>
                  <span className={`absolute top-0 w-px ${ecrit ? "h-2.5 bg-black/50" : "h-1.5 bg-black/25"}`} />
                  <span className={`text-[0.8125rem] whitespace-nowrap text-[#1d1d1f] transition-opacity duration-200 ${cache ? "opacity-0" : ""}`}>{ecrit}</span>
                </span>
              );
            })}
            <div className="absolute inset-x-0 bottom-0" style={{ height: piste }}>
              {zone && <span aria-hidden className="absolute top-1/2 h-1.5 -translate-y-1/2 rounded-full bg-white shadow-[0_1px_3px_rgb(0_0_0/0.22)]" style={{ left: x(zone[0]), width: x(zone[1]) - x(zone[0]) }} />}
              {verdict.moisBascule !== null && (
                <span className="absolute top-1/2 -translate-x-1/2 -translate-y-1/2" style={{ left: x(verdict.moisBascule) }}>
                  {onde > 0 && !reduit && <span key={onde} className="absolute -inset-2.5 animate-[pulsation_0.8s_var(--vif)_2_forwards] rounded-full border-2 border-[#1d1d1f]" />}
                  <span className="block size-2.5 rotate-45 rounded-[2px] bg-[#1d1d1f]" />
                </span>
              )}
            </div>
          </div>
          <motion.div className="absolute top-0 left-0 w-px" style={{ x: px, height: barre - piste }}>
            <motion.div
              className="chiffres absolute top-1/2 left-1/2 isolate flex h-10 w-[10.5rem] items-center justify-center rounded-full text-[0.9375rem] font-semibold whitespace-nowrap text-white has-focus-visible:outline-3 has-focus-visible:outline-offset-3 has-focus-visible:outline-[#1d1d1f]"
              style={{ transform: recul }}
            >
              <Verre classe="verre-fume" flou={4} force={16} bord={12} />
              {texteTemps}
              <input
                type="range" className="sr-only" aria-label="Temps écoulé" min={0} max={horizon} step={1} value={mois}
                aria-valuetext={`${texteTemps}. Parcours A : ${euros(ca.cumul[mois])}. Parcours B : ${euros(cb.cumul[mois])}.`}
                onChange={(e) => { arreter(); temps.jump(Number(e.target.value)); onMois(Number(e.target.value)); }}
              />
            </motion.div>
          </motion.div>
        </motion.div>
      </div>

      <div className="flex flex-wrap items-center gap-3 p-4">
        <button className="bouton" onClick={() => (lecture ? arreter() : jouer(mois >= horizon ? 0 : mois, horizon, 3 * (1 - (mois >= horizon ? 0 : mois) / horizon) + 0.5))}>
          {lecture ? <><Pause size={16} aria-hidden /> Pause</> : <><Play size={16} aria-hidden /> Faire défiler le temps</>}
        </button>
        {verdict.moisBascule !== null && (
          <button className="bouton bouton-eclat" onClick={() => { arreter(); onMois(verdict.moisBascule!); }}>
            <Flag size={16} aria-hidden /> Aller à la bascule
          </button>
        )}
        <p className="text-[0.875rem] text-encre-3">
          Hachures : solde négatif. {verdict.moisBascule !== null && `Losange : le parcours ${perdant.toUpperCase()} passe devant.`}{zone && " Trait blanc : ce moment, selon le salaire."}
        </p>
      </div>
    </div>
  );
}

/** Montant qui suit le temps à chaque image, sans passer par React. */
function Montant({ temps, cumul }: { temps: MotionValue<number>; cumul: number[] }) {
  return <motion.span>{useTransform(temps, (t) => euros(entre(cumul, t)))}</motion.span>;
}

/** Trait et point à l'instant courant, avec le niveau de l'adversaire en pointillés pour rendre le miroir lisible. */
function Curseur({ temps, px, moi, autre, h, signe, large }: { temps: MotionValue<number>; px: MotionValue<number>; moi: number[]; autre: number[]; h: (v: number) => number; signe: 1 | -1; large: number }) {
  const bout = useTransform(temps, (t) => signe * h(Math.abs(entre(moi, t))));
  const niveau = useTransform(temps, (t) => signe * h(Math.max(0, entre(autre, t))));
  const visible = useTransform(temps, (t) => (entre(autre, t) > 0 && entre(moi, t) > 0 ? 0.85 : 0));
  const [g, d] = [useTransform(px, (v) => Math.max(6, v - 34)), useTransform(px, (v) => Math.min(large - 6, v + 34))];
  return (
    <>
      <motion.line x1={g} x2={d} y1={niveau} y2={niveau} stroke="#fff" strokeWidth={1.5} strokeDasharray="5 4" opacity={visible} />
      <motion.line x1={px} x2={px} y1={0} y2={bout} stroke="#fff" strokeWidth={3} />
      <motion.circle cx={px} cy={bout} r={7} fill="#fff" />
    </>
  );
}
