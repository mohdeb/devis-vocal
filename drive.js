// ---------- SAUVEGARDE DANS LE DRIVE DE L'ARTISAN ----------
// Deux façons : le menu de partage du téléphone, ou la connexion à Google Drive.
// Les données vont directement du téléphone au Drive de l'artisan, sans passer par nous.
// Ce fichier est lu avant app.js, et utilise ses petites fonctions (lireMemoire, creerSauvegarde…)

// L'identifiant du projet Google Cloud. Il n'est pas secret. Tant qu'il est vide, la connexion Google reste cachée
const ID_GOOGLE = "1063160876775-c3mvgpm9cfiffo946bj993rc1l2busjt.apps.googleusercontent.com";
const ACCES_DRIVE = "https://www.googleapis.com/auth/drive.file"; // seulement les fichiers créés par l'application
const FICHIER_DRIVE = "devis-vocal-sauvegarde.json";
const ATTENTE_DRIVE = 15000; // on attend la fin des changements avant une sauvegarde automatique
const ECHEC_DRIVE = "La sauvegarde dans Drive n'a pas marché. Vérifiez votre connexion Internet, puis recommencez.";

// ----- Y a-t-il du nouveau depuis la dernière sauvegarde ?

let changements = 0;

// Appelée par ecrireMemoire et par les rapports à chaque changement
function noterChangement() {
  changements++;
  if (lireMemoire("a-sauver") !== "oui") ecrireMemoire("a-sauver", "oui");
  programmerDrive();
}

// « avant » est le nombre de changements au début de la sauvegarde : ce qui a changé pendant reste à sauver
function noterSauvegarde(avant) {
  ecrireMemoire("derniere-sauvegarde", dateDuJour());
  if (changements === avant) ecrireMemoire("a-sauver", "non");
  afficherSauvegarde();
}

// ----- Bouton simple : le menu de partage du téléphone

// Android refuse souvent de partager un fichier .json : on envoie le même contenu dans un fichier .txt
const fichierAPartager = (contenu) =>
  new File([contenu], "devis-vocal-sauvegarde-" + dateDuJour() + ".txt", { type: "text/plain" });

async function partagerSauvegarde() {
  await enregistrerRapport(); // avant de compter les changements
  const avant = changements;
  try {
    const contenu = await creerSauvegarde();
    if (!contenu) return;
    await navigator.share({ files: [fichierAPartager(contenu)] });
    noterSauvegarde(avant);
    messageSauvegarde("Si vous avez choisi Drive, ouvrez-le pour vérifier que le fichier est bien arrivé.", true);
  } catch (erreur) {
    if (erreur.name === "AbortError") messageSauvegarde("Envoi annulé. La sauvegarde n'est pas faite.", false);
    else messageSauvegarde("Cet appareil n'a pas pu partager le fichier. Touchez « Sauvegarder », puis mettez le fichier dans votre Drive.", false);
  }
}

// ----- Connexion à Google Drive

let acces = null; // { jeton, fin } : l'autorisation donnée par Google, gardée seulement tant que la page est ouverte
let minuterieDrive;
let driveOccupe = false;

const driveConnecte = () => lireMemoire("drive-connecte") === "oui";
const accesValable = () => Boolean(acces && Date.now() < acces.fin);

// Charge le programme de connexion de Google, seulement quand l'artisan le demande
function chargerGoogle() {
  if (window.google?.accounts?.oauth2) return Promise.resolve();
  return new Promise(function (fini, echec) {
    const script = document.createElement("script");
    script.src = "https://accounts.google.com/gsi/client";
    script.onload = fini;
    script.onerror = function () {
      script.remove();
      echec(new Error("google"));
    };
    document.head.append(script);
  });
}

