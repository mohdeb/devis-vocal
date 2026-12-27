// ---------- RAPPORT DE FIN DE CHANTIER ----------
// Un rapport par devis : photos, remarques et signatures.
// Ce fichier est lu avant app.js, et utilise ses petites fonctions (texteDe, dateDuJour…)

const PHOTOS_MAX = 20;
const COTE_PHOTO = 1280; // les photos sont réduites, pour ne pas remplir le téléphone
const vueRapport = document.getElementById("vue-rapport");
const contenuRapport = document.getElementById("rapport-contenu");
const zonesRapport = [...vueRapport.querySelectorAll("[data-champ]")];
let rapport = null;        // le rapport affiché
let rapportModifie = false;
let minuterieRapport = 0;

// ----- La base de données du navigateur (IndexedDB) : elle a assez de place pour des photos

function ouvrirBase() {
  return new Promise(function (fini, echec) {
    const demande = indexedDB.open("devis-vocal", 1);
    demande.onupgradeneeded = () => demande.result.createObjectStore("rapports", { keyPath: "numero" });
    demande.onsuccess = () => fini(demande.result);
    demande.onerror = () => echec(demande.error);
  });
}

// Fait une opération sur les rapports : tout est enregistré, ou rien
async function dansRapports(mode, action) {
  const base = await ouvrirBase();
  try {
    return await new Promise(function (fini, echec) {
      const transaction = base.transaction("rapports", mode);
      const demande = action(transaction.objectStore("rapports"));
      transaction.oncomplete = () => fini(demande && demande.result);
      transaction.onerror = transaction.onabort = () => echec(transaction.error);
    });
  } finally {
    base.close();
  }
}

const lireRapports = () => dansRapports("readonly", (rapports) => rapports.getAll());
const supprimerRapport = (numero) => dansRapports("readwrite", (rapports) => rapports.delete(numero));
const remplacerRapports = (liste) => dansRapports("readwrite", function (rapports) {
  rapports.clear();
  for (const element of liste) rapports.put(element);
});

// ----- Ouvrir et enregistrer

// Affiche le rapport d'un devis, en le préparant si c'est la première fois
async function ouvrirRapport(numero) {
  const devis = lireDevis().find((d) => d.numero === numero);
  if (!devis) {
    location.hash = "#suivi";
    return;
  }
  vueRapport.inert = true; // rien ne doit être tapé avant la fin du chargement
  messageRapport("");
  let garde;
  try {
    garde = await dansRapports("readonly", (rapports) => rapports.get(numero));
  } catch (erreur) {
    messageRapport("Ce navigateur ne peut pas enregistrer de rapport.");
    return;
  }
  if (numeroDuRapport() !== numero) return; // l'utilisateur est déjà parti ailleurs
  rapport = garde || {
    numero,
    client: devis.client,
    date: dateDuJour(),
    lieu: devis.lieu || "",
    travaux: devis.travaux ? devis.travaux.replaceAll(", ", "\n") : "",
    remarques: "",
    resultat: "sans",
    nomArtisan: texteDe("ent-nom"),
    nomClient: devis.client,
    photos: [],
    signatures: { artisan: null, client: null }
  };
  document.getElementById("rapport-devis").textContent = "Devis n° " + numero + ", " + rapport.client;
  for (const zone of zonesRapport) zone.value = rapport[zone.dataset.champ];
  for (const bloc of vueRapport.querySelectorAll(".dictee .message")) bloc.textContent = "";
  afficherPhotos();
  for (const signature of Object.values(SIGNATURES)) signature.afficher();
  vueRapport.inert = false;
}

// Le numéro écrit dans l'adresse : #rapport=2026-001
function numeroDuRapport() {
  const [ecran, numero] = location.hash.slice(1).split("=");
  return ecran === "rapport" ? decodeURIComponent(numero || "") : "";
}

function messageRapport(texte, bon = false) {
  const message = document.getElementById("message-rapport");
  message.classList.toggle("bon", bon);
  message.textContent = texte;
  if (texte) message.scrollIntoView({ block: "center" });
}

