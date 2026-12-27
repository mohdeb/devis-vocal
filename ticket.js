// ---------- TICKET EN PHOTO ----------
// Lit le texte d'une photo avec Tesseract (dossier ocr), directement sur l'appareil : la photo n'est envoyée nulle part.
// L'artisan vérifie toujours le résultat avant de l'enregistrer dans les achats.
// Ce fichier est lu après achats.js et avant app.js

const ENSEIGNES = ["Leroy Merlin", "Castorama", "Brico Dépôt", "Bricomarché", "Bricorama", "Mr Bricolage", "Brico Cash", "Weldom",
  "Point P", "Gedimat", "BigMat", "Tout Faire", "Tollens", "Zolpan", "Seigneurie Gauthier", "Unikalo", "Sikkens", "Theodore",
  "Cedeo", "Rexel", "Würth", "Lapeyre", "Screwfix", "Chausson Matériaux", "Couleurs de Tollens", "Peintures de Paris"];

const vueTicket = document.getElementById("ticket");
const formulaireTicket = document.getElementById("formulaire-ticket");
let lectureTicket = 0;    // change à chaque nouvelle lecture ou annulation : une lecture dépassée est ignorée
let totalTicket = null;   // le total lu sur le ticket, pour contrôler la somme

// ----- Comprendre le texte du ticket

const MONTANT = "\\d{1,3}(?:[ .]\\d{3})+ ?[.,] ?\\d{2}|\\d{1,5} ?[.,] ?\\d{2}";

// « 1 234,50 » devient 1234.5
function lireMontant(texte) {
  const chiffres = texte.replace(/\D/g, "");
  return Number(chiffres.slice(0, -2) + "." + chiffres.slice(-2));
}

function dateDuTicket(texte) {
  const auPlusTot = (new Date().getFullYear() - 2) + "-01-01"; // plus vieux : sans doute une erreur de lecture
  for (const [, j, m, a] of texte.matchAll(/(?<!\d)(\d{2}) ?[/.-] ?(\d{2}) ?[/.-] ?(\d{4}|\d{2})(?!\d)/g)) {
    const date = (a.length === 2 ? "20" + a : a) + "-" + m + "-" + j;
    const existe = !Number.isNaN(Date.parse(date)) && new Date(date).toISOString().startsWith(date);
    if (existe && date <= dateDuJour() && date >= auPlusTot) return date;
  }
  return "";
}

// Une enseigne connue, sinon la première ligne qui ressemble à un nom
function magasinDuTicket(lignesLues, connus) {
  const coller = (texte) => simplifier(texte).replace(/[^a-z0-9]/g, "");
  const tout = coller(lignesLues.slice(0, 12).join(" "));
  const enseigne = [...connus, ...ENSEIGNES].filter((nom) => coller(nom).length > 3)
    .sort((a, b) => b.length - a.length).find((nom) => tout.includes(coller(nom)));
  return enseigne || (lignesLues.slice(0, 6).find((ligne) => (ligne.match(/\p{L}/gu) || []).length >= 4) || "").replace(/^[^\p{L}\d]+|[^\p{L}\d]+$/gu, "");
}

// Enlève les codes-barres et les signes inutiles autour du nom
function nettoyerArticle(texte) {
  return texte.replace(/(?<!\S)\d{6,}(?!\S)/g, " ").replace(/€|\bEUR\b/g, " ").replace(/\s+/g, " ")
    .replace(/^[^\p{L}\d]+|[^\p{L}\d²)%]+$/gu, "")
    .replace(/^\p{L} (?=\p{L}{2})| [À-ÿ]$/gu, ""); // une lettre seule au bord est presque toujours une tache
}