// Demande l'autorisation. Google ouvre une fenêtre la première fois, et parfois ensuite
async function demanderAcces() {
  if (accesValable()) return;
  await chargerGoogle();
  const reponse = await new Promise(function (fini, echec) {
    google.accounts.oauth2.initTokenClient({
      client_id: ID_GOOGLE,
      scope: ACCES_DRIVE,
      callback: fini,
      error_callback: (erreur) => echec(new Error(erreur.type))
    }).requestAccessToken({ prompt: "" });
  });
  if (reponse.error || !google.accounts.oauth2.hasGrantedAllScopes(reponse, ACCES_DRIVE)) throw new Error("refus");
  acces = { jeton: reponse.access_token, fin: Date.now() + (Number(reponse.expires_in) - 60) * 1000 };
  ecrireMemoire("drive-connecte", "oui");
}

async function appelerDrive(adresse, options = {}) {
  const reponse = await fetch(adresse, { ...options, headers: { ...options.headers, Authorization: "Bearer " + acces.jeton } });
  if (reponse.status === 401) acces = null;
  if (!reponse.ok) throw new Error("drive " + reponse.status);
  return reponse;
}

async function chercherFichierDrive() {
  const recherche = new URLSearchParams({
    q: "name = '" + FICHIER_DRIVE + "' and trashed = false",
    orderBy: "modifiedTime desc", pageSize: "1", fields: "files(id,modifiedTime)"
  });
  const { files } = await (await appelerDrive("https://www.googleapis.com/drive/v3/files?" + recherche)).json();
  return files[0];
}

// L'envoi se fait en deux temps, car les photos peuvent être lourdes : on annonce le fichier, puis on l'envoie
async function envoyerFichierDrive(contenu, ancien) {
  const annonce = await appelerDrive("https://www.googleapis.com/upload/drive/v3/files" + (ancien ? "/" + ancien.id : "")
    + "?uploadType=resumable&fields=id,modifiedTime", {
    method: ancien ? "PATCH" : "POST",
    headers: { "Content-Type": "application/json; charset=UTF-8", "X-Upload-Content-Type": "application/json" },
    body: JSON.stringify(ancien ? {} : { name: FICHIER_DRIVE })
  });
  const envoi = await fetch(annonce.headers.get("Location"), { method: "PUT", body: contenu });
  if (!envoi.ok) throw new Error("drive " + envoi.status);
  return envoi.json();
}

const marqueDrive = ({ id, modifiedTime }) => id + " " + modifiedTime;
const jourDrive = ({ modifiedTime }) => dateFrancaise(modifiedTime.slice(0, 10));

// « seule » : sauvegarde automatique. Elle ne pose pas de question et n'ouvre pas de fenêtre
async function sauverDansDrive(seule = false) {
  if (driveOccupe) {
    if (seule) programmerDrive();
    return;
  }
  driveOccupe = true;
  afficherDrive();
  try {
    if (!seule) await demanderAcces();
    await enregistrerRapport(); // avant de compter les changements
    const avant = changements;
    const ancien = await chercherFichierDrive();
    // Le fichier vient d'un autre appareil : on ne l'écrase jamais sans demander
    if (ancien && marqueDrive(ancien) !== lireMemoire("drive-fichier")) {
      if (seule) {
        messageSauvegarde("Votre Drive contient une sauvegarde faite ailleurs. Touchez « Sauvegarder dans Drive » pour choisir.", false);
        return;
      }
      if (!confirm("Votre Drive contient déjà une sauvegarde du " + jourDrive(ancien) + ", faite ailleurs que dans cette application.\n\n"
        + "La remplacer par les données de cet appareil ? Pour la récupérer, touchez Annuler, puis « Restaurer depuis Drive ».")) {
        messageSauvegarde("Rien n'a été changé dans votre Drive.", false);
        return;
      }
    }
    const contenu = await creerSauvegarde();
    if (!contenu) return;
    ecrireMemoire("drive-fichier", marqueDrive(await envoyerFichierDrive(contenu, ancien)));
    noterSauvegarde(avant);
    messageSauvegarde("Sauvegarde faite dans votre Drive, fichier « " + FICHIER_DRIVE + " ».", true);
  } catch (erreur) {
    messageDrive(erreur, ECHEC_DRIVE);
  } finally {
    driveOccupe = false;
    afficherDrive();
  }
}

