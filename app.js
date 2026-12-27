const lignes = document.getElementById("lignes");
const modele = document.getElementById("modele-ligne");

// Arrondit au centime (toFixed enlève les petites imprécisions de calcul de l'ordinateur)
function arrondir(montant) {
  return Math.round(Number((montant * 100).toFixed(4))) / 100;
}

// Écrit un montant à la française, par exemple 1 080,00 €
function enEuros(montant) {
  return montant.toLocaleString("fr-FR", { style: "currency", currency: "EUR" });
}

// Additionne toutes les lignes (une case vide compte pour 0)
function calculer() {
  let totalHt = 0;
  let totalTva = 0;

  for (const ligne of lignes.querySelectorAll(".ligne")) {
    const quantite = Number(ligne.querySelector(".quantite").value);
    const prix = Number(ligne.querySelector(".prix").value);
    const taux = Number(ligne.querySelector(".tva").value);

    const ht = arrondir(quantite * prix);
    ligne.querySelector(".total-ligne").textContent = enEuros(ht);
    totalHt = arrondir(totalHt + ht);
    totalTva = arrondir(totalTva + arrondir(ht * taux / 100));
  }

  for (const ligne of lignes.children) proposerCatalogue(ligne);
  document.getElementById("total-ht").textContent = enEuros(totalHt);
  document.getElementById("total-tva").textContent = enEuros(totalTva);
  document.getElementById("total-ttc").textContent = enEuros(arrondir(totalHt + totalTva));
  signalerDevisEnCours();
}

// Recopie le modèle pour créer une nouvelle ligne vide, puis la numérote
function ajouterLigne() {
  lignes.append(modele.content.cloneNode(true));
  numeroterLignes();
  return lignes.lastElementChild;
}

// Écrit « Ligne 1 », « Ligne 2 »… dans l'ordre
function numeroterLignes() {
  [...lignes.children].forEach(function (ligne, index) {
    ligne.querySelector(".titre-ligne").textContent = "Ligne " + (index + 1);
  });
}

// Supprime une ligne, en demandant confirmation si elle est remplie
function supprimerLigne(ligne) {
  const remplie = [...ligne.querySelectorAll("input")].some((zone) => zone.value);
  if (remplie && !confirm("Supprimer « " + ligne.querySelector(".titre-ligne").textContent + " » ?")) return;
  if (session && session.ligne === ligne) arreterConversation();
  ligne.remove();
  if (!lignes.children.length) ajouterLigne(); // il reste toujours au moins une ligne
  numeroterLignes();
  calculer();
}

// Au clic : ajoute une ligne et place le curseur dans sa description
document.getElementById("ajouter-ligne").addEventListener("click", function () {
  ajouterLigne().querySelector(".description").focus();
});

// Refait le calcul à chaque changement, dans n'importe quelle ligne
lignes.addEventListener("input", calculer);

// ---------- VOIX ----------

// Les nombres écrits en lettres : « vingt-cinq » doit donner 25
const NOMBRES = {
  "zéro": 0, un: 1, une: 1, deux: 2, trois: 3, quatre: 4, cinq: 5, six: 6, sept: 7, huit: 8,
  neuf: 9, dix: 10, onze: 11, douze: 12, treize: 13, quatorze: 14, quinze: 15, seize: 16,
  vingt: 20, vingts: 20, trente: 30, quarante: 40, cinquante: 50, soixante: 60,
  cent: 100, cents: 100, mille: 1000
};

// Les « motifs » décrivent la forme des mots à chercher dans la phrase
const MOT = "(?:" + Object.keys(NOMBRES).sort((a, b) => b.length - a.length).join("|") + ")(?![\\p{L}])";
const MOTS = MOT + "(?:[\\s-]+(?:et[\\s-]+)?" + MOT + ")*";
const CHIFFRES = "\\d{1,3}(?:\\s\\d{3})+(?!\\d)(?:[.,]\\d+)?|\\d+(?:[.,]\\d+)?";
const NOMBRE = "(?<![\\p{L}\\d.,])(" + CHIFFRES + "|" + MOTS + "(?:\\s+virgule\\s+" + MOTS + ")?)";
const UNITE = "(m(?:ètres?)?\\s?(?:²|2|(?:au )?carrés?)|m(?:ètres?)?\\s?(?:³|3|cubes?)|m(?:ètres?)? linéaires?|mètres?|ml|m|heures?|h|jours?|kg|kilos?|litres?)(?![\\p{L}\\d])";
const EURO = "(?:€|euros?(?!\\p{L}))";

function motif(texte) {
  return new RegExp(texte, "iu");
}

// Transforme « 1 200,50 » ou « vingt-cinq » en vrai nombre
function lireNombre(texte) {
  if (/\d/.test(texte)) {
    return Number(texte.replace(/\s/g, "").replace(",", "."));
  }
  const [entier, decimales] = texte.toLowerCase().split(/\s+virgule\s+/);
  let total = 0;
  let partie = 0;
  for (const mot of entier.split(/[\s-]+/)) {
    if (mot === "et") continue;
    const valeur = NOMBRES[mot];
    if (valeur === 1000) {
      total += (partie || 1) * 1000;
      partie = 0;
    } else if (valeur === 100) {
      partie = (partie || 1) * 100;
    } else if (valeur === 20 && partie % 100 === 4) {
      partie += 76; // quatre-vingts
    } else {
      partie += valeur;
    }
  }
  total += partie;
  return decimales ? Number(total + "." + lireNombre(decimales)) : total;
}

// L'outil de reconnaissance vocale du navigateur (absent de certains navigateurs)
const Reconnaissance = window.SpeechRecognition || window.webkitSpeechRecognition;
let session = null; // la conversation en cours, s'il y en a une

const ERREURS = {
  "not-allowed": "Le micro est bloqué. Autorisez-le dans les réglages du site, puis réessayez.",
  "service-not-allowed": "L'écoute est bloquée sur cet appareil ou ce navigateur.",
  "audio-capture": "Aucun micro trouvé.",
  "network": "L'assistant a besoin d'Internet. Vérifiez votre connexion."
};

// Écoute une phrase. Le navigateur propose parfois plusieurs versions de ce qu'il a entendu
function ecouter() {
  return new Promise(function (fini) {
    const reponse = { phrases: [], erreur: "" };
    const reco = new Reconnaissance();
    reco.lang = "fr-FR";
    reco.maxAlternatives = 5;
    reco.onresult = function (evenement) {
      reponse.phrases = Array.from(evenement.results[0], (version) => version.transcript);
    };
    reco.onerror = function (evenement) {
      reponse.erreur = ERREURS[evenement.error] || "";
    };
    reco.onend = function () {
      fini(reponse);
    };
    session.reco = reco;
    reco.start();
  });
}

// Les phrases enregistrées avec la voix de Pierre, dans le dossier « audio »
const PRESENTATION = "Bonjour, je suis votre assistant pour les devis.";
const FIN = "C'est noté. Vérifiez bien la ligne et le total.";
const ENREGISTREMENTS = {
  [PRESENTATION]: "presentation",
  "Quelle est la description ?": "description",
  "Je n'ai pas compris. Dites par exemple : peinture mur.": "description-aide",
  "Quelle quantité ?": "quantite",
  "Je n'ai pas compris. Dites un nombre, par exemple : 50 mètres carrés.": "quantite-aide",
  "Quel est le prix unitaire hors taxes ?": "prix",
  "Je n'ai pas compris. Dites un prix hors taxes, par exemple : 25 euros.": "prix-aide",
  "Quel est le pourcentage de TVA ?": "tva",
  "Je n'ai pas compris. Vous pouvez dire : 20, 10, 5 virgule 5, ou pas de TVA.": "tva-aide",
  [FIN]: "fin"
};
const lecteur = new Audio();

// Joue une phrase enregistrée. Renvoie false si elle n'existe pas ou ne peut pas être lue
function jouerEnregistrement(texte) {
  const fichier = ENREGISTREMENTS[texte];
  if (!fichier || choixVoix.value !== "pierre") return Promise.resolve(false);
  return new Promise(function (fini) {
    lecteur.onended = lecteur.onpause = () => fini(true);
    lecteur.onerror = () => fini(false);
    lecteur.src = "audio/" + fichier + ".mp3";
    // « AbortError » : lecture interrompue exprès, il ne faut pas la remplacer
    lecteur.play().catch((erreur) => fini(erreur.name === "AbortError"));
  });
}