// Enregistre une demi-seconde après la dernière modification
function rapportChange() {
  rapportModifie = true;
  clearTimeout(minuterieRapport);
  minuterieRapport = setTimeout(enregistrerRapport, 500);
}

async function enregistrerRapport() {
  clearTimeout(minuterieRapport);
  if (!rapport || !rapportModifie) return true;
  const { numero } = rapport;
  const copie = structuredClone(rapport);
  rapportModifie = false;
  try {
    await dansRapports("readwrite", (rapports) => rapports.put(copie));
  } catch (erreur) {
    rapportModifie = true;
    messageRapport("Le rapport n'a pas pu être enregistré. Libérez de la place sur l'appareil.");
    return false;
  }
  const devis = lireDevis().find((d) => d.numero === numero);
  if (devis && !devis.rapport) modifierDevis(numero, (d) => { d.rapport = true; });
  return true;
}
// Le téléphone peut fermer la page quand on change d'application
document.addEventListener("visibilitychange", enregistrerRapport);

for (const zone of zonesRapport) {
  zone.addEventListener("input", function () {
    rapport[zone.dataset.champ] = zone.value;
    rapportChange();
  });
}

// ----- Dictée

vueRapport.addEventListener("click", function (evenement) {
  const bouton = evenement.target.closest(".dicter");
  if (bouton) lancer(bouton.closest(".dictee"), bouton, dicter);
});

// Ajoute la phrase dictée à la fin de la case
async function dicter(bloc, message) {
  const { numero } = rapport;
  afficherMessage(message, "Je vous écoute…", "ecoute");
  const { phrases, erreur } = await ecouter();
  if (rapport.numero !== numero) return;
  if (!phrases.length) {
    afficherMessage(message, erreur || (session.arretee ? "" : "Je n'ai rien entendu. Réessayez."), "erreur");
    return;
  }
  const zone = bloc.querySelector("textarea");
  const phrase = phrases[0].trim();
  zone.value = (zone.value.trim() ? zone.value.trimEnd() + "\n" : "") + phrase[0].toUpperCase() + phrase.slice(1);
  zone.dispatchEvent(new Event("input", { bubbles: true }));
  afficherMessage(message, "C'est ajouté. Vous pouvez dicter une autre phrase.", "bon");
}

// ----- Photos

// Réduit une photo et la transforme en texte, facile à enregistrer et à sauvegarder
async function reduirePhoto(fichier) {
  const image = await createImageBitmap(fichier);
  const echelle = Math.min(1, COTE_PHOTO / Math.max(image.width, image.height));
  const toile = document.createElement("canvas");
  toile.width = Math.round(image.width * echelle);
  toile.height = Math.round(image.height * echelle);
  toile.getContext("2d").drawImage(image, 0, 0, toile.width, toile.height);
  image.close();
  return toile.toDataURL("image/jpeg", 0.75);
}

for (const choix of vueRapport.querySelectorAll("input[type=file]")) {
  choix.addEventListener("change", async function () {
    const cible = rapport;
    const fichiers = [...choix.files];
    choix.value = "";
    let refusees = 0;
    messageRapport("");
    contenuRapport.inert = true;
    vueRapport.querySelector("#rapport-signatures").inert = true; // on ne signe pas pendant l'ajout
    for (const fichier of fichiers) {
      if (cible.photos.length >= PHOTOS_MAX) { refusees++; continue; }
      try {
        cible.photos.push({ moment: choix.dataset.moment, legende: "", image: await reduirePhoto(fichier) });
      } catch (erreur) {
        refusees++;
      }
    }
    contenuRapport.inert = false;
    vueRapport.querySelector("#rapport-signatures").inert = false;
    if (rapport !== cible) { // écran changé pendant l'ajout : on enregistre quand même
      await dansRapports("readwrite", (rapports) => rapports.put(cible)).catch(() => {});
      return;
    }
    afficherPhotos();
    rapportChange();
    if (refusees) messageRapport(refusees + " photo(s) non ajoutée(s) : format illisible, ou plus de " + PHOTOS_MAX + " photos.");
    // Demande au navigateur de ne pas effacer ces données quand il manque de place
    if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
  });
}
vueRapport.addEventListener("click", function (evenement) {
  const bouton = evenement.target.closest("[data-ouvre]");
  if (bouton) document.getElementById(bouton.dataset.ouvre).click();
});

