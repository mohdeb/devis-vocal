// ---------- STOCK ----------
// Ce qu'il reste au dépôt ou dans le camion, et ce qu'il faut racheter.
// Ce fichier est lu avant app.js, et utilise ses petites fonctions (lireListe, cleDuNom, texteDe…)

const formulaireStock = document.getElementById("formulaire-stock");
let stockModifie = null; // l'article en cours de modification

const lireStock = () => lireListe("stock");
const cleStock = (article) => cleDuNom(article.article) + "|" + article.unite;
const estBas = (article) => article.quantite <= article.mini;
const arrondirQuantite = (quantite) => Math.round(quantite * 1000) / 1000; // évite 0,30000000000000004

// Renvoie false si le navigateur n'a pas pu enregistrer
function ecrireStock(liste) {
  const texte = JSON.stringify(liste);
  ecrireMemoire("stock", texte);
  afficherStock();
  return lireMemoire("stock") === texte;
}

function messageStock(texte, bon = false) {
  const message = document.getElementById("message-stock");
  message.classList.toggle("bon", bon);
  message.textContent = texte;
}

// Ajoute une quantité (ou l'enlève si elle est négative) à un article déjà en stock
function changerQuantite(id, difference) {
  return ecrireStock(lireStock().map((article) => article.id === id
    ? { ...article, quantite: arrondirQuantite(article.quantite + difference) } : article));
}

// Appelée après un achat : complète l'article du même nom, ou le crée
function ajouterAuStock({ article, quantite, unite }) {
  const existant = lireStock().find((a) => cleStock(a) === cleStock({ article, unite }));
  return existant ? changerQuantite(existant.id, quantite)
    : ecrireStock([...lireStock(), { id: Math.max(Date.now(), ...lireStock().map((a) => a.id + 1)), article, unite, quantite, mini: 0 }]);
}

// ----- Formulaire

function viderFormulaireStock() {
  stockModifie = null;
  formulaireStock.reset();
  document.getElementById("titre-stock").textContent = "Ajouter un article";
  document.getElementById("annuler-stock").hidden = true;
}
document.getElementById("annuler-stock").addEventListener("click", viderFormulaireStock);
document.getElementById("stock-unite").append(...[...document.getElementById("achat-unite").options].map((o) => new Option(o.text, o.value)));

formulaireStock.addEventListener("submit", function (evenement) {
  evenement.preventDefault();
  const article = {
    id: stockModifie || Date.now(),
    article: texteDe("stock-article"),
    unite: texteDe("stock-unite"),
    quantite: arrondirQuantite(Number(texteDe("stock-quantite"))),
    mini: arrondirQuantite(Number(texteDe("stock-mini")))
  };
  const manque = [];
  if (!cleDuNom(article.article)) manque.push("l'article");
  if (!texteDe("stock-quantite") || !(article.quantite >= 0)) manque.push("la quantité");
  if (!(article.mini >= 0)) manque.push("une alerte à 0 ou plus");
  if (manque.length) {
    messageStock("Il manque : " + manque.join(", ") + ".");
    return;
  }
  const autres = lireStock().filter((a) => a.id !== article.id);
  if (autres.some((a) => cleStock(a) === cleStock(article))) {
    messageStock("« " + article.article + " » est déjà dans la liste. Changez sa quantité avec le bouton « Ajouter ».");
    return;
  }
  const garde = ecrireStock([...autres, article]);
  messageStock(garde ? "« " + article.article + " » est enregistré." : "Le navigateur n'a pas pu enregistrer cet article.", garde);
  if (garde) viderFormulaireStock();
});

// ----- Affichage