// Les voix françaises installées sur l'appareil. Le navigateur n'indique pas si une voix est
// masculine : on reconnaît les prénoms connus, sinon on propose chaque voix en plus grave
const VOIX_HOMME = /\b(paul|henri|claude|thomas|nicolas|jacques|rémy|remy|guillaume|antoine|male|homme)\b|fr-fr-x-fr[bd]/i;
const choixVoix = document.getElementById("choix-voix");

function voixFrancaises() {
  if (!window.speechSynthesis) return [];
  const vues = new Set();
  return speechSynthesis.getVoices().filter(function (voix) {
    const nouvelle = /^fr/i.test(voix.lang) && !vues.has(voix.voiceURI);
    vues.add(voix.voiceURI);
    return nouvelle;
  });
}

const estHomme = (voix) => VOIX_HOMME.test(voix.name + " " + voix.voiceURI);

// Remplit la liste : Pierre d'abord, puis les voix de l'appareil
function listerVoix() {
  const voix = voixFrancaises();
  choixVoix.replaceChildren(new Option("Pierre (homme)", "pierre"));
  voix.forEach(function (v, index) {
    const nom = "Voix " + (index + 1) + " – " + v.name.replace(/^Microsoft | - French.*$/g, "") + (estHomme(v) ? " (homme)" : "");
    choixVoix.add(new Option(nom, "normal|" + v.voiceURI));
    if (!estHomme(v)) choixVoix.add(new Option(nom + ", plus grave", "grave|" + v.voiceURI));
  });
  if (!voix.length) choixVoix.add(new Option("Voix de l'appareil, plus grave", "grave|"));

  choixVoix.value = lireMemoire("voix-assistant") || "pierre";
  if (choixVoix.selectedIndex < 0) choixVoix.value = "pierre"; // la voix choisie n'existe plus
}

// Applique la voix choisie à une phrase. Si Pierre ne peut pas être lu,
// on le remplace par une voix d'homme de l'appareil, ou par une voix plus grave
function reglerVoix(phrase) {
  const voixAppareil = voixFrancaises();
  const homme = voixAppareil.find(estHomme);
  const choix = choixVoix.value !== "pierre" ? choixVoix.value : homme ? "normal|" + homme.voiceURI : "grave|";
  const [ton, ...adresse] = choix.split("|");
  const voix = voixAppareil.find((v) => v.voiceURI === adresse.join("|"));
  phrase.lang = voix ? voix.lang.replace("_", "-") : "fr-FR";
  if (voix) phrase.voice = voix;
  phrase.pitch = ton === "grave" ? 0.6 : 1;
}

choixVoix.addEventListener("change", () => ecrireMemoire("voix-assistant", choixVoix.value));
document.getElementById("ecouter-voix").addEventListener("click", async function () {
  if (session) return; // ne coupe pas une conversation
  if (await jouerEnregistrement(PRESENTATION) || !window.speechSynthesis) return;
  speechSynthesis.cancel();
  const essai = new SpeechSynthesisUtterance(PRESENTATION);
  reglerVoix(essai);
  speechSynthesis.speak(essai);
});

// Certains navigateurs chargent leurs voix un peu après l'ouverture de la page
listerVoix();
if (window.speechSynthesis) speechSynthesis.onvoiceschanged = listerVoix;

// Affiche un message dans une ligne. L'état (parle, ecoute, bon, erreur) change sa couleur
function afficherMessage(message, texte, etat) {
  message.textContent = texte;
  message.dataset.etat = etat;
}

// Dit un texte à voix haute, et attend la fin pour que le micro n'entende pas l'assistant
async function parler(texte) {
  if (await jouerEnregistrement(texte) || session.arretee) return;
  await new Promise(function (fini) {
    if (!window.speechSynthesis) return fini();
    const voix = new SpeechSynthesisUtterance(texte);
    reglerVoix(voix);
    // Sécurité : si le navigateur ne signale pas la fin, on continue quand même
    const secours = setTimeout(function () {
      speechSynthesis.cancel();
      fini();
    }, 4000 + texte.length * 120);
    voix.onend = voix.onerror = function () {
      clearTimeout(secours);
      fini();
    };
    session.voix = voix;
    speechSynthesis.speak(voix);
  });
}

function arreterConversation() {
  session.arretee = true;
  if (session.reco) session.reco.stop();
  lecteur.pause();
  if (window.speechSynthesis) speechSynthesis.cancel();
}

// Démarre une conversation ; un nouvel appui l'arrête
async function lancer(ligne, bouton, travail) {
  const message = ligne.querySelector(".message");
  if (!Reconnaissance) {
    afficherMessage(message, "La voix ne marche pas dans ce navigateur. Essayez avec Chrome.", "erreur");
    return;
  }
  if (session) {
    arreterConversation();
    return;
  }

  const libelle = bouton.querySelector("span");
  const texteBouton = libelle.textContent;
  session = { ligne, arretee: false };
  libelle.textContent = "Arrêter";
  bouton.classList.add("actif");
  try {
    await travail(ligne, message);
  } catch (erreur) {
    afficherMessage(message, "La voix n'a pas marché. Réessayez.", "erreur");
  } finally {
    session = null;
    libelle.textContent = texteBouton;
    bouton.classList.remove("actif");
  }
}

// Écrit l'unité proprement : « M carrés », « m 2 » ou « mètres carrés » deviennent m²
function uniteCourte(unite) {
  const texte = unite.toLowerCase();
  if (/^m.*(²|2|carré)/.test(texte)) return "m²";
  if (/^m.*(³|3|cube)/.test(texte)) return "m³";
  if (/^m.*linéaire|^ml$/.test(texte)) return "ml";
  if (/^m/.test(texte)) return "m";
  if (/^h/.test(texte)) return "heures";
  if (/^kilo/.test(texte)) return "kg";
  return texte;
}

// Les unités proposées dans le catalogue de prix
const UNITES = ["m²", "m³", "ml", "m", "heure", "jour", "unité", "forfait", "kg", "litre"];

function memeUnite(a, b) {
  return a.replace(/s$/, "") === b.replace(/s$/, "");
}

// Sépare « Peinture mur (m²) » en un nom et une unité
function separerUnite(description) {
  const trouve = description.trim().match(/^(.+) \(([^()]+)\)$/);
  const unite = trouve && UNITES.find((u) => memeUnite(u, trouve[2]));
  return unite ? { nom: trouve[1], unite } : { nom: description.trim(), unite: "" };
}

// Ajoute l'unité dictée à la description. Si le prix vient du catalogue pour une autre unité, on l'enlève
function ajouterUnite(ligne, unite) {
  const zone = ligne.querySelector(".description");
  const actuelle = separerUnite(zone.value);
  if (actuelle.unite && memeUnite(actuelle.unite, unite)) return;
  zone.value = (actuelle.unite ? actuelle.nom : zone.value) + " (" + unite + ")";
  if (ligne.dataset.tarif && !remplirDepuisCatalogue(ligne)) ligne.querySelector(".prix").value = "";
}

// Cherche un nombre dans une réponse courte : « à 25 € », « 2 et demi »
function nombreDans(phrase) {
  const texte = phrase.replace(/(\d) virgule (\d)/gi, "$1,$2").replace(/(\d) et demie?/gi, "$1,5");
  const trouve = texte.match(motif(NOMBRE));
  return trouve ? lireNombre(trouve[1]) : undefined;
}

// Lit un prix hors taxes, avec les centimes éventuels : « 45 euros 50 ».
// Un prix TTC est refusé : la case attend un prix HT
function prixDans(phrase) {
  if (/TTC|toutes taxes/i.test(phrase)) return undefined;
  const prix = nombreDans(phrase);
  const centimes = phrase.match(motif(NOMBRE + "\\s*" + EURO + "\\s*(?:et\\s+)?(\\d{1,2})(?![\\d.,])"));
  return centimes && Number.isInteger(prix) ? Number(prix + "." + centimes[2].padStart(2, "0")) : prix;
}

