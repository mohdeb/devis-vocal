// ---------- MATÉRIEL DE PEINTURE ----------
// Calcule quoi acheter pour peindre des murs et des plafonds intérieurs.
// Ce sont des estimations : le rendement écrit sur le pot reste la référence.
// Ce fichier est lu avant app.js, et utilise ses petites fonctions (texteDe, lireMemoire, simplifier…)

const QUALITES = {
  economique: { rendement: 8, murs: "Peinture acrylique mate", aide: "Pour un petit budget, un garage ou une location. Se lave mal." },
  standard: { rendement: 10, murs: "Peinture acrylique velours lessivable", aide: "Bon équilibre pour des chambres et un salon." },
  superieure: { rendement: 12, murs: "Peinture velours lessivable, classe 1 (norme EN 13300)", aide: "Résiste aux lavages fréquents : cuisine, couloir, chambre d'enfant. Une sous-couche est ajoutée." }
};
const MARGE = 1.1;        // 10 % de plus, pour les pertes
const PORTE_M2 = 2;       // surface retirée des murs pour chaque ouverture
const FENETRE_M2 = 1.5;
const formulaireMateriel = document.getElementById("formulaire-materiel");
const zonesMateriel = [...formulaireMateriel.querySelectorAll("input, select")];
let listeMateriel = []; // les groupes affichés
const dejaCoches = new Set(lireOutilsPossedes()); // ce que l'artisan a déjà

function lireOutilsPossedes() {
  try { return JSON.parse(localStorage.getItem("outils")) || []; } catch (erreur) { return []; }
}

// 17 litres deviennent « 1 pot de 10 L + 1 pot de 5 L + 1 pot de 2,5 L »
function enPots(litres) {
  if (litres <= 1) return "1 pot de 1 L";
  let reste = Math.ceil(litres / 2.5 - 1e-9) * 2.5;
  const pots = [];
  for (const taille of [10, 5, 2.5]) {
    const nombre = Math.floor(reste / taille);
    reste -= nombre * taille;
    if (nombre) pots.push(nombre + (nombre > 1 ? " pots de " : " pot de ") + taille.toLocaleString("fr-FR") + " L");
  }
  return pots.join(" + ");
}

// Le calcul. Renvoie des groupes : produits, fournitures, outils
function calculerMateriel({ murs, plafond, etat, qualite, couleur, couches, rendement }) {
  const total = murs + plafond;
  const parLot = (surface, lot) => Math.max(1, Math.ceil(surface / lot - 1e-9));
  const pluriel = (nombre, mot, mots) => nombre + " " + (nombre > 1 ? mots : mot);
  const litres = (surface, passages, parLitre) => surface * passages / parLitre * MARGE;
  const enLitres = (volume) => "environ " + volume.toLocaleString("fr-FR", { maximumFractionDigits: 1 }) + " L";
  const produit = (nom, volume, detail) => ({ nom, quantite: enPots(volume), detail: enLitres(volume) + ", " + detail });
  const enCouches = pluriel(couches, "couche", "couches");

  const produits = [];
  if (murs) produits.push(produit(QUALITES[qualite].murs, litres(murs, couches, rendement), enCouches + " sur les murs"));
  if (plafond) produits.push(produit("Peinture mate spéciale plafond", litres(plafond, couches, rendement), enCouches + " au plafond"));
  const sousCouche = etat !== "bon" || couleur || qualite === "superieure";
  if (sousCouche) {
    produits.push(produit(etat === "neuf" ? "Sous-couche pour plaques de plâtre" : "Sous-couche universelle",
      litres(total, 1, 10), "1 couche"));
  }
  if (etat === "abime") {
    produits.push({ nom: "Enduit de rebouchage", quantite: parLot(total, 20) + " kg", detail: "trous et fissures" });
    produits.push({ nom: "Enduit de lissage", quantite: Math.ceil(total / 5) * 5 + " kg", detail: "1 passe fine, environ 1 kg par m²" });
  } else if (etat === "bon") {
    produits.push({ nom: "Enduit de rebouchage", quantite: parLot(total, 50) + " kg", detail: "petits trous" });
  }

  const passages = sousCouche ? 2 : 1; // on change de manchon entre la sous-couche et la peinture
  const fournitures = [
    { nom: "Ruban de masquage", quantite: pluriel(parLot(total, 25), "rouleau de 50 m", "rouleaux de 50 m") },
    { nom: "Bâche de protection", quantite: pluriel(parLot(plafond || murs / 2.5, 18), "bâche de 4 × 5 m", "bâches de 4 × 5 m") },
    { nom: "Papier abrasif grain 120", quantite: pluriel(parLot(total, etat === "abime" ? 5 : 15), "feuille", "feuilles") },
    { nom: "Manchons pour rouleau", quantite: pluriel(parLot(total, 60) * passages, "manchon", "manchons") }
  ];
  if (etat !== "neuf") fournitures.push({ nom: "Lessive pour murs avant peinture", quantite: "1 bidon" });
  fournitures.push({ nom: "Masque anti-poussière FFP2", quantite: "1 par personne", detail: "pour le ponçage" });

  const outils = ["Rouleau et perche", "Bac à peinture et grille", "Pinceau à rechampir", "Cale à poncer",
    ...(etat === "neuf" ? [] : ["Couteaux à enduire"]), "Escabeau", "Gants et lunettes de protection"].map((nom) => ({ nom, quantite: "" }));
  return [["Produits", produits], ["Fournitures", fournitures], ["Outils", outils]]
    .map(([titre, articles]) => ({ titre, articles }));
}