// « PEINT BLC 10L » acheté 2 fois : 20 litres. Sans contenance reconnue, on compte des pièces
function contenance(nom, nombre) {
  const trouve = nom.match(/(?<![\d.,\p{L}])(\d+(?:[.,]\d+)?) ?(litres?|kilos?|ml|cl|kg|l)(?![\p{L}\d])/iu);
  if (!trouve) return { quantite: nombre, unite: "pièce" };
  const taille = Number(trouve[1].replace(",", "."));
  const mesure = trouve[2].toLowerCase();
  const diviseur = mesure === "ml" ? 1000 : mesure === "cl" ? 100 : 1;
  if (!taille) return { quantite: nombre, unite: "pièce" };
  return { quantite: Math.round(nombre * taille / diviseur * 1000) / 1000, unite: mesure.startsWith("k") ? "kg" : "litre" };
}

// Transforme le texte lu en magasin, date, articles et total
function analyserTicket(texte, connus = []) {
  const lignesLues = texte.split("\n")
    .map((ligne) => ligne.replace(/(?<![\d.,])(0[.,]5|2[.,]5|1|3|5|10|12|15)1,? (?=\d+ ?[.,] ?\d{2}\D*$)/g, "$1L ") // « 10L » est souvent lu « 101, »
      .replace(/(?<=\d)[oO](?=[\d.,])|(?<=[.,]\d?)[oO](?=\d|\b)/g, "0").replace(/[|_~]/g, " ").replace(/\s+/g, " ").trim())
    .filter(Boolean);
  // Un montant en fin de ligne. Après lui, on accepte quelques signes parasites, mais pas une unité comme dans « 2,50 L »
  const finDeLigne = new RegExp("(?<![\\d.,])(- ?)?(" + MONTANT + ")(?!\\d| ?(?:l|ml|cl|kg|g|m|cm|mm|m²|%)(?![\\p{L}\\d])) ?(-)?(?:[^\\p{L}\\d]*\\p{L}){0,3}[^\\p{L}\\d]*$", "iu");
  const finDeTotal = new RegExp("(?<![\\d.,])(" + MONTANT + ")(?!\\d)[^\\d]{0,8}$");
  const multiplication = new RegExp("(?<![\\d.,\\p{L}])(\\d{1,3}(?:[.,]\\d{1,3})?) ?[xX×*] ?(" + MONTANT + ")(?![.,\\d]) ?(?:€|EUR)?", "u");
  const articles = [];
  const totaux = [];
  let totalHt = null;
  let enAttente = ""; // un nom écrit sur la ligne au-dessus de son prix
  let fini = false;

  for (const ligne of lignesLues) {
    const simple = simplifier(ligne);
    const fin = ligne.match(finDeLigne);
    const montant = fin ? lireMontant(fin[2]) : null;
    const total = ligne.match(finDeTotal);
    const montantTotal = total ? lireMontant(total[1]) : 0;
    if (/\btota[l1i]|\bnet a payer|\ba payer|\bmontant du\b/.test(simple)) {
      if (montantTotal && /\bh\.? ?t\b/.test(simple)) totalHt = totalHt ?? montantTotal;
      else if (montantTotal && !/tva|sous|remise|article/.test(simple)) totaux.push(montantTotal);
      if (articles.length && !/sous/.test(simple)) fini = true;
      enAttente = "";
      continue;
    }
    // Le paiement répète le total : utile si le total est mal lu
    if (fini && montantTotal && /\bcb\b|carte|especes|cheque/.test(simple)) totaux.push(montantTotal);
    if (fini) continue;
    const estRemise = /remise|reduction|rabais/.test(simple);
    if (!estRemise && /\bt\.?v\.?a\b|carte bancaire|\bcb\b|especes|rendu|monnaie|siret|\bsiren\b|\btel\b|telephone|fidelite|\bdont\b|\bcaisse\b|\bheure\b/.test(simple)) {
      enAttente = "";
      continue;
    }

    const fois = ligne.match(multiplication);
    const nombre = fois ? Number(fois[1].replace(",", ".")) : 1;
    // Une remise s'enlève de l'article juste au-dessus
    if (fin && (fin[1] || fin[3] || estRemise)) {
      const dernierArticle = articles[articles.length - 1];
      if (dernierArticle && montant < dernierArticle.prix) dernierArticle.prix = arrondir(dernierArticle.prix - montant);
      enAttente = "";
      continue;
    }
    const reste = nettoyerArticle((fois ? ligne.replace(fois[0], " ") : ligne).replace(finDeLigne, " "));
    const nom = (reste.match(/\p{L}/gu) || []).length >= 3 ? reste : "";

    if (fois) {
      const prixLu = ligne.replace(fois[0], " ").match(finDeLigne);
      const prix = prixLu ? lireMontant(prixLu[2]) : arrondir(nombre * lireMontant(fois[2]));
      const precedent = articles[articles.length - 1];
      if (nom || enAttente) articles.push({ article: nom || enAttente, nombre, prix });
      // « 2 x 4,95 » écrit sous un article déjà compté 9,90 : c'est seulement le détail
      else if (precedent && Math.abs(precedent.prix - prix) < 0.02) precedent.nombre = nombre;
      enAttente = "";
    } else if (montant !== null) {
      if ((nom || enAttente) && montant) articles.push({ article: nom || enAttente, nombre: 1, prix: montant });
      enAttente = "";
    } else {
      enAttente = nom;
    }
  }

  const somme = arrondir(articles.reduce((s, a) => s + a.prix, 0));
  const ecart = (montant) => Math.abs(somme - montant);
  const total = totaux.sort((a, b) => ecart(a) - ecart(b))[0] ?? null;
  // Les prix des articles sont en HT si leur somme est plus proche du total HT
  const enHt = totalHt !== null && (total === null || ecart(totalHt) < ecart(total));
  return {
    magasin: magasinDuTicket(lignesLues, connus),
    date: dateDuTicket(texte),
    total: enHt ? totalHt : total,
    enHt,
    articles: articles.map(({ article, nombre, prix }) => ({ article, prix, ...contenance(article, nombre) }))
  };
}

