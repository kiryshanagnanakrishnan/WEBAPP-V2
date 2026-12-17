import { ArrowLeft, ArrowUpRight } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Logo } from "@/components/app/Logo";
import exposees from "@/data/formations.json";
import specialites from "@/data/specialites.json";
import { BadgeSource } from "@/components/ui/BadgeSource";
import { BUDGET_DEFAUT, SURFACES } from "@/lib/budget";
import { ECART_SALAIRE, EVOLUTION, METIERS, PROMOS, PROMOS_HAUSSE } from "@/lib/donnees";
import { ANNEES_APRES_DIPLOME } from "@/lib/finance";
import { euros, taux } from "@/lib/format";

export const metadata: Metadata = {
  title: "Méthode et sources | Bascule",
  description: "D'où viennent les chiffres, comment ils sont calculés, et ce que la simulation ne dit pas.",
};

const SOURCES = [
  { nom: `InserSup, promotions ${PROMOS.salaires} et ${PROMOS.emploi}`, qui: "Ministère de l'Enseignement supérieur", quoi: `Par formation et par établissement, 18 mois après le diplôme : salaire net médian et quartiles de la promotion ${PROMOS.salaires}, la dernière publiée, et emploi salarié de la même promotion. Le taux d'emploi ${PROMOS.emploi} est proposé en option.`, lien: "https://data.enseignementsup-recherche.gouv.fr/explore/dataset/fr-esr-insersup/" },
  { nom: "Formations du supérieur", qui: "Onisep", quoi: "Frais de scolarité école par école, pour la dernière rentrée publiée. Trois établissements absents du fichier ont été relevés à la main : l'IDRAC et Dauphine sur leur site, l'ICD sur sa fiche Onisep.", lien: "https://opendata.onisep.fr/data/605344579a7d7/2-ideo-actions-de-formation-initiale-univers-enseignement-superieur.htm" },
  { nom: "Génération 2017, à 3 et 6 ans", qui: "Céreq", quoi: "Revenu médian des mêmes jeunes en 2020 puis en 2023, par niveau de diplôme. Relevé à la main sur leur page interactive.", lien: "https://cereq-data-visualisation.shinyapps.io/diplomes_6ans/" },
  { nom: "Indice des prix à la consommation", qui: "INSEE", quoi: "Retire l'inflation des hausses de salaire.", lien: "https://www.insee.fr/fr/statistiques/serie/001759970" },
  { nom: "Base Tous salariés 2024", qui: "INSEE", quoi: "Niveau des salaires par département, pour les cadres et les professions intermédiaires.", lien: "https://www.insee.fr/fr/statistiques/9035813" },
  { nom: "Carte des loyers 2025", qui: "Ministère du Logement", quoi: "Loyer d'annonce au m², charges comprises, commune par commune.", lien: "https://www.data.gouv.fr/datasets/carte-des-loyers-indicateurs-de-loyers-dannonce-par-commune-en-2025" },
  { nom: "Besoins en main-d'œuvre 2026", qui: "France Travail", quoi: "Part des recrutements jugés difficiles par les employeurs, par métier et par département.", lien: "https://statistiques.francetravail.org/bmo" },
  { nom: "Principaux établissements", qui: "Ministère de l'Enseignement supérieur", quoi: "Statut public ou privé des établissements. Les absents du fichier ont été classés à la main.", lien: "https://data.enseignementsup-recherche.gouv.fr/explore/dataset/fr-esr-principaux-etablissements-enseignement-superieur/" },
];

const ETAPES = [
  ["Extraction", "On télécharge les fichiers publics tels quels, sans rien modifier."],
  ["Chargement", "On corrige les formats, on écarte les valeurs secrètes, on range le tout dans une première base."],
  ["Transformation", "On choisit les promotions les plus récentes, puis on calcule loyers, médianes et tension de recrutement dans une seconde base."],
  ["Exposition", "On contrôle les résultats, puis on les publie ici. Au moindre doute, rien ne change."],
];