// Les questions de l'assistant, dans l'ordre.
// « noter » remplit la case et renvoie true si la réponse est comprise
const QUESTIONS = [
  {
    question: "Quelle est la description ?",
    aide: "Dites par exemple : peinture mur.",
    noter(ligne, phrase) {
      const texte = phrase.trim().replace(/[.,;:]+$/, "");
      if (!texte) return false;
      ligne.querySelector(".description").value = texte[0].toUpperCase() + texte.slice(1);
      // Une prestation proposée par le métier n'a pas de prix, mais on connaît son nom exact et son unité
      const prestation = !remplirDepuisCatalogue(ligne) && trouverPrestation(texte);
      if (prestation) ligne.querySelector(".description").value = libelleTarif(prestation);
      return true;
    }
  },
  {
    question: "Quelle quantité ?",
    aide: "Dites un nombre, par exemple : 50 mètres carrés.",
    noter(ligne, phrase) {
      const nombre = nombreDans(phrase);
      if (!nombre) return false;
      ligne.querySelector(".quantite").value = nombre;
      const unite = phrase.match(motif(NOMBRE + "\\s*(?:et demie?\\s*)?" + UNITE));
      if (unite) ajouterUnite(ligne, uniteCourte(unite[2]));
      return true;
    }
  },
  {
    question: "Quel est le prix unitaire hors taxes ?",
    aide: "Dites un prix hors taxes, par exemple : 25 euros.",
    dansCatalogue: true,
    noter(ligne, phrase) {
      const prix = prixDans(phrase);
      if (!prix) return false;
      ligne.querySelector(".prix").value = prix;
      return true;
    }
  },
  {
    question: "Quel est le pourcentage de TVA ?",
    aide: "Vous pouvez dire : 20, 10, 5 virgule 5, ou pas de TVA.",
    dansCatalogue: true,
    noter(ligne, phrase) {
      const sansTva = motif("(?<!\\p{L})(?:pas|sans|aucune|non)(?!\\p{L})").test(phrase);
      const taux = sansTva ? 0 : nombreDans(phrase);
      const choix = [...ligne.querySelector(".tva").options].find((option) => Number(option.value) === taux);
      if (!choix) return false;
      choix.selected = true;
      return true;
    }
  }
];

// La conversation : l'assistant pose une question, écoute, remplit, puis passe à la suivante
async function converser(ligne, message) {
  for (const { question, aide, noter, dansCatalogue } of QUESTIONS) {
    // Le prix et la TVA viennent du catalogue : inutile de les demander
    if (dansCatalogue && ligne.dataset.tarif) continue;
    let compris = false;

    for (let essai = 1; essai <= 3 && !compris; essai++) {
      const texte = essai === 1 ? question : "Je n'ai pas compris. " + aide;
      afficherMessage(message, texte, "parle");
      await parler(texte);
      if (session.arretee) break;

      afficherMessage(message, texte + " Je vous écoute…", "ecoute");
      const { phrases, erreur } = await ecouter();
      if (session.arretee) break;
      if (erreur) {
        afficherMessage(message, erreur, "erreur");
        return;
      }
      // On garde la première version qui a du sens
      compris = phrases.some((phrase) => noter(ligne, phrase));
      calculer();
    }

    if (!compris) {
      if (session.arretee) afficherMessage(message, "Conversation arrêtée. Les réponses déjà données sont gardées.", "parle");
      else afficherMessage(message, "Je n'ai pas compris. Terminez la ligne au clavier, ou recommencez.", "erreur");
      return;
    }
  }

  const ht = arrondir(Number(ligne.querySelector(".quantite").value) * Number(ligne.querySelector(".prix").value));
  const ttc = arrondir(ht + arrondir(ht * Number(ligne.querySelector(".tva").value) / 100));
  const bilan = "C'est noté. Total de la ligne : " + enEuros(ttc) + " toutes taxes comprises."
    + (ligne.dataset.tarif ? " Prix et TVA du catalogue." : "") + " Vérifiez la ligne.";
  afficherMessage(message, bilan, "bon");
  // Pierre ne peut pas lire le montant, qui change à chaque fois : il reste affiché
  await parler(choixVoix.value === "pierre" ? FIN : bilan);
}

lignes.addEventListener("click", function (evenement) {
  const bouton = evenement.target.closest("button"); // même si on touche l'icône du bouton
  if (!bouton) return;
  const ligne = bouton.closest(".ligne");
  if (bouton.matches(".converser")) lancer(ligne, bouton, converser);
  if (bouton.matches(".supprimer-ligne")) supprimerLigne(ligne);
  if (bouton.matches(".garder-prix")) garderPrix(ligne);
});

// ---------- CATALOGUE DE PRIX ----------

const formulaireTarif = document.getElementById("formulaire-tarif");
let tarifModifie = null; // le prix en cours de modification

// Lit une liste gardée sous forme de texte (JSON) dans la mémoire du navigateur
function lireListe(cle) {
  try {
    const liste = JSON.parse(lireMemoire(cle));
    return Array.isArray(liste) ? liste : [];
  } catch (erreur) {
    return [];
  }
}

// Les mots importants d'un nom : « Peinture des murs » et « peinture mur » donnent la même clé
function cleDuNom(nom) {
  return simplifier(nom).split(/[^a-z0-9]+/)
    .filter((mot) => mot && !/^(le|la|les|l|de|du|des|d|un|une|et|a|au|aux|en|sur)$/.test(mot))
    .map((mot) => mot.replace(/(.{2})[sx]$/, "$1")).sort().join(" ");
}

function libelleTarif(tarif) {
  return tarif.nom + (tarif.unite ? " (" + tarif.unite + ")" : "");
}

// Cherche une description dans le catalogue. Si elle a une unité, l'unité doit aussi correspondre
function trouverTarif(description) {
  const { nom, unite } = separerUnite(description);
  const cle = cleDuNom(nom);
  if (!cle) return undefined;
  const possibles = lireListe("catalogue").filter((tarif) => cleDuNom(tarif.nom) === cle);
  return possibles.find((tarif) => tarif.unite === unite)
    || possibles.find((tarif) => !unite || !tarif.unite);
}

// Remplit le prix et la TVA d'une ligne. Renvoie false si la description n'est pas au catalogue
function remplirDepuisCatalogue(ligne) {
  const zone = ligne.querySelector(".description");
  const tarif = trouverTarif(zone.value);
  delete ligne.dataset.tarif;
  if (!tarif) return false;
  if (tarif.unite || !separerUnite(zone.value).unite) zone.value = libelleTarif(tarif);
  ligne.querySelector(".prix").value = tarif.prix;
  ligne.querySelector(".tva").value = tarif.taux;
  ligne.dataset.tarif = "oui";
  return true;
}

// Description choisie dans la liste ou tapée en entier : on remplit, sans écraser un prix tapé à la main
function completerLigne(ligne) {
  if (ligne.querySelector(".prix").value && !ligne.dataset.tarif) return;
  remplirDepuisCatalogue(ligne);
  calculer();
}
lignes.addEventListener("change", function (evenement) {
  if (evenement.target.matches(".description")) completerLigne(evenement.target.closest(".ligne"));
});
lignes.addEventListener("input", function (evenement) {
  const zone = evenement.target;
  if (zone.matches(".prix")) delete zone.closest(".ligne").dataset.tarif;
  // Un choix dans la liste n'est pas une frappe au clavier
  const choisi = !evenement.inputType || evenement.inputType === "insertReplacementText";
  if (zone.matches(".description") && choisi) completerLigne(zone.closest(".ligne"));
});

// Montre le bouton « Garder ce prix » si la ligne n'est pas déjà au catalogue avec ce prix
function proposerCatalogue(ligne) {
  const description = ligne.querySelector(".description").value.trim();
  const prix = Number(ligne.querySelector(".prix").value);
  const tarif = trouverTarif(description);
  const bouton = ligne.querySelector(".garder-prix");
  bouton.hidden = !description || !(prix > 0)
    || Boolean(tarif && tarif.prix === prix && tarif.taux === Number(ligne.querySelector(".tva").value));
  bouton.querySelector("span").textContent = tarif ? "Mettre à jour le prix du catalogue" : "Garder ce prix dans mon catalogue";
}

function garderPrix(ligne) {
  const description = ligne.querySelector(".description").value;
  const ancien = trouverTarif(description);
  const garde = enregistrerTarif({
    ...(ancien ? { nom: ancien.nom, unite: ancien.unite } : separerUnite(description)),
    prix: Number(ligne.querySelector(".prix").value),
    taux: Number(ligne.querySelector(".tva").value)
  }, ancien);
  afficherMessage(ligne.querySelector(".message"),
    garde ? "Prix enregistré dans votre catalogue." : "Le navigateur n'a pas pu enregistrer ce prix.", garde ? "bon" : "erreur");
}

function memeTarif(a, b) {
  return cleDuNom(a.nom) === cleDuNom(b.nom) && a.unite === b.unite;
}

// Enregistre un prix, à la place de l'ancien ou de celui qui a le même nom et la même unité
function enregistrerTarif(tarif, ancien) {
  const liste = lireListe("catalogue")
    .filter((t) => !memeTarif(t, tarif) && !(ancien && memeTarif(t, ancien)));
  const texte = JSON.stringify([...liste, tarif]);
  ecrireMemoire("catalogue", texte);
  afficherCatalogue();
  return lireMemoire("catalogue") === texte;
}