// ----- Lire la photo

// Tesseract est gros (environ 5 Mo) : on le charge seulement au premier ticket
function chargerTesseract() {
  if (window.Tesseract) return Promise.resolve();
  return new Promise(function (fini, echec) {
    const script = document.createElement("script");
    script.src = "ocr/tesseract.min.js";
    script.onload = fini;
    script.onerror = () => { script.remove(); echec(new Error("chargement")); };
    document.head.append(script);
  });
}

// Met la photo à une bonne taille et en gris : le texte se lit mieux
async function preparerPhoto(fichier) {
  const image = await createImageBitmap(fichier);
  const echelle = Math.min(1600 / image.width, 3600 / image.height, 2);
  const toile = document.createElement("canvas");
  toile.width = Math.round(image.width * echelle);
  toile.height = Math.round(image.height * echelle);
  const dessin = toile.getContext("2d");
  dessin.drawImage(image, 0, 0, toile.width, toile.height);
  image.close();
  const pixels = dessin.getImageData(0, 0, toile.width, toile.height);
  for (let i = 0; i < pixels.data.length; i += 4) {
    const gris = 0.3 * pixels.data[i] + 0.59 * pixels.data[i + 1] + 0.11 * pixels.data[i + 2];
    pixels.data[i] = pixels.data[i + 1] = pixels.data[i + 2] = gris;
  }
  dessin.putImageData(pixels, 0, 0);
  return toile;
}

// La somme des articles est-elle le total du ticket ?
function totalJuste(somme, total) {
  return total !== null && Math.abs(somme - total) < 0.05;
}

// Lit le ticket. Si la somme n'est pas le total, relit la photo en la redressant, et garde la meilleure lecture
async function lireTicket(toile, connus, avancer) {
  await chargerTesseract();
  const dossier = new URL("ocr/", document.baseURI).href;
  const lecteurTexte = await Tesseract.createWorker("fra", 1, {
    workerPath: dossier + "worker.min.js",
    corePath: dossier + "tesseract-core-simd-lstm.wasm.js",
    langPath: dossier.replace(/\/$/, ""),
    workerBlobURL: false,
    logger: ({ status, progress }) => { if (status === "recognizing text") avancer(progress); },
    errorHandler: () => { /* l'erreur arrive aussi dans lirePhoto */ }
  });
  try {
    // 6 : un seul bloc de lignes, comme un ticket. 2 : supporte les ombres sur la photo
    await lecteurTexte.setParameters({ tessedit_pageseg_mode: "6", thresholding_method: "2" });
    let meilleur = null;
    let note = -1;
    for (const rotateAuto of [false, true]) {
      const { data } = await lecteurTexte.recognize(toile, { rotateAuto });
      const ticket = analyserTicket(data.text, connus);
      if (totalJuste(totalAchats(ticket.articles), ticket.total)) return ticket;
      const nouvelle = ticket.articles.length + (ticket.total === null ? 0 : 0.5);
      if (nouvelle > note) [meilleur, note] = [ticket, nouvelle];
    }
    return meilleur;
  } finally {
    lecteurTexte.terminate();
  }
}