function afficherPhotos() {
  for (const grille of vueRapport.querySelectorAll(".photos")) {
    const photos = rapport.photos.filter((photo) => photo.moment === grille.dataset.moment);
    grille.replaceChildren(...photos.map(creerPhoto));
  }
}

function creerPhoto(photo) {
  const carte = document.getElementById("modele-photo").content.cloneNode(true).firstElementChild;
  carte.querySelector("img").src = photo.image;
  const legende = carte.querySelector("input");
  legende.value = photo.legende;
  legende.addEventListener("input", function () {
    photo.legende = legende.value;
    rapportChange();
  });
  carte.querySelector("button").addEventListener("click", function () {
    if (!confirm("Supprimer cette photo du rapport ?")) return;
    rapport.photos.splice(rapport.photos.indexOf(photo), 1);
    afficherPhotos();
    rapportChange();
  });
  return carte;
}

// ----- Signatures au doigt

// Dès qu'une personne a signé, le contenu ne peut plus changer
function verrouillerRapport() {
  const signe = Boolean(rapport.signatures.artisan || rapport.signatures.client);
  contenuRapport.disabled = signe;
  document.getElementById("rapport-verrou").hidden = !signe;
}

function preparerSignature(bloc) {
  const qui = bloc.dataset.qui;
  const toile = bloc.querySelector("canvas");
  const dessin = toile.getContext("2d");
  const nom = bloc.querySelector("input");
  const effacer = bloc.querySelector("button");
  const etat = bloc.querySelector(".aide");
  let point = null;      // dernier point du trait en cours
  let longueur = 0;      // un simple appui par erreur n'est pas une signature
  let ouverte = true;    // une signature déjà enregistrée doit être effacée avant d'en refaire une

  function position(evenement) {
    const cadre = toile.getBoundingClientRect();
    return {
      x: (evenement.clientX - cadre.left) * toile.width / cadre.width,
      y: (evenement.clientY - cadre.top) * toile.height / cadre.height
    };
  }
  function vider() {
    dessin.clearRect(0, 0, toile.width, toile.height);
    longueur = 0;
  }
  function afficherEtat() {
    const signature = rapport.signatures[qui];
    etat.textContent = signature ? "Signé le " + signature.date : "Signez avec le doigt dans le cadre.";
    effacer.hidden = !signature;
    nom.disabled = Boolean(signature);
    verrouillerRapport();
  }

  toile.addEventListener("pointerdown", function (evenement) {
    if (!ouverte || !rapport) return;
    if (session) arreterConversation(); // la dictée ne doit plus rien ajouter
    toile.setPointerCapture(evenement.pointerId);
    point = position(evenement);
  });
  toile.addEventListener("pointermove", function (evenement) {
    if (!point) return;
    const suite = position(evenement);
    dessin.lineWidth = 4;
    dessin.lineCap = "round";
    dessin.strokeStyle = "#14213d";
    dessin.beginPath();
    dessin.moveTo(point.x, point.y);
    dessin.lineTo(suite.x, suite.y);
    dessin.stroke();
    longueur += Math.hypot(suite.x - point.x, suite.y - point.y);
    point = suite;
  });
  function finirTrait() {
    if (!point) return;
    point = null;
    if (longueur < 60) return;
    messageRapport(""); // un ancien message « il manque une signature » serait faux
    const heure = new Date().toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" });
    rapport.signatures[qui] = { image: toile.toDataURL("image/png"), date: dateFrancaise(dateDuJour()) + " à " + heure };
    afficherEtat();
    rapportChange();
  }
  toile.addEventListener("pointerup", finirTrait);
  toile.addEventListener("pointercancel", finirTrait);

  effacer.addEventListener("click", function () {
    if (!confirm("Effacer cette signature ?")) return;
    rapport.signatures[qui] = null;
    vider();
    ouverte = true;
    afficherEtat();
    rapportChange();
  });

  return {
    afficher() {
      const signature = rapport.signatures[qui];
      const cible = rapport;
      point = null;
      vider();
      ouverte = !signature;
      if (signature) {
        const image = new Image();
        image.onload = () => { if (rapport === cible && !ouverte) dessin.drawImage(image, 0, 0); };
        image.src = signature.image;
      }
      afficherEtat();
    }
  };
}
const SIGNATURES = {};
for (const bloc of vueRapport.querySelectorAll(".signataire")) SIGNATURES[bloc.dataset.qui] = preparerSignature(bloc);