function viderFormulaireTarif() {
  tarifModifie = null;
  formulaireTarif.reset();
  document.getElementById("titre-tarif").textContent = "Ajouter un prix";
  document.getElementById("annuler-tarif").hidden = true;
}

function creerTarif(tarif) {
  const carte = document.getElementById("modele-tarif").content.cloneNode(true).firstElementChild;
  carte.querySelector(".tarif-nom").textContent = tarif.nom;
  carte.querySelector(".tarif-prix").textContent = enEuros(tarif.prix) + " HT" + (tarif.unite ? " / " + tarif.unite : "");
  carte.querySelector(".tarif-tva").textContent = tarif.taux ? "TVA " + tarif.taux.toLocaleString("fr-FR") + " %" : "Sans TVA";
  carte.querySelector(".tarif-modifier").addEventListener("click", function () {
    tarifModifie = tarif;
    document.getElementById("tarif-nom").value = tarif.nom;
    document.getElementById("tarif-unite").value = tarif.unite;
    document.getElementById("tarif-prix").value = tarif.prix;
    document.getElementById("tarif-tva").value = tarif.taux;
    document.getElementById("titre-tarif").textContent = "Modifier un prix";
    document.getElementById("annuler-tarif").hidden = false;
    document.getElementById("message-tarif").textContent = "";
    formulaireTarif.scrollIntoView({ block: "center" });
  });
  carte.querySelector(".tarif-supprimer").addEventListener("click", function () {
    if (!confirm("Supprimer « " + libelleTarif(tarif) + " » du catalogue ?")) return;
    ecrireMemoire("catalogue", JSON.stringify(lireListe("catalogue").filter((t) => !memeTarif(t, tarif))));
    if (tarifModifie && memeTarif(tarifModifie, tarif)) viderFormulaireTarif();
    afficherCatalogue();
  });
  return carte;
}

// Affiche le catalogue dans l'ordre alphabétique, et prépare les suggestions des descriptions
function afficherCatalogue() {
  const liste = lireListe("catalogue").sort((a, b) => a.nom.localeCompare(b.nom, "fr"));
  document.getElementById("liste-tarifs").replaceChildren(...liste.map(creerTarif));
  document.getElementById("catalogue-vide").hidden = liste.length > 0;
  document.getElementById("suggestions").replaceChildren(
    ...[...liste, ...prestationsProposees()].map((tarif) => new Option("", libelleTarif(tarif))));
  afficherPrestations();
  calculer();
}

document.getElementById("tarif-unite").append(...UNITES.map((unite) => new Option(unite, unite)));
document.getElementById("annuler-tarif").addEventListener("click", viderFormulaireTarif);
formulaireTarif.addEventListener("submit", function (evenement) {
  evenement.preventDefault();
  const message = document.getElementById("message-tarif");
  const tarif = {
    nom: texteDe("tarif-nom"),
    unite: texteDe("tarif-unite"),
    prix: Number(texteDe("tarif-prix")),
    taux: Number(texteDe("tarif-tva"))
  };
  const correct = Boolean(cleDuNom(tarif.nom)) && tarif.prix > 0;
  const garde = correct && enregistrerTarif(tarif, tarifModifie);
  message.classList.toggle("bon", garde);
  message.textContent = garde ? "« " + libelleTarif(tarif) + " » est dans votre catalogue."
    : correct ? "Le navigateur n'a pas pu enregistrer ce prix."
    : "Indiquez un nom et un prix supérieur à 0.";
  if (garde) viderFormulaireTarif();
});

// ---------- PDF ----------

// Raccourci : le texte d'une case, sans espaces inutiles
function texteDe(id) {
  return document.getElementById(id).value.trim();
}

// Ce qui compte dans une sauvegarde : un changement doit rappeler d'en faire une
const CLES_SAUVEES = /^(ent-.*|dernier-numero|devis|catalogue|achats|stock|metiers|metier-autre)$/;

// La mémoire du navigateur (localStorage). Si elle est bloquée, la page marche quand même
function lireMemoire(cle) {
  try { return localStorage.getItem(cle); } catch (erreur) { return null; }
}
function ecrireMemoire(cle, valeur) {
  const nouveau = CLES_SAUVEES.test(cle) && lireMemoire(cle) !== valeur;
  try { localStorage.setItem(cle, valeur); } catch (erreur) { return; }
  if (nouveau) noterChangement();
}

// Avant, le téléphone et l'e-mail étaient dans une seule case : on les sépare une fois
const ancienContact = lireMemoire("ent-contact");
if (ancienContact && lireMemoire("ent-telephone") === null && lireMemoire("ent-email") === null) {
  const email = (ancienContact.match(/[^\s,;/]+@[^\s,;/]+/) || [""])[0];
  ecrireMemoire("ent-email", email);
  ecrireMemoire("ent-telephone", ancienContact.replace(email, "").replace(/^[\s,;/-]+|[\s,;/-]+$/g, ""));
}

// Retrouve les informations de l'entreprise, puis les garde à chaque changement
const entreprise = document.getElementById("entreprise");
for (const zone of entreprise.querySelectorAll("input, textarea")) {
  const valeur = lireMemoire(zone.id);
  if (valeur !== null) zone.value = valeur;
  zone.addEventListener("input", function () {
    ecrireMemoire(zone.id, zone.value);
  });
}

// Rappelle de remplir l'entreprise tant que son nom manque
function rappelerEntreprise() {
  document.getElementById("rappel-entreprise").hidden = Boolean(texteDe("ent-nom"));
}
entreprise.addEventListener("input", rappelerEntreprise);
rappelerEntreprise();

// Date du jour, et numéro qui suit celui du dernier PDF : 2026-001, 2026-002…
function dateDuJour() {
  const jour = new Date();
  return [jour.getFullYear(), jour.getMonth() + 1, jour.getDate()]
    .map((nombre) => String(nombre).padStart(2, "0")).join("-");
}
function numeroSuivant() {
  const annee = new Date().getFullYear();
  const dernier = (lireMemoire("dernier-numero") || "").match(/^(\d{4})-(\d+)$/);
  const suivant = dernier && Number(dernier[1]) === annee ? Number(dernier[2]) + 1 : 1;
  return annee + "-" + String(suivant).padStart(3, "0");
}
let devisModifie = null; // le numéro du devis enregistré qu'on est en train de modifier
document.getElementById("numero").value = numeroSuivant();
document.getElementById("date").value = dateDuJour();

// Lit les lignes, sans celles qui sont entièrement vides
function lireLignes() {
  return [...lignes.querySelectorAll(".ligne")].map(function (ligne, index) {
    const quantite = Number(ligne.querySelector(".quantite").value);
    const prix = Number(ligne.querySelector(".prix").value);
    const taux = Number(ligne.querySelector(".tva").value);
    const ht = arrondir(quantite * prix);
    return {
      numero: index + 1,
      description: ligne.querySelector(".description").value.trim(),
      quantite, prix, taux, ht,
      tva: arrondir(ht * taux / 100)
    };
  }).filter((ligne) => ligne.description || ligne.quantite || ligne.prix);
}

// Liste ce qui manque dans les informations de l'entreprise
function manqueEntreprise(avecContact = false) {
  const manque = [];
  if (!texteDe("ent-nom")) manque.push("le nom de l'entreprise");
  if (!texteDe("ent-adresse")) manque.push("l'adresse de l'entreprise");
  if (!/^\d{14}$/.test(texteDe("ent-siret").replace(/\s/g, ""))) manque.push("le SIRET (14 chiffres)");
  if (avecContact && !texteDe("ent-telephone")) manque.push("le téléphone de l'entreprise");
  if (avecContact && !texteDe("ent-email")) manque.push("l'e-mail de l'entreprise");
  if (manque.length) manque[manque.length - 1] += " (à compléter dans l'écran Entreprise)";
  return manque;
}

// Liste ce qui manque avant de créer le PDF
function verifier() {
  // Le téléphone et l'e-mail sont obligatoires dans l'information sur la rétractation
  const manque = manqueEntreprise(document.getElementById("retractation").checked);
  if (!texteDe("numero")) manque.push("le numéro du devis");
  if (!texteDe("date")) manque.push("la date");
  if (!(Number(texteDe("validite")) > 0)) manque.push("la durée de validité");
  if (!texteDe("client")) manque.push("le nom du client");
  if (!texteDe("client-adresse") && !texteDe("chantier")) manque.push("l'adresse du client ou des travaux");

  const travaux = lireLignes();
  if (!travaux.length) manque.push("au moins une ligne de travaux");
  for (const ligne of travaux) {
    if (!ligne.description || !(ligne.quantite > 0) || !(ligne.prix > 0)) manque.push("la ligne " + ligne.numero + " (incomplète)");
  }
  return manque;
}