function afficherStock() {
  const tous = lireStock();
  const mots = simplifier(texteDe("stock-recherche")).split(/\s+/);
  const visibles = tous.filter((a) => mots.every((mot) => simplifier(a.article).includes(mot)))
    .sort((a, b) => estBas(b) - estBas(a) || a.article.localeCompare(b.article, "fr"));
  document.getElementById("liste-stock").replaceChildren(...visibles.map(creerStock));
  document.getElementById("stock-vide").textContent = !tous.length ? "Votre stock est vide. Ajoutez un article ici, ou cochez « Ajouter cette quantité à mon stock » quand vous notez un achat."
    : visibles.length ? "" : "Aucun article ne correspond.";
  const bas = tous.filter(estBas).length;
  document.getElementById("stock-envoyer").hidden = !bas;
  document.getElementById("lien-stock").textContent = "Mon stock" + (bas ? " (" + bas + " à racheter)" : "");
}
document.getElementById("stock-recherche").addEventListener("input", afficherStock);

const meilleurPrix = (article) => (comparerPrix(lireAchats()).find((g) => g.cle === cleStock(article)) || { prix: [] }).prix[0];

function creerStock(article) {
  const carte = document.getElementById("modele-stock").content.cloneNode(true).firstElementChild;
  const trouver = (classe) => carte.querySelector("." + classe);
  const bas = estBas(article);
  const achat = bas && meilleurPrix(article);
  trouver("tarif-nom").textContent = article.article;
  trouver("tarif-prix").textContent = enQuantite(article);
  trouver("devis-alerte").textContent = !bas ? "" : article.quantite ? "À racheter" : "Épuisé";
  trouver("aide").textContent = [article.mini && "Alerte à partir de " + enQuantite({ quantite: article.mini, unite: article.unite }) + ".",
    achat && "Meilleur prix payé : " + enPrixUnitaire(achat) + " chez " + achat.magasin + "."].filter(Boolean).join(" ");

  const zone = trouver("mouvement");
  function bouger(sens) {
    const quantite = Number(zone.value);
    const actuel = lireStock().find((a) => a.id === article.id);
    const message = trouver("message");
    message.dataset.etat = "erreur";
    if (!actuel) message.textContent = "Cet article n'est plus dans la liste.";
    else if (!(quantite > 0)) message.textContent = "Indiquez une quantité supérieure à 0.";
    else if (sens < 0 && quantite > actuel.quantite) message.textContent = "Il ne reste que " + enQuantite(actuel) + ".";
    else if (!changerQuantite(article.id, sens * quantite)) messageStock("Le navigateur n'a pas pu enregistrer ce changement.");
    else messageStock("");
  }
  trouver("stock-utiliser").addEventListener("click", () => bouger(-1));
  trouver("stock-ajouter").addEventListener("click", () => bouger(1));

  trouver("tarif-modifier").addEventListener("click", function () {
    stockModifie = article.id;
    for (const cle of ["article", "unite", "quantite", "mini"]) document.getElementById("stock-" + cle).value = article[cle];
    document.getElementById("titre-stock").textContent = "Modifier un article";
    document.getElementById("annuler-stock").hidden = false;
    messageStock("");
    formulaireStock.scrollIntoView({ block: "center" });
  });
  trouver("tarif-supprimer").addEventListener("click", function () {
    if (!confirm("Supprimer « " + article.article + " » du stock ?")) return;
    if (stockModifie === article.id) viderFormulaireStock();
    ecrireStock(lireStock().filter((a) => a.id !== article.id));
    messageStock("");
  });
  return carte;
}

// ----- Liste à racheter

document.getElementById("stock-envoyer").addEventListener("click", function () {
  const lignes = lireStock().filter(estBas).sort((a, b) => a.article.localeCompare(b.article, "fr")).map(function (article) {
    const achat = meilleurPrix(article);
    return "- " + article.article + " (reste " + enQuantite(article) + ")" + (achat ? " : " + achat.magasin + ", " + enPrixUnitaire(achat) + " HT" : "");
  });
  partagerTexte("À racheter pour le stock\n\n" + lignes.join("\n"), messageStock);
});

// Appelée à l'ouverture de l'écran
function ouvrirStock() {
  viderFormulaireStock();
  messageStock("");
  afficherAchats(); // met à jour les noms proposés pendant la frappe
  afficherStock();
}