function messageTicket(texte, bon = false) {
  const message = document.getElementById("message-ticket");
  message.classList.toggle("bon", bon);
  message.textContent = texte;
}

async function lirePhoto(fichier) {
  const lecture = ++lectureTicket;
  formulaireTicket.hidden = true;
  document.getElementById("ticket-arreter").hidden = false;
  messageTicket("Préparation de la lecture… La première fois peut être plus longue.", true);
  try {
    const toile = await preparerPhoto(fichier);
    const ticket = await lireTicket(toile, lireAchats().map((a) => a.magasin), function (progres) {
      if (lecture === lectureTicket) messageTicket("Lecture du ticket : " + Math.round(progres * 100) + " %", true);
    });
    if (lecture !== lectureTicket) return;
    afficherTicket(ticket, toile);
  } catch (erreur) {
    if (lecture !== lectureTicket) return;
    messageTicket("Le ticket n'a pas pu être lu. Vérifiez votre connexion Internet et la photo, puis réessayez.");
  }
  document.getElementById("ticket-arreter").hidden = true;
}

for (const choix of vueTicket.querySelectorAll("input[type=file]")) {
  choix.addEventListener("change", function () {
    const fichier = choix.files[0];
    choix.value = "";
    if (fichier) lirePhoto(fichier);
  });
}
vueTicket.addEventListener("click", function (evenement) {
  const bouton = evenement.target.closest("[data-ouvre]");
  if (bouton) document.getElementById(bouton.dataset.ouvre).click();
});

function fermerTicket() {
  lectureTicket++;
  formulaireTicket.hidden = true;
  document.getElementById("ticket-lignes").replaceChildren();
  document.getElementById("ticket-photo").removeAttribute("src");
  document.getElementById("ticket-arreter").hidden = true;
  messageTicket("");
}
document.getElementById("ticket-arreter").addEventListener("click", fermerTicket);
document.getElementById("ticket-annuler").addEventListener("click", fermerTicket);

// ----- Vérifier

const tauxTicket = () => Number(document.getElementById("ticket-taxe").value);
const horsTaxe = (prix) => arrondir(prix / (1 + tauxTicket() / 100));

function afficherTicket({ magasin, date, total, enHt, articles }, toile) {
  totalTicket = total;
  document.getElementById("ticket-photo").src = toile.toDataURL("image/jpeg", 0.7);
  document.getElementById("ticket-magasin").value = magasin;
  document.getElementById("ticket-date").value = date;
  document.getElementById("ticket-taxe").value = enHt ? "0" : "20";
  document.getElementById("ticket-stock").checked = !choixChantier.value;
  document.getElementById("ticket-lignes").replaceChildren(...articles.map(creerLigneTicket));
  formulaireTicket.hidden = false;
  messageTicket(articles.length ? "Vérifiez chaque ligne avec le ticket : la lecture peut se tromper."
    : "Aucun article reconnu. Reprenez la photo bien à plat, ou ajoutez les lignes à la main.");
  controlerTicket();
}

function creerLigneTicket({ article = "", quantite = "", unite = "pièce", prix = "" } = {}) {
  const ligne = document.getElementById("modele-ticket").content.cloneNode(true).firstElementChild;
  const choixUnite = ligne.querySelector(".ticket-unite");
  choixUnite.append(...[...document.getElementById("achat-unite").options].map((o) => new Option(o.text, o.value)));
  ligne.querySelector(".ticket-article").value = article;
  ligne.querySelector(".ticket-quantite").value = quantite;
  choixUnite.value = unite;
  ligne.querySelector(".ticket-prix").value = prix;
  ligne.querySelector("button").addEventListener("click", function () {
    ligne.remove();
    controlerTicket();
  });
  return ligne;
}