const HYPOTHESES = [
  ["Salaire dans votre ville", "La médiane nationale InserSup, corrigée de la moitié de l'écart de salaire entre le département et la France. Garder tout l'écart gonflerait Paris : il reflète aussi l'ancienneté et les sièges sociaux."],
  ["Même base de salaire dans le duel", "Le salaire publié par une école n'est jamais corrigé. Le parcours type placé en face se met donc à son niveau : celui de sa région, ou de la France entière pour une grande école, dont les diplômés partent partout. L'écart entre régions est mesuré dans InserSup, à diplôme égal. Deux parcours types suivent tous les deux la ville."],
  ["Ordre du classement", `La même règle pour tous les métiers. La dernière promotion compte double, la précédente une fois, puis on retire une marge d'incertitude, plus large quand il y a peu de sortants. À chiffres égaux, la plus grande formation passe donc devant. Testée sur les promotions passées, cette règle annonce mieux l'ordre de l'année suivante que le dernier chiffre seul. Le salaire d'une même formation varie d'environ ${euros(ECART_SALAIRE)} par an.`],
  ["Hausse du salaire", `${taux(EVOLUTION.premiere)} la première année, mesurée par InserSup, puis ${taux(EVOLUTION.ensuite)} par an, d'après l'enquête Génération 2017 du Céreq. Le tout hors inflation. Le Céreq trouve le même rythme pour les licences, les masters et les écoles entre 3 et 6 ans : on applique donc le même à tous.`],
  ["Avance d'une école", `La première hausse change selon l'établissement. On compare les salaires de ses diplômés à 12-18 mois et à 24-30 mois, promotions ${PROMOS_HAUSSE.join(" et ")}, à ceux des établissements du même type. Une partie de cet écart est due au hasard : on le réduit, d'autant plus que les diplômés sont peu nombreux. La force de cette réduction est celle qui prévoit le mieux une promotion à partir de l'autre. Pour les grandes écoles, l'écart se répète. Pour les universités, presque pas. Pour les licences, pas du tout : elles n'ont donc pas d'avance.`],
  ["Spécialité d'une grande école", `InserSup publie un seul salaire pour toute une grande école, marketing et finance mélangés, alors qu'un master porte sur une spécialité. Pour comparer ce qui est comparable, l'école, réelle ou type, prend dans le duel la spécialité du master d'en face. L'effet est mesuré dans les universités : ${Object.entries(specialites).map(([nom, e]) => `${nom.toLowerCase()} ${taux(e - 1)}`).join(", ")}. Le chiffre publié reste à un clic, avec « Toutes ».`],
  ["Au-delà de 30 mois", "Aucune source publique ne suit les salaires école par école. L'avance mesurée est gardée, mais elle ne grandit pas. Le réglage « Salaire à 10 ans » sert à tester une autre hypothèse."],
  ["Frais de scolarité", "Le tarif publié de l'école, en moyenne sur les années comparées. Quand il suit les revenus de la famille, comme à Dauphine ou dans les instituts catholiques, on prend le milieu et on affiche les deux bornes. L'école privée type coûte la médiane de celles qui mènent au métier. S'il y en a moins de trois, c'est un ordre de grandeur, signalé comme tel."],
  ["Alternance", "L'école ne change pas : l'employeur paie les deux dernières années au plus, les années d'avant restent au prix de l'école. Le salaire de sortie devient celui des apprentis quand InserSup le publie, sinon celui de tous les diplômés reste. Le duel suppose que vous avez un contrat. En trouver un n'est pas garanti, et aucune source ne donne cette chance formation par formation. Un job étudiant peut être ajouté aux autres parcours."],
  ["Prêt étudiant", "La moitié des frais dès qu'ils dépassent 3 000 € par an, école privée ou publique, à 4 % sur 6 ans, remboursée après le diplôme. Les intérêts courent pendant les études. Les salaires étant hors inflation, le coût du prêt l'est aussi : avec 2 % d'inflation par an, l'objectif de la Banque centrale européenne, un prêt à 4 % coûte en réalité environ 2 %. La mensualité affichée reste celle que vous paierez."],
  ["Niveau de salaire", "Le duel se lit avec un salaire bas, du milieu ou haut. Un diplômé sur quatre gagne moins que le salaire bas, un sur quatre plus que le haut. InserSup publie ces deux montants pour chaque formation. Les deux parcours sont toujours au même niveau : opposer le haut de l'un au milieu de l'autre fausserait le duel."],
  ["Imprévus", "Une recherche d'emploi de 6 mois ou une année de plus touche les deux parcours à la fois. Rien ne permet de dire laquelle des deux formations y est la plus exposée."],
  ["École sans salaire publié", "Aucun verdict n'est possible. On affiche le salaire à partir duquel elle devient rentable, à comparer avec celui que l'école annonce. La courbe reprend celui du public en attendant."],
  ["Charges du mois", `${euros(BUDGET_DEFAUT.energie)} d'énergie et d'internet, ${euros(BUDGET_DEFAUT.transport)} de transport, ${euros(BUDGET_DEFAUT.assurances)} d'assurances et de téléphone, pour une personne seule.`],
  ["Surfaces", Object.values(SURFACES).map((s) => `${s.label} de ${s.m2} m²`).join(", ") + "."],
];

