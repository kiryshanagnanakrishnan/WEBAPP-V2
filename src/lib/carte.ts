import type { Synthese } from "./export";
import { nommerMois } from "./finance";
import { deVille, duree, euros } from "./format";

const [L, H] = [1200, 1200];
const MARGE = 72;

/** Coupe un texte en lignes qui tiennent dans la largeur donnée. */
function lignes(ctx: CanvasRenderingContext2D, texte: string, largeur: number): string[] {
  const sortie: string[] = [];
  let courante = "";
  for (const mot of texte.split(" ")) {
    const essai = courante ? `${courante} ${mot}` : mot;
    if (courante && ctx.measureText(essai).width > largeur) { sortie.push(courante); courante = mot; } else courante = essai;
  }
  return [...sortie, courante];
}

/** Image carrée du duel, dessinée dans le navigateur : rien n'est envoyé à un serveur. */
export async function dessinerCarte(s: Synthese): Promise<Blob | null> {
  await document.fonts.ready;
  const c = Object.assign(document.createElement("canvas"), { width: L, height: H });
  const ctx = c.getContext("2d");
  if (!ctx) return null;
  const style = getComputedStyle(document.documentElement);
  const police = `-apple-system, BlinkMacSystemFont, ${style.getPropertyValue("--font-inter")}, sans-serif`;
  const titre = police;
  const texte = police;
  const { resultat: r } = s;

  // Verdict sur papier, en haut.
  ctx.fillStyle = "#f5f5f7"; ctx.fillRect(0, 0, L, H);
  ctx.fillStyle = "#424245"; ctx.font = `600 32px ${texte}`; ctx.textBaseline = "alphabetic";
  ctx.fillText(`${s.metier.titre} ${deVille(s.ville.nom)}`, MARGE, 108);
  ctx.fillStyle = "#1d1d1f"; ctx.font = `700 68px ${titre}`;
  const phrase = lignes(ctx, s.verdict.titre, L - 2 * MARGE);
  phrase.forEach((l, i) => ctx.fillText(l, MARGE, 196 + i * 74));

  // Le duel : même échelle pour A vers le haut et B vers le bas.
  const haut = 400, bas = H - 90, barre = 60, milieu = (haut + bas) / 2;
  ctx.fillStyle = "#0066d1"; ctx.fillRect(0, haut, L, milieu - haut);
  ctx.fillStyle = "#f56300"; ctx.fillRect(0, milieu, L, bas - milieu);
  const sommet = Math.max(...r.a.cumul, ...r.b.cumul, 1);
  const place = milieu - haut - barre / 2 - 40;
  const x = (m: number) => MARGE + (m / r.horizon) * (L - 2 * MARGE);
  for (const [courbe, signe] of [[r.a.cumul, -1], [r.b.cumul, 1]] as const) {
    const base = milieu + (signe * barre) / 2;
    const y = (v: number) => base + signe * (Math.max(0, v) / sommet) * place;
    ctx.beginPath(); ctx.moveTo(x(0), base);
    courbe.forEach((v, m) => ctx.lineTo(x(m), y(v)));
    ctx.lineTo(x(r.horizon), base); ctx.closePath();
    ctx.fillStyle = "rgba(255, 255, 255, 0.28)"; ctx.fill();
    ctx.beginPath(); courbe.forEach((v, m) => (m ? ctx.lineTo(x(m), y(v)) : ctx.moveTo(x(m), y(v))));
    ctx.strokeStyle = "#ffffff"; ctx.lineWidth = 5; ctx.lineJoin = "round"; ctx.stroke();
  }
  ctx.fillStyle = "#1d1d1f"; ctx.fillRect(0, milieu - barre / 2, L, barre);
  const sortie = r.verdict.moisRepere;
  ctx.fillStyle = "#ffffff"; ctx.font = `600 24px ${texte}`; ctx.textAlign = "center"; ctx.textBaseline = "middle";
  // Un repère qui toucherait le losange de la bascule n'est pas écrit.
  const bascule = r.verdict.moisBascule;
  const reperes: [number, string][] = [[sortie, nommerMois(r, sortie).diplome!], [sortie + 60, "+5 ans"], [sortie + 120, "+10 ans"]];
  for (const [m, t] of reperes)
    if (bascule === null || Math.abs(x(m) - x(bascule)) > ctx.measureText(t).width / 2 + 26) ctx.fillText(t, Math.min(x(m), L - 28 - ctx.measureText(t).width / 2), milieu);
  if (bascule !== null) {
    ctx.fillStyle = "#ffffff"; ctx.save(); ctx.translate(x(bascule), milieu); ctx.rotate(Math.PI / 4); ctx.fillRect(-11, -11, 22, 22); ctx.restore();
  }

  ctx.fillStyle = "#ffffff"; ctx.textAlign = "left"; ctx.textBaseline = "alphabetic";
  const cote = (nom: string, montant: number, y1: number, y2: number, encre: string) => {
    ctx.fillStyle = encre; ctx.font = `600 30px ${texte}`; const [debut, ...suite] = lignes(ctx, nom, 640);
    ctx.fillText(suite.length ? `${debut.replace(/,$/, "")}…` : debut, MARGE, y1);
    ctx.fillStyle = "#ffffff"; ctx.font = `700 76px ${titre}`; ctx.fillText(euros(montant), MARGE, y2);
  };
  cote(`A : ${s.a.intitule}`, r.a.cumul[r.horizon], haut + 60, haut + 140, "#ffffff");
  cote(`B : ${s.b.intitule}`, r.b.cumul[r.horizon], bas - 36, bas - 78, "#1d1d1f");

  ctx.fillStyle = "#1d1d1f"; 
  ctx.font = `700 30px ${titre}`; ctx.fillText("Bascule", MARGE, H - 34);
  ctx.font = `500 22px ${texte}`; ctx.fillStyle = "#424245"; ctx.textAlign = "right";
  ctx.fillText(`Cumul net ${duree(r.horizon - sortie)} après le diplôme. Simulation, base InserSup.`, L - MARGE, H - 36);
  return new Promise((ok) => c.toBlob(ok, "image/png"));
}