document.getElementById("ticket-ajouter").addEventListener("click", function () {
  const ligne = creerLigneTicket();
  document.getElementById("ticket-lignes").append(ligne);
  controlerTicket();
  ligne.querySelector("input").focus();
});

function lignesDuTicket() {
  return [...document.querySelectorAll("#ticket-lignes .ticket-ligne")].map((ligne) => ({
    article: ligne.querySelector(".ticket-article").value.trim(),
    quantite: Number(ligne.querySelector(".ticket-quantite").value),
    unite: ligne.querySelector(".ticket-unite").value,
    prix: Number(ligne.querySelector(".ticket-prix").value)
  }));
}

// Compare la somme des lignes au total du ticket : c'est le meilleur moyen de voir une erreur de lecture
function controlerTicket() {
  const liste = lignesDuTicket();
  const somme = arrondir(liste.reduce((s, ligne) => s + ligne.prix, 0));
  const controle = document.getElementById("ticket-controle");
  const juste = totalJuste(somme, totalTicket);
  controle.classList.toggle("bon", juste);
  controle.textContent = "Somme des lignes : " + enEuros(somme) + ". "
    + (totalTicket === null ? "Le total du ticket n'a pas été lu : comparez vous-même."
      : juste ? "C'est bien le total du ticket."
      : "Total lu sur le ticket : " + enEuros(totalTicket) + ". Il y a une différence : vérifiez les lignes.");
  document.getElementById("ticket-enregistrer").textContent = "Enregistrer " + (liste.length > 1 ? "les " + liste.length + " achats" : "l'achat");
}
formulaireTicket.addEventListener("input", controlerTicket);

formulaireTicket.addEventListener("submit", function (evenement) {
  evenement.preventDefault();
  const magasin = texteDe("ticket-magasin");
  const date = texteDe("ticket-date");
  const liste = lignesDuTicket();
  const manque = [];
  if (!simplifier(magasin)) manque.push("le magasin");
  if (!date) manque.push("la date");
  if (!liste.length) manque.push("au moins une ligne");
  liste.forEach(function (ligne, index) {
    if (!cleDuNom(ligne.article) || !(ligne.quantite > 0) || !(horsTaxe(ligne.prix) > 0)) manque.push("la ligne " + (index + 1) + " (incomplète)");
  });
  if (manque.length) {
    messageTicket("Il manque : " + manque.join(", ") + ".");
    return;
  }
  const debut = Date.now();
  const nouveaux = liste.map((ligne, index) => ({
    id: debut + index, chantier: choixChantier.value, ...ligne, prix: horsTaxe(ligne.prix), magasin, date
  }));
  const dejaNote = nouveaux.some((n) => lireAchats().some((a) => a.date === n.date && a.prix === n.prix
    && cleDuNom(a.article) === cleDuNom(n.article) && simplifier(a.magasin) === simplifier(n.magasin)));
  if (dejaNote && !confirm("Un achat identique est déjà noté : même magasin, même date, même prix. Enregistrer quand même ce ticket ?")) return;

  if (!ecrireAchats([...lireAchats(), ...nouveaux])) {
    messageTicket("Le navigateur n'a pas pu enregistrer ce ticket.");
    return;
  }
  const pourStock = document.getElementById("ticket-stock").checked;
  const enStock = pourStock && nouveaux.map(ajouterAuStock).every(Boolean);
  fermerTicket();
  messageTicket(nouveaux.length + (nouveaux.length > 1 ? " achats enregistrés" : " achat enregistré") + " : " + enEuros(totalAchats(nouveaux)) + " HT."
    + (enStock ? " Ajouté au stock." : pourStock ? " Attention : le stock n'a pas pu être complété." : ""), enStock === pourStock);
});
