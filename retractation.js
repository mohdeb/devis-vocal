// ---------- DROIT DE RÉTRACTATION ----------
// Un particulier qui signe hors des locaux de l'artisan a 14 jours pour changer d'avis.
// Les textes suivent le modèle officiel : annexe I de la directive 2011/83/UE, version pour un contrat de service.
// Ce fichier est lu avant signature.js et app.js

const JOURS_RETRACTATION = 14;
const JOURS_SANS_PAIEMENT = 7;

// Les coordonnées que le modèle officiel demande d'écrire
function contactRetractation() {
  return [texteDe("ent-nom"), texteDe("ent-adresse").replace(/\s*\n\s*/g, ", "),
    "téléphone : " + texteDe("ent-telephone"), "e-mail : " + texteDe("ent-email")].join(", ");
}

// Remplit une zone avec l'information et le formulaire. « contact » vient du devis, pas du formulaire de l'entreprise
function remplirRetractation(zone, { retractation: contact, numero }) {
  const creer = (balise, texte, classe = "") => Object.assign(document.createElement(balise), { textContent: texte, className: classe });
  const formulaire = creer("div", "", "formulaire-retractation bloc");
  const champs = document.createElement("ul");
  champs.append(...[
    "À l'attention de " + contact + " :",
    "Je/Nous (*) vous notifie/notifions (*) par la présente ma/notre (*) rétractation du contrat portant sur la vente du bien (*) / pour la prestation de service (*) ci-dessous : devis n° " + numero,
    "Commandé le (*) / reçu le (*) :",
    "Nom du (des) consommateur(s) :",
    "Adresse du (des) consommateur(s) :",
    "Signature du (des) consommateur(s) (uniquement en cas de notification du présent formulaire sur papier) :",
    "Date :"
  ].map((texte) => creer("li", texte)));
  formulaire.append(
    creer("h2", "Formulaire de rétractation"),
    creer("p", "(Veuillez compléter et renvoyer le présent formulaire uniquement si vous souhaitez vous rétracter du contrat)"),
    champs,
    creer("p", "(*) Rayez la mention inutile."));
  zone.replaceChildren(
    creer("h2", "Droit de rétractation"),
    creer("p", "Vous avez le droit de vous rétracter du présent contrat sans donner de motif dans un délai de quatorze jours."),
    creer("p", "Le délai de rétractation expire quatorze jours après le jour de la conclusion du contrat."),
    creer("p", "Pour exercer le droit de rétractation, vous devez nous notifier (" + contact + ") votre décision de rétractation du présent contrat au moyen d'une déclaration dénuée d'ambiguïté (par exemple, lettre envoyée par la poste ou courrier électronique). Vous pouvez utiliser le modèle de formulaire de rétractation mais ce n'est pas obligatoire."),
    creer("p", "Pour que le délai de rétractation soit respecté, il suffit que vous transmettiez votre communication relative à l'exercice du droit de rétractation avant l'expiration du délai de rétractation."),
    creer("h2", "Effets de la rétractation"),
    creer("p", "En cas de rétractation de votre part du présent contrat, nous vous rembourserons tous les paiements reçus de vous, y compris les frais de livraison (à l'exception des frais supplémentaires découlant du fait que vous avez choisi, le cas échéant, un mode de livraison autre que le mode moins coûteux de livraison standard proposé par nous) sans retard excessif et, en tout état de cause, au plus tard quatorze jours à compter du jour où nous sommes informés de votre décision de rétractation du présent contrat. Nous procéderons au remboursement en utilisant le même moyen de paiement que celui que vous aurez utilisé pour la transaction initiale, sauf si vous convenez expressément d'un moyen différent ; en tout état de cause, ce remboursement n'occasionnera pas de frais pour vous."),
    creer("p", "Si vous avez demandé de commencer la prestation de services pendant le délai de rétractation, vous devrez nous payer un montant proportionnel à ce qui vous a été fourni jusqu'au moment où vous nous avez informé de votre rétractation du présent contrat, par rapport à l'ensemble des prestations prévues par le contrat."),
    formulaire);
}

// La date « 2026-12-27 » plus un nombre de jours
function ajouterJours(date, jours) {
  return new Date(Date.parse(date) + jours * 86400000).toISOString().slice(0, 10);
}

// Les dates importantes d'un devis signé, ou null si le devis n'est pas concerné.
// Le jour de la signature ne compte pas
function delaisRetractation({ contenu, signature }) {
  if (!signature || !contenu.retractation) return null;
  const jour = signature.date.slice(0, 10).split("/").reverse().join("-");
  return { fin: ajouterJours(jour, JOURS_RETRACTATION), paiement: ajouterJours(jour, JOURS_SANS_PAIEMENT + 1) };
}