// Ajoute une rangée à un tableau ; toutes les cases sauf la première sont des nombres
function ajouterRangee(tableau, cases) {
  const rangee = tableau.insertRow();
  cases.forEach(function (texte, index) {
    const cellule = rangee.insertCell();
    cellule.textContent = texte;
    if (index > 0) cellule.className = "nombre";
  });
  return rangee;
}

function infosEntreprise() {
  return [texteDe("ent-adresse"), "SIRET : " + texteDe("ent-siret"),
    texteDe("ent-telephone") && "Tél. : " + texteDe("ent-telephone"), texteDe("ent-email") && "E-mail : " + texteDe("ent-email")]
    .filter(Boolean).join("\n");
}

// Tout ce qui est écrit sur le devis du formulaire. On le garde avec le devis, pour pouvoir le faire signer
function lireContenu() {
  const assurance = texteDe("ent-assurance");
  return {
    numero: texteDe("numero"),
    date: texteDe("date"),
    validite: Number(texteDe("validite")),
    entreprise: texteDe("ent-nom"),
    infos: infosEntreprise(),
    client: texteDe("client"),
    adresse: texteDe("client-adresse"),
    chantier: texteDe("chantier") || texteDe("client-adresse"),
    mentions: [assurance && "Assurance décennale : " + assurance, texteDe("ent-mentions")].filter(Boolean).join("\n"),
    retractation: document.getElementById("retractation").checked ? contactRetractation() : "",
    lignes: lireLignes()
  };
}

// Les totaux, avec une TVA pour chaque taux utilisé
function totauxDe(liste) {
  const totaux = { ht: 0, tva: 0, ttc: 0, parTaux: new Map() };
  for (const ligne of liste) {
    totaux.ht = arrondir(totaux.ht + ligne.ht);
    totaux.tva = arrondir(totaux.tva + ligne.tva);
    totaux.parTaux.set(ligne.taux, arrondir((totaux.parTaux.get(ligne.taux) || 0) + ligne.tva));
  }
  totaux.ttc = arrondir(totaux.ht + totaux.tva);
  return totaux;
}

