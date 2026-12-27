// ---------- SIGNATURES ----------
// Le cadre où l'on signe au doigt (aussi utilisé par le rapport), et l'écran de signature du devis.
// Ce fichier est lu en premier, et utilise les petites fonctions de app.js (texteDe, enEuros…)

// Le numéro écrit dans l'adresse : #signature=2026-001 ou #rapport=2026-001
function numeroDemande(nom) {
  const [ecran, numero] = location.hash.slice(1).split("=");
  return ecran === nom ? decodeURIComponent(numero || "") : "";
}

function maintenant() {
  const heure = new Date().toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" });
  return dateFrancaise(dateDuJour()) + " à " + heure;
}

// Permet de dessiner dans un cadre. « ouverte » dit si on peut signer, « fini » est appelée après chaque trait
function brancherToile(toile, ouverte, fini) {
  const dessin = toile.getContext("2d");
  let point = null;  // dernier point du trait en cours
  let longueur = 0;  // un simple appui par erreur n'est pas une signature

  function position(evenement) {
    const cadre = toile.getBoundingClientRect();
    return {
      x: (evenement.clientX - cadre.left) * toile.width / cadre.width,
      y: (evenement.clientY - cadre.top) * toile.height / cadre.height
    };
  }
  function finirTrait() {
    if (!point) return;
    point = null;
    fini();
  }
  toile.addEventListener("pointerdown", function (evenement) {
    if (!ouverte()) return;
    if (session) arreterConversation(); // la dictée ne doit plus rien ajouter
    toile.setPointerCapture(evenement.pointerId);
    point = position(evenement);
  });
  toile.addEventListener("pointermove", function (evenement) {
    if (!point) return;
    const suite = position(evenement);
    dessin.lineWidth = toile.width / 225;
    dessin.lineCap = "round";
    dessin.strokeStyle = "#14213d";
    dessin.beginPath();
    dessin.moveTo(point.x, point.y);
    dessin.lineTo(suite.x, suite.y);
    dessin.stroke();
    longueur += Math.hypot(suite.x - point.x, suite.y - point.y);
    point = suite;
  });
  toile.addEventListener("pointerup", finirTrait);
  toile.addEventListener("pointercancel", finirTrait);

  return {
    dessin,
    signee: () => longueur >= toile.width / 15,
    image: () => toile.toDataURL("image/png"),
    vider() {
      dessin.clearRect(0, 0, toile.width, toile.height);
      point = null;
      longueur = 0;
    }
  };
}

// ----- L'écran de signature du devis

// Ce que le client a accepté, écrit au-dessus de sa signature
function texteSignature(contenu, signature) {
  return "Bon pour accord. Signé le " + signature.date + " par " + signature.nom + "."
    + (contenu.retractation ? " Le client a lu l'information sur son droit de rétractation." : "")
    + (signature.immediat ? " " + signature.immediat : "");
}

const nomSignataire = document.getElementById("signature-nom");
const accordClient = document.getElementById("signature-accord");
let devisASigner = null; // le devis affiché
const cadreDevis = brancherToile(document.getElementById("signature-toile"),
  () => devisASigner && !devisASigner.signature, () => messageSignature(""));

function messageSignature(texte, bon = false) {
  const message = document.getElementById("message-signature");
  message.classList.toggle("bon", bon);
  message.textContent = texte;
  if (texte) message.scrollIntoView({ block: "center" });
}

function ouvrirSignature(numero) {
  const devis = lireDevis().find((d) => d.numero === numero);
  if (!devis || !devis.contenu) {
    location.hash = "#suivi";
    return;
  }
  devisASigner = devis;
  nomSignataire.value = devis.client;
  accordClient.checked = false;
  document.getElementById("signature-immediat").checked = false;
  cadreDevis.vider();
  messageSignature("");
  afficherSignature();
}

