// ---------- ACHATS ET PRIX PAYÉS ----------
// L'artisan note ses achats pour chaque chantier. L'écran compare ensuite les prix payés selon les magasins.
// Ce fichier est lu avant app.js, et utilise ses petites fonctions (lireListe, cleDuNom, enEuros…)

const formulaireAchat = document.getElementById("formulaire-achat");
const choixChantier = document.getElementById("achat-chantier");
let achatModifie = null; // l'achat en cours de modification

const lireAchats = () => lireListe("achats");
const prixUnitaire = (achat) => achat.prix / achat.quantite;
const enPrixUnitaire = (achat) => enEuros(prixUnitaire(achat)) + " / " + achat.unite;
// « 10 litres », « 1 pièce », « 5 kg »
const enQuantite = ({ quantite, unite }) => quantite.toLocaleString("fr-FR") + " " + unite + (quantite >= 2 && /^[a-zè]{4,}$/.test(unite) ? "s" : "");
const totalAchats = (liste) => arrondir(liste.reduce((somme, achat) => somme + achat.prix, 0));
const achatsDuChantier = (numero) => lireAchats().filter((achat) => achat.chantier === numero);

// Renvoie false si le navigateur n'a pas pu enregistrer
function ecrireAchats(liste) {
  const texte = JSON.stringify(liste);
  ecrireMemoire("achats", texte);
  afficherAchats();
  afficherDevis(); // le total des achats est aussi écrit sur la carte du devis
  return lireMemoire("achats") === texte;
}

function messageAchat(texte, bon = false) {
  const message = document.getElementById("message-achat");
  message.classList.toggle("bon", bon);
  message.textContent = texte;
}

// ----- Choix du chantier

function ouvrirAchats(numero) {
  const devis = lireDevis().sort((a, b) => b.date.localeCompare(a.date));
  const options = [new Option("Aucun chantier : stock ou outils", "")];
  // Les chantiers acceptés, ceux qui ont déjà des achats, et celui qu'on vient d'ouvrir
  const avecAchats = new Set(lireAchats().map((achat) => achat.chantier).filter(Boolean));
  for (const d of devis) {
    if (d.etat === "accepte" || avecAchats.has(d.numero) || d.numero === numero) options.push(new Option(d.client + " – n° " + d.numero, d.numero));
    avecAchats.delete(d.numero);
  }
  for (const ancien of avecAchats) options.push(new Option("Devis supprimé – n° " + ancien, ancien));
  choixChantier.replaceChildren(...options);
  choixChantier.value = numero;
  if (choixChantier.selectedIndex < 0) choixChantier.selectedIndex = 0;
  viderFormulaireAchat();
  messageAchat("");
  afficherAchats();
}

choixChantier.addEventListener("change", function () {
  const { value } = choixChantier;
  history.replaceState(null, "", "#achats" + (value && "=" + encodeURIComponent(value)));
  if (!achatModifie) messageAchat("");
  proposerStock();
  afficherAchats();
});

// ----- Formulaire

// Garde le magasin et la date : un ticket a souvent plusieurs articles
function viderFormulaireAchat() {
  achatModifie = null;
  for (const id of ["achat-article", "achat-quantite", "achat-prix"]) document.getElementById(id).value = "";
  if (!texteDe("achat-date")) document.getElementById("achat-date").value = dateDuJour();
  document.getElementById("titre-achat").textContent = "Noter un achat";
  document.getElementById("annuler-achat").hidden = true;
  proposerStock();
  conseillerPrix();
}

// Un achat sans chantier va en général au stock. Quand on corrige un achat, le stock ne bouge pas
function proposerStock() {
  document.getElementById("achat-stock").checked = !choixChantier.value;
  document.getElementById("achat-choix-stock").hidden = Boolean(achatModifie);
}