const LIMITES = [
  "Un salaire médian décrit un groupe. La moitié des diplômés gagnent moins.",
  "InserSup ne compte ni les indépendants ni les départs à l'étranger. Les écoles très internationales y paraissent plus basses.",
  `Les salaires sont publiés bien après les taux d'emploi. Ceux de la promotion ${PROMOS.salaires} restent les plus récents.`,
  "Les bons salaires d'une école viennent aussi de sa sélection à l'entrée, pas seulement de son enseignement.",
  "L'impôt sur le revenu, les aides au logement, les bourses et le coût de la vie pendant les études ne sont pas comptés.",
  "Les loyers sont ceux des annonces. Un bail déjà en cours coûte souvent moins cher.",
];

const titre = "text-[clamp(1.6rem,1.2rem+1.4vw,2.25rem)]";

export default function Methode() {
  return (
    <div className="mx-auto max-w-[1100px] px-5 pb-24 sm:px-8">
      <header className="flex h-20 items-center justify-between">
        <Link href="/" className="flex min-h-11 items-center gap-2 rounded-xl"><Logo /><span className="font-titre text-xl font-bold tracking-tight">Bascule</span></Link>
        <Link href="/" className="bouton bouton-contour"><ArrowLeft size={17} aria-hidden /> Le simulateur</Link>
      </header>

      <main>
        <h1 className="mt-10 max-w-[16ch] text-[clamp(2.4rem,1.4rem+4vw,4.4rem)] sm:mt-16">D&apos;où viennent ces chiffres</h1>
        <p className="mt-5 max-w-[60ch] text-[1.125rem] text-encre-2">
          Chaque montant porte une étiquette. Une donnée publiée telle quelle par l&apos;État est dite officielle. Dès que nous la corrigeons ou la complétons, elle devient une estimation.
        </p>
        <p className="mt-4 flex flex-wrap gap-x-6 gap-y-2"><BadgeSource source="insersup" /><BadgeSource source="ajuste" /><BadgeSource source="estimation" /><BadgeSource source="manuel" /></p>

        <section className="mt-20" aria-labelledby="sources">
          <h2 id="sources" className={titre}>Les sources publiques</h2>
          <ul className="mt-6 border-t border-ligne">
            {SOURCES.map((s) => (
              <li key={s.nom} className="border-b border-ligne">
                <a href={s.lien} target="_blank" rel="noopener noreferrer" className="group grid gap-x-8 gap-y-1 py-5 sm:grid-cols-[17rem_1fr_auto]">
                  <span><span className="block font-semibold underline-offset-4 group-hover:underline">{s.nom}</span><span className="block text-[0.9375rem] text-encre-3">{s.qui}</span></span>
                  <span className="text-encre-2">{s.quoi}</span>
                  <ArrowUpRight size={20} aria-hidden className="text-encre-3 max-sm:hidden" />
                </a>
              </li>
            ))}
          </ul>
        </section>

        <section className="mt-20" aria-labelledby="chaine">
          <h2 id="chaine" className={titre}>Du fichier public à votre écran</h2>
          <ol className="mt-7 grid gap-x-8 gap-y-7 sm:grid-cols-2 lg:grid-cols-4">
            {ETAPES.map(([nom, quoi]) => (
              <li key={nom} className="border-t-2 border-encre pt-4"><h3 className="text-lg">{nom}</h3><p className="mt-2 text-encre-2">{quoi}</p></li>
            ))}
          </ol>
          <p className="mt-6 text-encre-2">Dernier relevé d&apos;InserSup : {new Date(exposees.extraitLe).toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric", timeZone: "Europe/Paris" })}.</p>
        </section>

        <section className="mt-20" aria-labelledby="calcul">
          <h2 id="calcul" className={titre}>Le calcul du duel</h2>
          <p className="mt-4 max-w-[65ch] text-encre-2">Les deux parcours commencent le même mois. On ajoute ce que chacun rapporte, on retire ce qu&apos;il coûte, mois après mois, jusqu&apos;à {ANNEES_APRES_DIPLOME} ans après le dernier diplôme.</p>
          <div className="mt-7 grid gap-x-12 gap-y-6 sm:grid-cols-2">
            <div className="border-t-2 border-encre pt-4"><h3 className="text-lg">Pendant les études</h3><p className="mt-2 font-medium">Salaire d&apos;alternance ou job étudiant − frais de scolarité − intérêts du prêt, hors inflation</p></div>
            <div className="border-t-2 border-encre pt-4"><h3 className="text-lg">Après le diplôme</h3><p className="mt-2 font-medium">Salaire net − intérêts du prêt, hors inflation</p></div>
          </div>
          <p className="mt-6 max-w-[65ch] text-encre-2">L&apos;argent emprunté n&apos;est pas un gain, et le rembourser n&apos;est pas une perte : seuls les intérêts comptent. La bascule est le premier mois où le parcours le plus cher passe devant et y reste.</p>
        </section>

        <section className="mt-20" aria-labelledby="hypotheses">
          <h2 id="hypotheses" className={titre}>Nos hypothèses</h2>
          <dl className="mt-6 border-t border-ligne">
            {HYPOTHESES.map(([quoi, comment]) => (
              <div key={quoi} className="grid gap-x-8 gap-y-1 border-b border-ligne py-5 sm:grid-cols-[17rem_1fr]"><dt className="font-semibold">{quoi}</dt><dd className="chiffres max-w-[65ch] text-encre-2">{comment}</dd></div>
            ))}
          </dl>
        </section>

        <section className="mt-20" aria-labelledby="limites">
          <h2 id="limites" className={titre}>Ce que la simulation ne dit pas</h2>
          <ul className="mt-6 max-w-[70ch] list-disc space-y-3 pl-5 text-encre-2 marker:text-encre-3">{LIMITES.map((l) => <li key={l}>{l}</li>)}</ul>
        </section>

        <section className="mt-20" aria-labelledby="metiers">
          <h2 id="metiers" className={titre}>Les {METIERS.length} métiers et leur diplôme de référence</h2>
          <p className="mt-4 max-w-[65ch] text-encre-2">Le salaire de départ d&apos;un métier est celui d&apos;un diplôme qui y mène souvent. D&apos;autres voies existent.</p>
          <div tabIndex={0} role="region" aria-label="Tableau des métiers, défilement horizontal" className="sans-barre -mx-5 mt-6 overflow-x-auto px-5 sm:mx-0 sm:px-0">
            <table className="w-full min-w-[38rem] text-left text-[0.9375rem]">
              <thead><tr className="border-b border-encre"><th className="py-2.5 font-semibold">Métier</th><th className="py-2.5 font-semibold">Diplôme de référence</th><th className="py-2.5 text-right font-semibold whitespace-nowrap">Net à 18 mois</th></tr></thead>
              <tbody>
                {METIERS.map((m) => (
                  <tr key={m.id} className="border-b border-ligne align-top">
                    <td className="py-3 pr-4 font-medium">{m.titre}</td>
                    <td className="py-3 pr-4 text-encre-2">{m.diplome_reference ? `${m.type_reference?.replace("Master LMD", "Master")}, ${m.diplome_lisible}` : "Aucun dans InserSup"}</td>
                    <td className="chiffres py-3 text-right font-semibold">{euros(m.salaire_debutant_net_fallback)}{m.source_salaire === "estimation" && <span className="block text-[0.8125rem] font-normal text-encre-3">estimation</span>}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </main>
    </div>
  );
}