// ----- PDF du rapport

function remplirRapportPdf() {
  if (!rapport) return;
  const ecrire = (id, texte) => { document.getElementById(id).textContent = texte; };
  ecrire("rap-ent-nom", texteDe("ent-nom"));
  ecrire("rap-ent-infos", infosEntreprise());
  ecrire("rap-dates", "Date : " + dateFrancaise(rapport.date) + "\nDevis n° " + rapport.numero);
  ecrire("rap-client", rapport.client);
  ecrire("rap-lieu", rapport.lieu);
  ecrire("rap-travaux", rapport.travaux);
  ecrire("rap-remarques", rapport.remarques || "Aucune.");
  ecrire("rap-resultat", "Le client déclare accepter les travaux "
    + (rapport.resultat === "avec" ? "avec les réserves écrites ci-dessus" : "sans réserve")
    + ", le " + dateFrancaise(rapport.date) + ".");

  for (const moment of ["avant", "apres"]) {
    const photos = rapport.photos.filter((photo) => photo.moment === moment);
    document.getElementById("rap-bloc-" + moment).hidden = !photos.length;
    document.getElementById("rap-" + moment).replaceChildren(...photos.map(function (photo) {
      const figure = document.createElement("figure");
      const image = new Image();
      image.src = photo.image;
      const legende = document.createElement("figcaption");
      legende.textContent = photo.legende;
      figure.append(image, legende);
      return figure;
    }));
  }
  for (const [qui, nom] of [["artisan", rapport.nomArtisan], ["client", rapport.nomClient]]) {
    const signature = rapport.signatures[qui];
    const image = document.getElementById("rap-image-" + qui);
    image.hidden = !signature;
    if (signature) image.src = signature.image;
    ecrire("rap-nom-" + qui, nom);
    ecrire("rap-date-" + qui, signature ? "Signé le " + signature.date : "");
  }
}

document.getElementById("creer-rapport").addEventListener("click", async function () {
  const manque = manqueEntreprise();
  if (!rapport.date) manque.push("la date de fin des travaux");
  if (!rapport.lieu.trim()) manque.push("l'adresse des travaux");
  if (!rapport.travaux.trim()) manque.push("les travaux réalisés");
  if (rapport.resultat === "avec" && !rapport.remarques.trim()) manque.push("les réserves du client, dans les remarques");
  if (manque.length) {
    messageRapport("Il manque : " + manque.join(", ") + ".");
    return;
  }
  if (!await enregistrerRapport()) return;
  const { artisan, client } = rapport.signatures;
  messageRapport("Dans la fenêtre d'impression, choisissez « Enregistrer au format PDF »."
    + (artisan && client ? "" : " Attention : il manque une signature."), Boolean(artisan && client));
  document.title = ("Rapport " + rapport.numero + " - " + rapport.client).replace(/[\\/:*?"<>|]/g, "-");
  remplirRapportPdf();
  // On attend que les photos soient prêtes, sinon elles manqueraient dans le PDF
  await Promise.all([...document.querySelectorAll("#rapport-pdf img:not([hidden])")].map((image) => image.decode().catch(() => {})));
  window.print();
});