const nombreDe = (id) => Math.max(0, Number(document.getElementById(id).value) || 0);

function afficherMateriel() {
  const qualite = document.getElementById("mat-qualite").value;
  document.getElementById("mat-aide-qualite").textContent = QUALITES[qualite].aide;
  const demande = {
    murs: nombreDe("mat-murs"), plafond: nombreDe("mat-plafond"), qualite,
    etat: document.getElementById("mat-etat").value,
    couleur: document.getElementById("mat-couleur").checked,
    couches: nombreDe("mat-couches"), rendement: nombreDe("mat-rendement")
  };
  const manque = !(demande.murs || demande.plafond) ? "Indiquez une surface de murs ou de plafond : la liste apparaîtra ici."
    : !Number.isInteger(demande.couches) || !demande.couches || !demande.rendement ? "Indiquez un nombre de couches entier et un rendement supérieurs à 0." : "";
  document.getElementById("mat-manque").textContent = manque;
  document.getElementById("mat-resultat").hidden = Boolean(manque);
  listeMateriel = manque ? [] : calculerMateriel(demande);
  document.getElementById("mat-liste").replaceChildren(...listeMateriel.flatMap(function (groupe) {
    const titre = document.createElement("h3");
    titre.textContent = groupe.titre;
    const liste = document.createElement("ul");
    liste.className = "articles";
    liste.append(...groupe.articles.map((article) => creerArticle(article, groupe.titre === "Outils")));
    return [titre, liste];
  }));
  messageMateriel("");
}

function creerArticle(article, outil) {
  const element = document.createElement("li");
  const etiquette = document.createElement("label");
  etiquette.className = "case";
  const coche = document.createElement("input");
  coche.type = "checkbox";
  coche.checked = dejaCoches.has(article.nom);
  const texte = document.createElement("span");
  const nom = document.createElement("span");
  nom.textContent = article.nom;
  const quantite = document.createElement("strong");
  quantite.textContent = article.quantite;
  const detail = document.createElement("small");
  const enStock = lireStock().filter((a) => a.quantite > 0 && cleDuNom(a.article) === cleDuNom(article.nom)).map(enQuantite).join(", ");
  detail.textContent = [article.detail, enStock && "En stock : " + enStock].filter(Boolean).join(". ");
  texte.append(nom, quantite, detail);
  etiquette.append(coche, texte);
  element.append(etiquette);
  coche.addEventListener("change", function () {
    if (coche.checked) dejaCoches.add(article.nom);
    else dejaCoches.delete(article.nom);
    messageMateriel("");
    // Les outils servent à tous les chantiers : on s'en souvient
    if (!outil) return;
    const possedes = new Set(lireOutilsPossedes());
    if (coche.checked) possedes.add(article.nom);
    else possedes.delete(article.nom);
    ecrireMemoire("outils", JSON.stringify([...possedes]));
  });
  return element;
}

function messageMateriel(texte, bon = false) {
  const message = document.getElementById("message-materiel");
  message.classList.toggle("bon", bon);
  message.textContent = texte;
}

// ----- Les cases du formulaire

function garderFormulaire() {
  ecrireMemoire("materiel", JSON.stringify(Object.fromEntries(
    zonesMateriel.map((zone) => [zone.id, zone.type === "checkbox" ? zone.checked : zone.value]))));
}

function remplirZone(id, valeur) {
  document.getElementById(id).value = Math.round(valeur * 10) / 10 || "";
}