// Le titre de la page sert de nom au fichier PDF
function titrePdf(debut, contenu) {
  return (debut + " " + contenu.numero + " - " + contenu.client).replace(/[\\/:*?"<>|]/g, "-");
}

// Recopie un devis dans le document imprimable, avec sa signature s'il en a une
function remplirPdf(contenu, signature) {
  const ecrire = (id, texte) => { document.getElementById(id).textContent = texte; };
  ecrire("pdf-ent-nom", contenu.entreprise);
  ecrire("pdf-ent-infos", contenu.infos);
  ecrire("pdf-titre", "Devis n° " + contenu.numero);
  ecrire("pdf-dates", "Date : " + dateFrancaise(contenu.date) + "\nValable " + contenu.validite + " jours");
  ecrire("pdf-client", contenu.client + "\n" + contenu.adresse);
  ecrire("pdf-chantier", contenu.chantier);
  ecrire("pdf-mentions", contenu.mentions);
  ecrire("pdf-signature", signature ? texteSignature(contenu, signature)
    : "Date et signature du client, précédées de la mention « Bon pour accord » :");
  document.getElementById("pdf-avis-retractation").hidden = !contenu.retractation;
  const zoneRetractation = document.getElementById("pdf-retractation");
  zoneRetractation.hidden = !contenu.retractation;
  if (contenu.retractation) remplirRetractation(zoneRetractation, contenu);
  const image = document.getElementById("pdf-signature-image");
  image.hidden = !signature;
  if (signature && image.src !== signature.image) image.src = signature.image;

  const tableau = document.getElementById("pdf-lignes");
  const totaux = document.getElementById("pdf-totaux");
  tableau.textContent = "";
  totaux.textContent = "";

  const pourcentage = (taux) => taux.toLocaleString("fr-FR") + " %";
  for (const ligne of contenu.lignes) {
    ajouterRangee(tableau, [ligne.description, ligne.quantite.toLocaleString("fr-FR"), enEuros(ligne.prix), pourcentage(ligne.taux), enEuros(ligne.ht)]);
  }
  const { ht, ttc, parTaux } = totauxDe(contenu.lignes);
  ajouterRangee(totaux, ["Total HT", enEuros(ht)]);
  for (const [taux, montant] of parTaux) ajouterRangee(totaux, ["TVA " + pourcentage(taux), enEuros(montant)]);
  ajouterRangee(totaux, ["Total TTC", enEuros(ttc)]).className = "ttc";
}

// Remplit aussi le document si on imprime avec le menu du navigateur ou Ctrl+P
window.addEventListener("beforeprint", function () {
  if (document.body.dataset.ecran === "rapport") remplirRapportPdf();
  else if (document.body.dataset.ecran === "signature" && devisASigner) remplirPdf(devisASigner.contenu, devisASigner.signature);
  else remplirPdf(lireContenu());
});

// Vérifie le devis du formulaire et l'ajoute à « Mes devis ».
// Renvoie null s'il est refusé, sinon dit si le navigateur a pu l'enregistrer
function garderDevis() {
  const message = document.getElementById("message-pdf");
  const manque = verifier();
  message.classList.remove("bon");
  if (manque.length) {
    message.textContent = "Il manque : " + manque.join(", ") + ".";
    message.scrollIntoView({ block: "center" });
    return null;
  }
  // Un même numéro ne doit pas servir pour deux clients
  const existant = lireDevis().find((d) => d.numero === texteDe("numero"));
  if (existant && existant.client !== texteDe("client") && existant.numero !== devisModifie) {
    message.textContent = "Le numéro " + existant.numero + " est déjà pris par le devis de " + existant.client + ". Changez le numéro.";
    message.scrollIntoView({ block: "center" });
    return null;
  }
  if (existant && existant.signature) {
    message.textContent = "Le devis n° " + existant.numero + " est signé : il ne peut plus être modifié. Son PDF est dans « Mes devis ». Pour un autre devis, changez le numéro.";
    message.scrollIntoView({ block: "center" });
    return null;
  }
  const enregistre = enregistrerDevis();
  // Refaire le PDF d'un ancien devis ne doit pas faire reculer la numérotation
  if (texteDe("numero") > (lireMemoire("dernier-numero") || "")) ecrireMemoire("dernier-numero", texteDe("numero"));
  return enregistre;
}

document.getElementById("enregistrer-devis").addEventListener("click", function () {
  const enregistre = garderDevis();
  if (enregistre === null) return;
  const message = document.getElementById("message-pdf");
  message.classList.toggle("bon", enregistre);
  message.textContent = enregistre ? "Le devis n° " + texteDe("numero") + " est enregistré. Si le client a déjà reçu un PDF, envoyez-lui le nouveau."
    : "Le navigateur n'a pas pu enregistrer ce devis.";
});

document.getElementById("faire-signer").addEventListener("click", function () {
  const enregistre = garderDevis();
  if (enregistre === null) return;
  const message = document.getElementById("message-pdf");
  message.textContent = enregistre ? "" : "Le navigateur n'a pas pu enregistrer ce devis : il ne peut pas être signé ici.";
  if (enregistre) location.hash = "#signature=" + encodeURIComponent(texteDe("numero"));
});

document.getElementById("creer-pdf").addEventListener("click", function () {
  const enregistre = garderDevis();
  if (enregistre === null) return;
  const message = document.getElementById("message-pdf");
  message.classList.toggle("bon", enregistre);
  message.textContent = "Dans la fenêtre d'impression, choisissez « Enregistrer au format PDF ». "
    + (enregistre ? "Le devis est ajouté à « Mes devis »." : "Attention : le navigateur n'a pas pu l'ajouter à « Mes devis ».");
  const contenu = lireContenu();
  document.title = titrePdf("Devis", contenu);
  remplirPdf(contenu);
  window.print();
});

// ---------- MES DEVIS ET RELANCES ----------

const JOURS_AVANT_RELANCE = 7;
const listeDevis = document.getElementById("liste-devis");

function lireDevis() {
  return lireListe("devis");
}

// Modifie un devis de la liste, puis met l'affichage à jour
function modifierDevis(numero, changement) {
  const liste = lireDevis();
  const devis = liste.find((d) => d.numero === numero);
  if (devis) changement(devis);
  ecrireMemoire("devis", JSON.stringify(liste));
  afficherDevis();
}

// Ajoute le devis du formulaire, ou remplace celui qui a le même numéro.
// Renvoie false si le navigateur n'a pas pu l'enregistrer
function enregistrerDevis() {
  const travaux = lireLignes();
  const liste = lireDevis();
  const ancien = liste.find((d) => d.numero === texteDe("numero"));
  const devis = {
    etat: "attente",
    relances: [],
    ...ancien,
    numero: texteDe("numero"),
    date: texteDe("date"),
    validite: Number(texteDe("validite")),
    client: texteDe("client"),
    email: texteDe("client-email"),
    telephone: texteDe("client-telephone"),
    lieu: texteDe("chantier") || texteDe("client-adresse"),
    travaux: travaux.map((ligne) => ligne.description).join(", "),
    ttc: arrondir(travaux.reduce((somme, ligne) => somme + ligne.ht + ligne.tva, 0)),
    contenu: lireContenu()
  };
  const texte = JSON.stringify([...liste.filter((d) => d !== ancien), devis]);
  ecrireMemoire("devis", texte);
  afficherDevis();
  return lireMemoire("devis") === texte;
}

// Prévient si le devis du formulaire n'est pas dans la liste, ou s'il a changé depuis son PDF
function signalerDevisEnCours() {
  const ttc = arrondir(lireLignes().reduce((somme, ligne) => somme + ligne.ht + ligne.tva, 0));
  const enregistre = lireDevis().find((d) => d.numero === texteDe("numero") && (d.client === texteDe("client") || d.numero === devisModifie));
  let texte = "";
  if (ttc && !enregistre) {
    texte = "Le devis en cours (n° " + texteDe("numero") + ", " + enEuros(ttc)
      + " TTC) n'est pas encore dans cette liste. Créez son PDF pour l'ajouter.";
  } else if (ttc && enregistre.signature) {
    texte = "Le devis n° " + enregistre.numero + " est signé. Pour en faire un autre, touchez « Effacer et recommencer » dans l'écran Devis.";
  } else if (ttc && enregistre.ttc !== ttc) {
    texte = "Le devis n° " + enregistre.numero + " a changé : " + enEuros(ttc) + " TTC au lieu de "
      + enEuros(enregistre.ttc) + ". Refaites le PDF pour mettre à jour la relance.";
  }
  document.getElementById("devis-en-cours").textContent = texte;
}
document.getElementById("numero").addEventListener("input", signalerDevisEnCours);
document.getElementById("client").addEventListener("input", signalerDevisEnCours);

// Nombre de jours entre deux dates écrites « 2026-12-27 »
function joursEntre(debut, fin) {
  return Math.round((Date.parse(fin) - Date.parse(debut)) / 86400000);
}

function dateFrancaise(date) {
  return date.split("-").reverse().join("/");
}

// À relancer : en attente, et sans nouvelles depuis 7 jours
function aRelancer(devis) {
  const dernierContact = devis.relances[devis.relances.length - 1] || devis.date;
  return devis.etat === "attente" && joursEntre(dernierContact, dateDuJour()) >= JOURS_AVANT_RELANCE;
}

function estExpire(devis) {
  return joursEntre(devis.date, dateDuJour()) > devis.validite;
}

function messageRelance(devis) {
  return "Bonjour " + devis.client + ",\n\n"
    + "Je me permets de revenir vers vous au sujet du devis n° " + devis.numero
    + " du " + dateFrancaise(devis.date) + ", d'un montant de " + enEuros(devis.ttc) + " TTC.\n\n"
    + (estExpire(devis)
      ? "Sa durée de validité est dépassée, mais je peux vous l'actualiser si votre projet est toujours d'actualité.\n\n"
      : "Avez-vous pu en prendre connaissance ? Je reste disponible pour répondre à vos questions.\n\n")
    + "Cordialement,\n" + [texteDe("ent-nom"), texteDe("ent-telephone"), texteDe("ent-email")].filter(Boolean).join("\n");
}

// Met un numéro français au format international : 06 12… devient 33612…
function telephoneInternational(telephone) {
  return telephone.replace(/\(0\)/g, "").replace(/\D/g, "").replace(/^00/, "").replace(/^0/, "33");
}

// Prépare les liens qui ouvrent l'e-mail, les SMS ou WhatsApp avec le message
function preparerLiens(carte, devis) {
  const texte = encodeURIComponent(carte.querySelector(".relance-texte").value);
  const telephone = telephoneInternational(devis.telephone);
  carte.querySelector(".relance-email").href = "mailto:" + encodeURIComponent(devis.email)
    + "?subject=" + encodeURIComponent("Votre devis n° " + devis.numero) + "&body=" + texte.replace(/%0A/g, "%0D%0A");
  carte.querySelector(".relance-sms").href = "sms:" + (telephone && "+" + telephone) + "?&body=" + texte;
  carte.querySelector(".relance-whatsapp").href = "https://wa.me/" + telephone + "?text=" + texte;
}

function creerCarte(devis) {
  const carte = document.getElementById("modele-devis").content.cloneNode(true).firstElementChild;
  const trouver = (classe) => carte.querySelector("." + classe);

  carte.dataset.etat = devis.etat;
  trouver("devis-titre").textContent = devis.client;
  trouver("devis-montant").textContent = enEuros(devis.ttc);
  trouver("devis-infos").textContent = "Devis n° " + devis.numero + " du " + dateFrancaise(devis.date) + ", montant TTC"
    + (devis.relances.length ? ". Relancé le " + devis.relances.map(dateFrancaise).join(", ") : "")
    + (devis.signature ? ". Signé le " + devis.signature.date : "");
  const delais = delaisRetractation(devis);
  if (delais && delais.fin >= dateDuJour()) trouver("devis-infos").textContent += ". Le client peut se rétracter jusqu'au " + dateFrancaise(delais.fin);
  // Les devis créés avant cet ajout n'ont pas de résumé des travaux
  trouver("devis-travaux").textContent = devis.travaux ? "Travaux : " + devis.travaux : "";
  trouver("devis-alerte").textContent = [aRelancer(devis) && "À relancer",
    devis.etat === "attente" && estExpire(devis) && "Validité dépassée"].filter(Boolean).join(" – ");

  trouver("devis-etat").value = devis.etat;
  trouver("devis-etat").addEventListener("change", function (evenement) {
    modifierDevis(devis.numero, (d) => { d.etat = evenement.target.value; });
  });

  // On ne relance que les devis en attente
  trouver("devis-relance").hidden = devis.etat !== "attente";
  trouver("devis-relance").addEventListener("toggle", function (evenement) {
    if (!evenement.target.open) return;
    trouver("relance-texte").value = messageRelance(devis);
    preparerLiens(carte, devis);
  });
  trouver("relance-texte").addEventListener("input", () => preparerLiens(carte, devis));
  trouver("relance-faite").addEventListener("click", function () {
    modifierDevis(devis.numero, (d) => { d.relances.push(dateDuJour()); });
  });

  // Les devis créés avant la signature n'ont pas gardé leur contenu : on ne peut pas les faire signer
  const lienSignature = trouver("devis-signature");
  lienSignature.hidden = !devis.contenu || (devis.etat === "refuse" && !devis.signature);
  lienSignature.href = "#signature=" + encodeURIComponent(devis.numero);
  lienSignature.textContent = devis.signature ? "Ouvrir le devis signé" : "Faire signer le devis";

  const achats = achatsDuChantier(devis.numero);
  const lienAchats = trouver("devis-achats");
  lienAchats.hidden = devis.etat !== "accepte" && !achats.length;
  lienAchats.href = "#achats=" + encodeURIComponent(devis.numero);
  lienAchats.textContent = achats.length ? "Achats : " + enEuros(totalAchats(achats)) + " HT" : "Noter les achats du chantier";

  // Le rapport se fait quand le devis est accepté
  const lienRapport = trouver("devis-rapport");
  lienRapport.hidden = devis.etat !== "accepte";
  lienRapport.href = "#rapport=" + encodeURIComponent(devis.numero);
  lienRapport.textContent = devis.rapport ? "Ouvrir le rapport de chantier" : "Faire le rapport de fin de chantier";

  // Un devis signé ne change plus, mais on peut toujours en faire une copie
  trouver("devis-modifier").hidden = !devis.contenu || Boolean(devis.signature);
  trouver("devis-modifier").addEventListener("click", () => chargerDevis(devis, false));
  trouver("devis-copier").hidden = !devis.contenu;
  trouver("devis-copier").addEventListener("click", () => chargerDevis(devis, true));

  trouver("devis-supprimer").addEventListener("click", function () {
    if (!confirm("Supprimer le devis " + devis.numero + (devis.signature ? " signé" : "") + (devis.rapport ? " et son rapport" : "") + " de la liste ? C'est définitif.")) return;
    if (devis.rapport) supprimerRapport(devis.numero).catch(() => { /* rien à supprimer */ });
    ecrireMemoire("devis", JSON.stringify(lireDevis().filter((d) => d.numero !== devis.numero)));
    afficherDevis();
  });
  return carte;
}

// Enlève accents et majuscules, pour que « helene » trouve « Hélène »
function simplifier(texte) {
  return texte.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
}

// Le devis correspond-il à la recherche et au filtre choisis ?
function estVisible(devis) {
  const contenu = simplifier([devis.numero, devis.client, devis.travaux].join(" "));
  const mots = simplifier(texteDe("recherche")).split(/\s+/);
  const filtre = document.getElementById("filtre-etat").value;
  return mots.every((mot) => contenu.includes(mot))
    && (filtre === "tous" || (filtre === "relancer" ? aRelancer(devis) : devis.etat === filtre));
}
document.getElementById("recherche").addEventListener("input", afficherDevis);
document.getElementById("filtre-etat").addEventListener("change", afficherDevis);

// Affiche les devis : ceux à relancer d'abord, puis les plus récents
function afficherDevis() {
  const liste = lireDevis().sort((a, b) => aRelancer(b) - aRelancer(a)
    || b.date.localeCompare(a.date) || b.numero.localeCompare(a.numero));
  const visibles = liste.filter(estVisible);
  listeDevis.replaceChildren(...visibles.map(creerCarte));
  document.getElementById("nombre-devis").textContent = !liste.length ? ""
    : visibles.length ? visibles.length + " devis sur " + liste.length
    : "Aucun devis ne correspond. Changez la recherche ou le filtre.";
  signalerDevisEnCours();
  afficherSauvegarde();
  if (!liste.length) listeDevis.textContent = "Aucun devis pour l'instant. Créez le PDF d'un devis : il apparaîtra ici, prêt à être relancé.";

  const nombre = liste.filter(aRelancer).length;
  const pastille = document.getElementById("nombre-relances");
  pastille.textContent = nombre;
  pastille.hidden = nombre === 0;
  pastille.setAttribute("aria-label", nombre + " à relancer");
}

// Le formulaire contient-il un travail qui n'est pas dans « Mes devis » ?
function formulaireNonEnregistre() {
  const contenu = lireContenu();
  return Boolean(contenu.client || contenu.lignes.length)
    && !lireDevis().some((d) => JSON.stringify(d.contenu) === JSON.stringify(contenu));
}

// Remplit le formulaire avec un devis enregistré, pour le modifier ou pour en faire un nouveau
function chargerDevis({ contenu, email, telephone }, copie) {
  if (formulaireNonEnregistre()
    && !confirm("L'écran Devis contient un devis qui n'est pas enregistré. Le remplacer ?")) return;
  devisModifie = copie ? null : contenu.numero;
  const valeurs = {
    client: contenu.client,
    "client-adresse": contenu.adresse,
    "client-telephone": telephone,
    "client-email": email,
    chantier: contenu.chantier === contenu.adresse ? "" : contenu.chantier,
    numero: copie ? numeroSuivant() : contenu.numero,
    date: copie ? dateDuJour() : contenu.date,
    validite: contenu.validite
  };
  for (const [id, valeur] of Object.entries(valeurs)) document.getElementById(id).value = valeur;
  // Les devis d'avant la rétractation n'ont pas ce choix : on coche, par prudence
  document.getElementById("retractation").checked = contenu.retractation === undefined || Boolean(contenu.retractation);

  lignes.replaceChildren();
  for (const { description, quantite, prix, taux } of contenu.lignes) {
    const ligne = ajouterLigne();
    ligne.querySelector(".description").value = description;
    ligne.querySelector(".quantite").value = quantite;
    ligne.querySelector(".prix").value = prix;
    ligne.querySelector(".tva").value = taux;
  }
  document.getElementById("titre-devis").textContent = copie ? "Nouveau devis" : "Modification";
  document.getElementById("enregistrer-devis").hidden = copie;
  const message = document.getElementById("message-chargement");
  message.textContent = copie ? "Copie du devis n° " + contenu.numero + ". Vérifiez le client, les prix et la date."
    : "Vous modifiez le devis n° " + contenu.numero + " du " + dateFrancaise(contenu.date) + ". Changez la date si vous le renvoyez au client.";
  document.getElementById("message-pdf").textContent = "";
  calculer();
  location.hash = "#devis";
}

// Recharge la page : formulaire vide et numéro suivant
document.getElementById("nouveau-devis").addEventListener("click", function () {
  if (confirm("Commencer un nouveau devis ? Le formulaire sera vidé.")) location.reload();
});

// ---------- SAUVEGARDE ----------

const JOURS_AVANT_SAUVEGARDE = 7;

// Ce qu'on met dans le fichier, en plus des rapports : l'entreprise, la numérotation, les devis, le catalogue, les achats et le stock
function clesASauver() {
  const zones = [...entreprise.querySelectorAll("input, textarea")].map((zone) => zone.id);
  return [...zones, "dernier-numero", "devis", "catalogue", "achats", "stock", "metiers", "metier-autre"];
}

// Affiche la date de la dernière sauvegarde, et la rappelle s'il y a du nouveau depuis plusieurs jours
function afficherSauvegarde() {
  const date = lireMemoire("derniere-sauvegarde");
  document.getElementById("date-sauvegarde").textContent = date
    ? "Dernière sauvegarde : " + dateFrancaise(date) + "." : "Aucune sauvegarde pour l'instant.";
  document.getElementById("rappel-sauvegarde").hidden = !lireDevis().length
    || Boolean(date && (lireMemoire("a-sauver") === "non" || joursEntre(date, dateDuJour()) < JOURS_AVANT_SAUVEGARDE));
}

// Prépare le contenu du fichier. Renvoie null si les rapports ne peuvent pas être lus
async function creerSauvegarde() {
  let rapports;
  try {
    await enregistrerRapport();
    rapports = await lireRapports();
  } catch (erreur) {
    messageSauvegarde("Les rapports de chantier n'ont pas pu être lus. La sauvegarde n'est pas faite.", false);
    return null;
  }
  const donnees = {};
  for (const cle of clesASauver()) {
    const valeur = lireMemoire(cle);
    if (valeur !== null) donnees[cle] = valeur;
  }
  // Le fichier est assemblé morceau par morceau, car les photos prennent de la place
  const debut = JSON.stringify({ application: "devis-vocal", version: 2, date: dateDuJour(), donnees }).slice(0, -1);
  const morceaux = rapports.flatMap((r, index) => [index ? "," : "", JSON.stringify(r)]);
  return new Blob([debut, ',"rapports":[', ...morceaux, "]}"], { type: "application/json" });
}

document.getElementById("sauvegarder").addEventListener("click", async function () {
  await enregistrerRapport(); // avant de compter les changements
  const avant = changements;
  const contenu = await creerSauvegarde();
  if (!contenu) return;
  const lien = document.createElement("a");
  lien.href = URL.createObjectURL(contenu);
  lien.download = "devis-vocal-sauvegarde-" + dateDuJour() + ".json";
  lien.click();
  setTimeout(() => URL.revokeObjectURL(lien.href), 60000);

  noterSauvegarde(avant);
  messageSauvegarde("La copie de secours est dans vos téléchargements. Ne l'ouvrez pas : elle ne se lit pas. Pour l'utiliser un jour, touchez « Restaurer un fichier ». Envoyez-vous-la par e-mail ou mettez-la dans votre Drive.", true);
});

function messageSauvegarde(texte, bon) {
  const message = document.getElementById("message-sauvegarde");
  message.classList.toggle("bon", bon);
  message.textContent = texte;
}

// Vérifie qu'un fichier est bien une sauvegarde complète. Renvoie null sinon
function lireSauvegarde(texte) {
  try {
    // Les premières sauvegardes n'avaient pas de rapports
    const { application, date, donnees, rapports = [] } = JSON.parse(texte);
    const devis = JSON.parse(donnees.devis || "[]");
    const catalogue = JSON.parse(donnees.catalogue || "[]");
    const achats = JSON.parse(donnees.achats || "[]");
    const stock = JSON.parse(donnees.stock || "[]");
    const estTexte = (valeur) => typeof valeur === "string";
    const estImage = (valeur) => estTexte(valeur) && /^data:image\/(jpeg|png);base64,/.test(valeur);
    const estDate = (valeur) => estTexte(valeur) && /^\d{4}-\d{2}-\d{2}$/.test(valeur);
    const estContenu = (c) => [c.numero, c.entreprise, c.infos, c.client, c.adresse, c.chantier, c.mentions].every(estTexte)
      && estDate(c.date) && Number.isFinite(c.validite) && estTexte(c.retractation ?? "")
      && c.lignes.every((l) => estTexte(l.description) && [l.quantite, l.prix, l.taux, l.ht, l.tva].every(Number.isFinite));
    const estSignature = (s) => estImage(s.image) && estTexte(s.date) && estTexte(s.nom) && estTexte(s.immediat ?? "");
    const valable = application === "devis-vocal" && estDate(date)
      && Object.values(donnees).every(estTexte)
      && devis.every((d) => estTexte(d.numero) && estTexte(d.client) && estDate(d.date) && Number.isFinite(d.ttc)
        && ["attente", "accepte", "refuse"].includes(d.etat) && d.relances.every(estDate)
        && (!d.contenu || estContenu(d.contenu)) && (!d.signature || (d.contenu && estSignature(d.signature))))
      && catalogue.every((t) => estTexte(t.nom) && (t.unite === "" || UNITES.includes(t.unite))
        && Number.isFinite(t.prix) && Number.isFinite(t.taux))
      && achats.every((a) => [a.chantier, a.article, a.unite, a.magasin].every(estTexte) && estDate(a.date)
        && Number.isFinite(a.id) && a.quantite > 0 && a.prix > 0 && [a.quantite, a.prix].every(Number.isFinite))
      && stock.every((a) => estTexte(a.article) && estTexte(a.unite)
        && [a.id, a.quantite, a.mini].every((n) => Number.isFinite(n) && n >= 0))
      && rapports.every((r) => [r.numero, r.client, r.date, r.lieu, r.travaux, r.remarques, r.nomArtisan, r.nomClient].every(estTexte)
        && ["sans", "avec"].includes(r.resultat)
        && r.photos.every((photo) => estImage(photo.image) && estTexte(photo.legende) && ["avant", "apres"].includes(photo.moment))
        && [r.signatures.artisan, r.signatures.client].every((s) => s === null || (estImage(s.image) && estTexte(s.date))));
    return valable ? { date, donnees, devis, catalogue, achats, stock, rapports } : null;
  } catch (erreur) {
    return null;
  }
}

// Remplace les données de l'appareil. Si la mémoire est pleine, on remet les anciennes
function remplacerDonnees(donnees) {
  const cles = clesASauver();
  const anciennes = cles.map((cle) => [cle, lireMemoire(cle)]);
  const ecrire = function ([cle, valeur]) {
    if (valeur === null) localStorage.removeItem(cle);
    else localStorage.setItem(cle, valeur);
  };
  try {
    cles.map((cle) => [cle, donnees[cle] ?? null]).forEach(ecrire);
    return true;
  } catch (erreur) {
    try {
      cles.forEach((cle) => localStorage.removeItem(cle));
      anciennes.forEach(ecrire);
    } catch (blocage) { /* la mémoire est bloquée : rien n'a changé */ }
    return false;
  }
}

const fichierSauvegarde = document.getElementById("fichier-sauvegarde");
document.getElementById("restaurer").addEventListener("click", () => fichierSauvegarde.click());
fichierSauvegarde.addEventListener("change", async function () {
  const fichier = fichierSauvegarde.files[0];
  if (!fichier) return;
  const texte = await fichier.text();
  fichierSauvegarde.value = ""; // pour pouvoir choisir le même fichier une autre fois
  if (await restaurerTexte(texte)) location.reload();
});

// Remplace les données de l'appareil par celles d'une sauvegarde, après accord. Renvoie true si c'est fait
async function restaurerTexte(texte) {
  const sauvegarde = lireSauvegarde(texte);
  if (!sauvegarde) {
    messageSauvegarde("Ce fichier n'est pas une sauvegarde de Devis Vocal. Rien n'a été changé.", false);
    return false;
  }
  let anciens;
  try {
    anciens = await lireRapports();
  } catch (erreur) {
    messageSauvegarde("Ce navigateur ne peut pas enregistrer de rapports. Rien n'a été changé.", false);
    return false;
  }
  const compter = (devis, prix, achats, stock, rapports) => devis.length + " devis, " + prix.length + " prix, " + achats.length + " achat(s), " + stock.length + " article(s) en stock et " + rapports.length + " rapport(s).";
  const accord = confirm("Restaurer la sauvegarde du " + dateFrancaise(sauvegarde.date) + " ?\n\n"
    + "Elle contient : " + compter(sauvegarde.devis, sauvegarde.catalogue, sauvegarde.achats, sauvegarde.stock, sauvegarde.rapports) + "\n"
    + "Elle remplacera tout ce qui est sur cet appareil : " + compter(lireDevis(), lireListe("catalogue"), lireAchats(), lireStock(), anciens));
  if (!accord) return false;
  let reussi = false;
  try {
    await remplacerRapports(sauvegarde.rapports);
    reussi = remplacerDonnees(sauvegarde.donnees);
    if (!reussi) await remplacerRapports(anciens);
  } catch (erreur) { /* la base remet elle-même les anciens rapports */ }
  if (reussi) {
    ecrireMemoire("derniere-sauvegarde", sauvegarde.date);
    ecrireMemoire("a-sauver", "non");
  }
  if (!reussi) messageSauvegarde("La restauration n'a pas marché. Vos données actuelles sont gardées.", false);
  return reussi;
}

// ---------- ÉCRANS ----------

// Le menu change la fin de l'adresse (#devis, #suivi, #materiel, #catalogue, #entreprise) : on affiche l'écran demandé
function afficherEcran() {
  const demande = location.hash.slice(1).split("=")[0];
  const ecran = ["devis", "suivi", "catalogue", "entreprise", "materiel", "achats", "stock", "rapport", "signature"].includes(demande) ? demande : "devis";
  const menu = ["achats", "stock"].includes(ecran) ? "materiel" : ["rapport", "signature"].includes(ecran) ? "suivi" : ecran; // ils font partie de « Mes devis »
  document.body.dataset.ecran = ecran; // choisit aussi le document à imprimer
  if (session) arreterConversation();
  if (ecran !== "achats") fermerTicket();
  for (const vue of document.querySelectorAll(".vue")) vue.hidden = vue.id !== "vue-" + ecran;
  for (const lien of document.querySelectorAll(".menu a")) {
    if (lien.hash === "#" + menu) lien.setAttribute("aria-current", "page");
    else lien.removeAttribute("aria-current");
  }
  scrollTo(0, 0);
  enregistrerRapport();
  if (ecran === "rapport") ouvrirRapport(numeroDuRapport());
  if (ecran === "signature") ouvrirSignature(numeroDemande("signature"));
  if (ecran === "achats") ouvrirAchats(numeroDemande("achats"));
  if (ecran === "stock") ouvrirStock();
  if (ecran === "materiel") { // le stock a pu changer
    afficherMateriel();
    afficherBesoins();
  }
}
window.addEventListener("hashchange", afficherEcran);
afficherEcran();

// ---------- INSTALLATION ----------

// Garde une copie de la page pour l'ouvrir sans Internet (voir sw.js)
if ("serviceWorker" in navigator && location.protocol.startsWith("http")) {
  navigator.serviceWorker.register("sw.js").catch(() => { /* la page marche sans */ });
}

// Chrome prévient quand l'application peut être installée : on montre alors notre bouton
const zoneInstallation = document.getElementById("installation");
let invitation = null;
window.addEventListener("beforeinstallprompt", function (evenement) {
  evenement.preventDefault();
  invitation = evenement;
  zoneInstallation.hidden = false;
});
document.getElementById("installer").addEventListener("click", function () {
  if (invitation) invitation.prompt();
  invitation = null; // une invitation ne sert qu'une fois
  zoneInstallation.hidden = true;
});

// L'iPhone n'a pas ce bouton : on explique, sauf si l'application est déjà installée
document.getElementById("installation-iphone").hidden =
  !/iPhone|iPad/.test(navigator.userAgent) || navigator.standalone === true;

// Le devis commence avec une ligne vide
ajouterLigne();
afficherCatalogue();
afficherDevis();
demarrerMateriel();
demarrerMetiers();
demarrerDrive();
afficherStock();