// Pendant la frappe, rappelle le meilleur prix déjà payé pour cet article
function conseillerPrix() {
  const cle = cleDuNom(texteDe("achat-article"));
  const groupe = cle && comparerPrix(lireAchats()).find((g) => g.cle === cle + "|" + texteDe("achat-unite"));
  document.getElementById("achat-conseil").textContent = groupe
    ? "Dernier meilleur prix : " + enPrixUnitaire(groupe.prix[0]) + " chez " + groupe.prix[0].magasin + ", le " + dateFrancaise(groupe.prix[0].date) + "." : "";
}
formulaireAchat.addEventListener("input", conseillerPrix);
document.getElementById("annuler-achat").addEventListener("click", viderFormulaireAchat);

formulaireAchat.addEventListener("submit", function (evenement) {
  evenement.preventDefault();
  const achat = {
    id: achatModifie ? achatModifie.id : Date.now(),
    chantier: choixChantier.value,
    article: texteDe("achat-article"),
    quantite: Number(texteDe("achat-quantite")),
    unite: texteDe("achat-unite"),
    prix: arrondir(Number(texteDe("achat-prix"))),
    magasin: texteDe("achat-magasin"),
    date: texteDe("achat-date")
  };
  const manque = [];
  if (!cleDuNom(achat.article)) manque.push("l'article");
  if (!(achat.quantite > 0)) manque.push("la quantité");
  if (!(achat.prix > 0)) manque.push("le prix");
  if (!simplifier(achat.magasin)) manque.push("le magasin");
  if (!achat.date) manque.push("la date");
  if (manque.length) {
    messageAchat("Il manque : " + manque.join(", ") + ".");
    return;
  }
  const garde = ecrireAchats([...lireAchats().filter((a) => a.id !== achat.id), achat]);
  const pourStock = garde && !achatModifie && document.getElementById("achat-stock").checked;
  const enStock = pourStock && ajouterAuStock(achat);
  messageAchat(!garde ? "Le navigateur n'a pas pu enregistrer cet achat."
    : "« " + achat.article + " » est enregistré : " + enPrixUnitaire(achat) + "."
      + (enStock ? " Il est ajouté au stock." : pourStock ? " Attention : il n'a pas pu être ajouté au stock." : ""), garde && enStock === pourStock);
  if (garde) viderFormulaireAchat();
});

// ----- Affichage

function afficherAchats() {
  const tous = lireAchats();
  const liste = tous.filter((achat) => achat.chantier === choixChantier.value)
    .sort((a, b) => b.date.localeCompare(a.date) || b.id - a.id);
  document.getElementById("liste-achats").replaceChildren(...liste.map(creerAchat));

  // Le bilan du chantier. Les devis d'avant la signature n'ont pas gardé leur total HT
  const devis = lireDevis().find((d) => d.numero === choixChantier.value);
  const total = totalAchats(liste);
  const bilan = [["Achats HT", total]];
  if (devis && devis.contenu) {
    const { ht } = totauxDe(devis.contenu.lignes);
    bilan.unshift(["Devis HT", ht]);
    bilan.push(["Reste", arrondir(ht - total)]);
  }
  document.getElementById("bilan-achats").replaceChildren(...bilan.map(function ([nom, montant]) {
    const rangee = document.createElement("p");
    const valeur = document.createElement("span");
    valeur.textContent = enEuros(montant);
    rangee.append(nom, valeur);
    return rangee;
  }));
  document.getElementById("aide-bilan").hidden = bilan.length < 3;
  document.getElementById("achats-vide").hidden = liste.length > 0;

  // Les noms déjà utilisés sont proposés pendant la frappe, pour toujours écrire la même chose
  const proposer = (id, noms) => document.getElementById(id)
    .replaceChildren(...[...new Set(noms)].sort((a, b) => a.localeCompare(b, "fr")).map((nom) => new Option("", nom)));
  proposer("articles-connus", [...tous.map((a) => a.article), ...lireStock().map((a) => a.article), ...listeMateriel.flatMap((g) => g.articles.map((a) => a.nom))]);
  proposer("magasins-connus", tous.map((a) => a.magasin));
  afficherComparaison();
}