async function restaurerDepuisDrive() {
  if (driveOccupe) return;
  driveOccupe = true;
  afficherDrive();
  try {
    await demanderAcces();
    const fichier = await chercherFichierDrive();
    if (!fichier) {
      messageSauvegarde("Votre Drive ne contient pas de sauvegarde faite avec « Sauvegarder dans Drive ».", false);
      return;
    }
    const texte = await (await appelerDrive("https://www.googleapis.com/drive/v3/files/" + fichier.id + "?alt=media")).text();
    if (await restaurerTexte(texte)) {
      ecrireMemoire("drive-fichier", marqueDrive(fichier));
      location.reload();
    }
  } catch (erreur) {
    messageDrive(erreur, "La sauvegarde n'a pas pu être lue dans Drive. Rien n'a été changé.");
  } finally {
    driveOccupe = false;
    afficherDrive();
  }
}

function messageDrive(erreur, texte) {
  const connus = {
    popup_closed: "La fenêtre de Google a été fermée. Rien n'a été fait.",
    popup_failed_to_open: "La fenêtre de Google ne s'est pas ouverte. Autorisez les fenêtres pour ce site, puis recommencez.",
    refus: "L'application n'a pas eu l'accès à votre Drive. Rien n'a été fait.",
    google: "Google ne répond pas. Vérifiez votre connexion Internet."
  };
  messageSauvegarde(connus[erreur.message] || texte, false);
}

// Sauvegarde automatique, tant que l'autorisation de Google est valable
function programmerDrive() {
  clearTimeout(minuterieDrive);
  if (driveConnecte() && accesValable()) minuterieDrive = setTimeout(() => accesValable() && sauverDansDrive(true), ATTENTE_DRIVE);
}

function deconnecterDrive() {
  clearTimeout(minuterieDrive);
  if (acces) google.accounts.oauth2.revoke(acces.jeton, () => { /* rien à faire */ });
  acces = null;
  ecrireMemoire("drive-connecte", "non");
  ecrireMemoire("drive-fichier", "");
  afficherDrive();
  messageSauvegarde("Drive est déconnecté. Le fichier déjà sauvegardé reste dans votre Drive.", true);
}

function afficherDrive() {
  const etat = document.getElementById("drive-etat");
  etat.textContent = driveOccupe ? "En cours…"
    : !driveConnecte() ? "Pas encore connecté."
    : accesValable() ? "Connecté : vos changements sont sauvegardés tout seuls pendant environ une heure."
    : "Connecté. Touchez « Sauvegarder dans Drive » pour relancer la sauvegarde.";
  document.getElementById("drive-deconnecter").hidden = !driveConnecte();
  for (const id of ["drive-sauver", "drive-restaurer", "drive-deconnecter"]) document.getElementById(id).disabled = driveOccupe;
}

// Appelée par app.js au démarrage
function demarrerDrive() {
  let partage = false;
  try { partage = navigator.canShare({ files: [fichierAPartager("test")] }); } catch (erreur) { /* pas de partage ici */ }
  document.getElementById("partager-sauvegarde").hidden = !partage;
  document.getElementById("zone-drive").hidden = !ID_GOOGLE;
  document.getElementById("partager-sauvegarde").addEventListener("click", partagerSauvegarde);
  document.getElementById("drive-sauver").addEventListener("click", () => sauverDansDrive());
  document.getElementById("drive-restaurer").addEventListener("click", restaurerDepuisDrive);
  document.getElementById("drive-deconnecter").addEventListener("click", deconnecterDrive);
  afficherDrive();
}