// Montre tout ce que le client accepte, puis le cadre de signature ou la signature déjà faite
function afficherSignature() {
  const { contenu, signature } = devisASigner;
  const ecrire = (id, texte) => { document.getElementById(id).textContent = texte; };
  ecrire("signature-titre", "Devis n° " + contenu.numero);
  ecrire("signature-dates", "Du " + dateFrancaise(contenu.date) + ", valable " + contenu.validite + " jours");
  ecrire("signature-entreprise", contenu.entreprise + "\n" + contenu.infos);
  ecrire("signature-client", contenu.client + "\n" + contenu.adresse);
  ecrire("signature-chantier", contenu.chantier);
  ecrire("signature-mentions", contenu.mentions);

  document.getElementById("signature-lignes").replaceChildren(...contenu.lignes.map(function (ligne) {
    const element = document.createElement("li");
    const nom = document.createElement("span");
    const montant = document.createElement("strong");
    const detail = document.createElement("small");
    nom.textContent = ligne.description;
    montant.textContent = enEuros(ligne.ht);
    detail.textContent = ligne.quantite.toLocaleString("fr-FR") + " × " + enEuros(ligne.prix) + " HT, TVA " + ligne.taux.toLocaleString("fr-FR") + " %";
    element.append(nom, montant, detail);
    return element;
  }));
  const totaux = totauxDe(contenu.lignes);
  ecrire("signature-ht", enEuros(totaux.ht));
  ecrire("signature-tva", enEuros(totaux.tva));
  ecrire("signature-ttc", enEuros(totaux.ttc));

  const avecRetractation = Boolean(contenu.retractation);
  document.getElementById("signature-retractation").hidden = !avecRetractation;
  if (avecRetractation) remplirRetractation(document.getElementById("signature-texte-retractation"), contenu);
  document.getElementById("signature-choix-immediat").hidden = !avecRetractation;
  document.getElementById("signature-sans-retractation").hidden = avecRetractation;
  ecrire("signature-texte-accord", avecRetractation
    ? "J'ai lu ce devis et l'information sur mon droit de rétractation. J'accepte le devis : bon pour accord."
    : "J'ai lu ce devis et je l'accepte : bon pour accord.");

  document.getElementById("signature-expire").hidden = Boolean(signature) || !estExpire(devisASigner);
  document.getElementById("signature-a-faire").hidden = Boolean(signature);
  document.getElementById("signature-faite").hidden = !signature;
  if (signature) {
    ecrire("signature-resume", texteSignature(contenu, signature));
    const delais = delaisRetractation(devisASigner);
    ecrire("signature-delais", delais ? "Pour l'artisan : le client peut se rétracter jusqu'au " + dateFrancaise(delais.fin)
      + " inclus, ou plus tard si ce jour est un week-end ou un jour férié. Ne demandez aucun paiement avant le " + dateFrancaise(delais.paiement) + "."
      + (signature.immediat ? "" : " Le client n'a pas demandé de commencer avant la fin de ce délai.") : "");
    document.getElementById("signature-image").src = signature.image;
  }
}

document.getElementById("signature-recommencer").addEventListener("click", function () {
  cadreDevis.vider();
  messageSignature("");
});

document.getElementById("signature-valider").addEventListener("click", function () {
  const manque = [];
  if (!nomSignataire.value.trim()) manque.push("le nom du signataire");
  if (!accordClient.checked) manque.push("la case « Bon pour accord »");
  if (!cadreDevis.signee()) manque.push("la signature dans le cadre");
  if (manque.length) {
    messageSignature("Il manque : " + manque.join(", ") + ".");
    return;
  }
  const { numero, contenu } = devisASigner;
  // Le devis a pu changer dans un autre onglet : on ne signe que ce qui est affiché
  const actuel = lireDevis().find((d) => d.numero === numero);
  if (!actuel || actuel.signature || JSON.stringify(actuel.contenu) !== JSON.stringify(contenu)) {
    messageSignature("Ce devis a changé entre-temps. Revenez à « Mes devis » et ouvrez-le à nouveau.");
    return;
  }
  const signature = { nom: nomSignataire.value.trim(), date: maintenant(), image: cadreDevis.image() };
  if (contenu.retractation && document.getElementById("signature-immediat").checked) {
    signature.immediat = document.getElementById("signature-texte-immediat").textContent.trim(); // le texte exact accepté
  }
  modifierDevis(numero, function (d) {
    d.signature = signature;
    d.etat = "accepte";
  });
  const enregistre = lireDevis().find((d) => d.numero === numero);
  if (!enregistre || !enregistre.signature) {
    messageSignature("La signature n'a pas pu être enregistrée. Libérez de la place sur l'appareil, puis réessayez.");
    return;
  }
  devisASigner = enregistre;
  afficherSignature();
  messageSignature("Le devis est signé et accepté. Créez le PDF et donnez-le au client sur papier, ou par e-mail s'il est d'accord.", true);
});

document.getElementById("signature-annuler").addEventListener("click", function () {
  if (!confirm("Effacer la signature de ce devis ? Il repassera « En attente » et le client devra signer à nouveau.")) return;
  const { numero } = devisASigner;
  modifierDevis(numero, function (d) {
    delete d.signature;
    d.etat = "attente";
  });
  ouvrirSignature(numero);
});

document.getElementById("signature-pdf").addEventListener("click", async function () {
  const { contenu, signature } = devisASigner;
  document.title = titrePdf("Devis signé", contenu);
  remplirPdf(contenu, signature);
  await document.getElementById("pdf-signature-image").decode().catch(() => {});
  messageSignature("Dans la fenêtre d'impression, choisissez « Enregistrer au format PDF ».", true);
  window.print();
});