function creerAchat(achat) {
  const carte = document.getElementById("modele-tarif").content.cloneNode(true).firstElementChild;
  carte.classList.add("achat");
  carte.querySelector(".tarif-nom").textContent = achat.article;
  carte.querySelector(".tarif-prix").textContent = enEuros(achat.prix) + " HT";
  carte.querySelector(".tarif-tva").textContent = enQuantite(achat) + ", " + enPrixUnitaire(achat)
    + ". " + achat.magasin + ", le " + dateFrancaise(achat.date);
  carte.querySelector(".tarif-modifier").addEventListener("click", function () {
    achatModifie = achat;
    for (const cle of ["article", "quantite", "unite", "prix", "magasin", "date"]) document.getElementById("achat-" + cle).value = achat[cle];
    document.getElementById("titre-achat").textContent = "Modifier un achat";
    document.getElementById("annuler-achat").hidden = false;
    proposerStock();
    messageAchat("");
    conseillerPrix();
    formulaireAchat.scrollIntoView({ block: "center" });
  });
  carte.querySelector(".tarif-supprimer").addEventListener("click", function () {
    if (!confirm("Supprimer l'achat « " + achat.article + " » ? Votre stock ne changera pas.")) return;
    if (achatModifie && achatModifie.id === achat.id) viderFormulaireAchat();
    ecrireAchats(lireAchats().filter((a) => a.id !== achat.id));
    messageAchat("");
  });
  return carte;
}

// ----- Comparaison

// Pour chaque article, garde le dernier prix payé dans chaque magasin, du moins cher au plus cher
function comparerPrix(achats) {
  const groupes = new Map();
  for (const achat of [...achats].sort((a, b) => a.date.localeCompare(b.date) || a.id - b.id)) {
    const cle = cleDuNom(achat.article) + "|" + achat.unite;
    if (!groupes.has(cle)) groupes.set(cle, { cle, magasins: new Map() });
    const groupe = groupes.get(cle);
    groupe.nom = achat.article;
    groupe.magasins.set(simplifier(achat.magasin), achat); // le plus récent remplace l'ancien
  }
  return [...groupes.values()].map(({ cle, nom, magasins }) =>
    ({ cle, nom, prix: [...magasins.values()].sort((a, b) => prixUnitaire(a) - prixUnitaire(b)) }))
    .sort((a, b) => a.nom.localeCompare(b.nom, "fr"));
}

function afficherComparaison() {
  const mots = simplifier(texteDe("comparer-recherche")).split(/\s+/);
  const groupes = comparerPrix(lireAchats());
  const visibles = groupes.filter((groupe) => mots.every((mot) => simplifier(groupe.nom).includes(mot)));
  document.getElementById("comparer-vide").textContent = !groupes.length ? "Notez vos premiers achats : la comparaison apparaîtra ici."
    : visibles.length ? "" : "Aucun article ne correspond.";
  document.getElementById("comparer-liste").replaceChildren(...visibles.flatMap(function ({ nom, prix }) {
    const titre = document.createElement("h3");
    titre.textContent = nom;
    const liste = document.createElement("ul");
    liste.className = "lignes-signees";
    liste.append(...prix.map(function (achat, index) {
      const element = document.createElement("li");
      const magasin = document.createElement("a");
      const montant = document.createElement("strong");
      const detail = document.createElement("small");
      magasin.textContent = achat.magasin;
      magasin.href = "https://www.google.com/maps/search/?api=1&query=" + encodeURIComponent(achat.magasin);
      magasin.target = "_blank";
      magasin.rel = "noopener";
      montant.textContent = enPrixUnitaire(achat);
      const ecart = Math.round((prixUnitaire(achat) / prixUnitaire(prix[0]) - 1) * 100);
      const rang = prix.length < 2 ? "Un seul magasin" : ecart < 1 ? "Le moins cher" : "+ " + ecart + " %";
      if (prix.length > 1 && ecart < 1) element.className = "moins-cher";
      detail.textContent = rang + ". Payé le " + dateFrancaise(achat.date) + " pour " + enQuantite(achat);
      element.append(magasin, montant, detail);
      return element;
    }));
    return [titre, liste];
  }));
}
document.getElementById("comparer-recherche").addEventListener("input", afficherComparaison);