formulaireMateriel.addEventListener("submit", (evenement) => evenement.preventDefault());
formulaireMateriel.addEventListener("input", function (evenement) {
  const zone = evenement.target;
  if (zone.id === "mat-qualite") document.getElementById("mat-rendement").value = QUALITES[zone.value].rendement;
  if (zone.closest("#mat-piece")) {
    const [longueur, largeur, hauteur] = ["mat-longueur", "mat-largeur", "mat-hauteur"].map(nombreDe);
    if (longueur && largeur && hauteur) {
      remplirZone("mat-murs", Math.max(0, 2 * (longueur + largeur) * hauteur
        - nombreDe("mat-portes") * PORTE_M2 - nombreDe("mat-fenetres") * FENETRE_M2));
      remplirZone("mat-plafond", longueur * largeur);
    }
  }
  garderFormulaire();
  afficherMateriel();
});

// Additionne les m² de peinture intérieure du devis en cours
document.getElementById("mat-reprendre").addEventListener("click", function () {
  const surfaces = { murs: 0, plafond: 0 };
  for (const ligne of lireLignes()) {
    const nom = simplifier(ligne.description);
    if (!nom.includes("peint") || !ligne.description.includes("m²")) continue;
    if (/facade|exterieur|boiserie|porte|volet|parquet|\bsols?\b/.test(nom)) continue;
    surfaces[nom.includes("plafond") ? "plafond" : "murs"] += ligne.quantite;
  }
  const trouve = surfaces.murs || surfaces.plafond;
  if (trouve) {
    remplirZone("mat-murs", surfaces.murs);
    remplirZone("mat-plafond", surfaces.plafond);
    garderFormulaire();
    afficherMateriel();
  }
  const message = document.getElementById("mat-message-devis");
  message.classList.toggle("bon", Boolean(trouve));
  message.textContent = trouve ? "Surfaces reprises du devis en cours. Vérifiez-les."
    : "Aucune ligne de peinture intérieure en m² dans le devis en cours.";
});

// ----- Envoyer la liste

function texteMateriel() {
  const surfaces = [["mat-murs", "murs"], ["mat-plafond", "plafond"]].filter(([id]) => nombreDe(id))
    .map(([id, nom]) => nom + " " + nombreDe(id).toLocaleString("fr-FR") + " m²").join(", ");
  const groupes = listeMateriel.map(function ({ titre, articles }) {
    const restants = articles.filter((article) => !dejaCoches.has(article.nom));
    return restants.length && titre + "\n" + restants.map((a) => "- " + a.nom + (a.quantite && " : " + a.quantite)).join("\n");
  }).filter(Boolean);
  return groupes.length ? ["À acheter pour la peinture (" + surfaces + ")", ...groupes].join("\n\n") : "";
}

document.getElementById("mat-envoyer").addEventListener("click", function () {
  const text = texteMateriel();
  if (!text) {
    messageMateriel("Vous avez déjà tout : il n'y a rien à acheter.", true);
    return;
  }
  partagerTexte(text, messageMateriel);
});

// Ouvre le menu de partage du téléphone, ou copie le texte sur un ordinateur
async function partagerTexte(text, dire) {
  try {
    if (navigator.share) {
      await navigator.share({ text });
    } else {
      await navigator.clipboard.writeText(text);
      dire("La liste est copiée. Collez-la dans un message ou un e-mail.", true);
    }
  } catch (erreur) {
    if (erreur.name !== "AbortError") dire("Cet appareil n'a pas pu envoyer la liste.");
  }
}

// ----- Magasins : les liens ouvrent Maps ou Waze avec une recherche, autour de l'artisan ou d'une ville

function preparerMagasins() {
  const recherche = encodeURIComponent([texteDe("mat-magasin"), texteDe("mat-ville")].filter(Boolean).join(" "));
  document.getElementById("mat-maps").href = "https://www.google.com/maps/search/?api=1&query=" + recherche;
  document.getElementById("mat-waze").href = "https://waze.com/ul?q=" + recherche;
}
for (const id of ["mat-magasin", "mat-ville"]) document.getElementById(id).addEventListener("input", preparerMagasins);

// Appelée par app.js : retrouve le dernier calcul
function demarrerMateriel() {
  let garde = {};
  try { garde = JSON.parse(lireMemoire("materiel")) || {}; } catch (erreur) { /* on garde les valeurs de départ */ }
  for (const zone of zonesMateriel) {
    if (!(zone.id in garde)) continue;
    if (zone.type === "checkbox") zone.checked = garde[zone.id] === true;
    else zone.value = garde[zone.id];
    if (zone.tagName === "SELECT" && !zone.value) zone.selectedIndex = 0;
  }
  preparerMagasins();
  afficherMateriel();
}
