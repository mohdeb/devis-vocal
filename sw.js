// Le « service worker » : un petit programme que le navigateur garde en arrière-plan.
// Il va toujours chercher la dernière version de la page, et sert la copie gardée sans Internet.
const COPIE = "devis-vocal";
const FICHIERS = ["./", "style.css", "app.js", "retractation.js", "signature.js", "rapport.js", "materiel.js", "metiers.js", "achats.js", "stock.js", "ticket.js", "drive.js", "confidentialite.html", "icones/icone-192.png"];

self.addEventListener("install", function (evenement) {
  self.skipWaiting();
  evenement.waitUntil(caches.open(COPIE).then((copie) => copie.addAll(
    FICHIERS.map((fichier) => new Request(fichier, { cache: "no-cache" })))));
});

self.addEventListener("activate", function (evenement) {
  evenement.waitUntil(self.clients.claim());
});

self.addEventListener("fetch", function (evenement) {
  // Les fichiers de lecture des tickets sont gros et ne changent pas : on les garde après la première fois
  if (evenement.request.url.startsWith(self.registration.scope + "ocr/")) {
    evenement.respondWith(garderUneFois(evenement.request));
    return;
  }
  // On ne s'occupe que de la page et de ses fichiers. Les sons suivent le chemin normal
  const adresse = new URL(evenement.request.url);
  adresse.hash = "";
  const page = evenement.request.mode === "navigate";
  const fichier = FICHIERS.some((nom) => nom !== "./" && adresse.href === new URL(nom, self.registration.scope).href);
  // Une page connue garde sa propre copie : elle ne doit pas prendre la place de l'application
  if (page || fichier) evenement.respondWith(charger(adresse.href, fichier ? adresse.href : "./"));
});

async function garderUneFois(demande) {
  const copie = await caches.open(COPIE);
  const gardee = await copie.match(demande.url);
  if (gardee) return gardee;
  const reponse = await fetch(demande);
  if (reponse.ok) await copie.put(demande.url, reponse.clone());
  return reponse;
}

async function charger(adresse, cle) {
  const copie = await caches.open(COPIE);
  try {
    const reponse = await fetch(adresse, { cache: "no-cache" });
    if (reponse.ok) await copie.put(cle, reponse.clone());
    return reponse;
  } catch (erreur) {
    return (await copie.match(cle)) || Response.error();
  }
}
