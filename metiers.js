// ---------- MÉTIERS ----------
// Les métiers que l'artisan peut cocher, avec des prestations sans prix et une liste de matériel.
// Ces listes sont des aide-mémoire. Pour les changer, modifiez seulement les textes ci-dessous.
// Une prestation s'écrit « nom|unité », avec une unité de la liste UNITES (app.js).
// Ce fichier est lu avant app.js, et utilise ses petites fonctions (lireListe, ecrireMemoire, cleDuNom…)

const AMIANTE = "Permis de construire délivré avant le 1er juillet 1997 : le bâtiment peut contenir de l'amiante. Demandez le repérage avant de percer, poncer ou déposer.";

const METIERS = [
  {
    id: "macon", nom: "Maçon", famille: "Gros œuvre et extérieur", magasins: ["négoce de matériaux de construction"], note: AMIANTE,
    prestations: ["Montage de mur en parpaings|m²", "Dalle en béton|m²", "Chape de ciment|m²", "Fondations en béton|m³", "Ouverture dans un mur porteur|forfait", "Démolition de cloison|m²", "Pose de linteau|unité", "Évacuation des gravats|m³"],
    outils: ["Bétonnière", "Brouette", "Truelle et taloche", "Niveau et cordeau", "Règle de maçon", "Massette et burin"],
    fournitures: ["Ciment", "Sable et gravier", "Parpaings ou briques", "Treillis soudé et armatures", "Planches de coffrage", "Sacs à gravats"]
  },
  {
    id: "charpentier", nom: "Charpentier", famille: "Gros œuvre et extérieur", magasins: ["négoce de bois"], note: AMIANTE,
    prestations: ["Pose de charpente traditionnelle|m²", "Pose de fermettes|m²", "Remplacement de chevron|ml", "Renforcement de poutre|ml", "Traitement du bois de charpente|m²", "Pose d'ossature bois|m²", "Création de solivage|m²"],
    outils: ["Scie circulaire", "Tronçonneuse", "Visseuse à chocs", "Équerre et niveau", "Serre-joints", "Échafaudage et harnais"],
    fournitures: ["Bois de charpente", "Panneaux OSB", "Vis et tire-fonds", "Sabots et équerres métalliques", "Produit de traitement du bois", "Chevilles et boulons"]
  },
  {
    id: "couvreur", nom: "Couvreur-zingueur", famille: "Gros œuvre et extérieur", magasins: ["fournisseur couverture zinguerie"], note: AMIANTE,
    prestations: ["Réfection de toiture en tuiles|m²", "Pose d'ardoises|m²", "Remplacement de tuiles cassées|unité", "Pose de gouttière|ml", "Pose de descente d'eau|ml", "Pose de fenêtre de toit|unité", "Nettoyage de toiture|m²", "Recherche de fuite en toiture|forfait"],
    outils: ["Échelle de toit", "Harnais et ligne de vie", "Marteau de couvreur", "Cisaille à zinc", "Fer à souder et chalumeau", "Pince à border"],
    fournitures: ["Tuiles ou ardoises", "Liteaux", "Écran de sous-toiture", "Crochets et clous", "Gouttières et colliers", "Zinc et soudure", "Closoirs et solins"]
  },
  {
    id: "facadier", nom: "Façadier", famille: "Gros œuvre et extérieur", magasins: ["négoce de matériaux façade"], note: AMIANTE,
    prestations: ["Ravalement de façade|m²", "Nettoyage de façade|m²", "Enduit de façade|m²", "Peinture de façade|m²", "Isolation thermique par l'extérieur|m²", "Réparation de fissure|ml", "Location d'échafaudage|forfait"],
    outils: ["Échafaudage", "Nettoyeur haute pression", "Taloche et lisseuse", "Malaxeur", "Règle et niveau", "Projeteuse à enduit"],
    fournitures: ["Enduit de façade", "Treillis d'armature", "Panneaux isolants", "Chevilles et colle pour isolant", "Baguettes d'angle", "Fixateur de fond", "Bâches et ruban de protection"]
  },
  {
    id: "pisciniste", nom: "Pisciniste", famille: "Gros œuvre et extérieur", magasins: ["magasin de piscine"],
    note: "Une piscine privée enterrée, non close et à usage individuel ou collectif, doit avoir un dispositif de sécurité normalisé. Électricité autour du bassin : faites intervenir un électricien.",
    prestations: ["Terrassement de piscine|m³", "Construction du bassin|forfait", "Pose de liner|m²", "Pose de margelles|ml", "Installation de filtration|forfait", "Remplacement de pompe de piscine|unité", "Pose de volet ou d'alarme|unité", "Mise en service de piscine|forfait", "Hivernage de piscine|forfait"],
    outils: ["Mini-pelle", "Niveau laser", "Aspirateur à liner", "Pompe de vidange", "Coupe-tube PVC", "Trousse d'analyse de l'eau"],
    fournitures: ["Liner et feutre", "Tuyaux et raccords PVC pression", "Colle PVC", "Pompe et filtre", "Sable ou verre filtrant", "Skimmer et buses", "Margelles", "Produits de traitement de l'eau"]
  },
  {
    id: "paysagiste", nom: "Paysagiste", famille: "Gros œuvre et extérieur", magasins: ["pépinière", "négoce de matériaux de construction"],
    note: "Avant de creuser, vérifiez les réseaux enterrés : gaz, électricité, eau.",
    prestations: ["Tonte de pelouse|m²", "Taille de haie|ml", "Création de pelouse|m²", "Pose de gazon en rouleau|m²", "Plantation d'arbuste|unité", "Pose de clôture|ml", "Pose de terrasse en bois|m²", "Évacuation des déchets verts|m³"],
    outils: ["Tondeuse", "Taille-haie", "Débroussailleuse", "Pelle et râteau", "Brouette", "Motoculteur"],
    fournitures: ["Terre végétale", "Semences de gazon", "Plantes et arbustes", "Paillage et géotextile", "Bordures", "Grillage et poteaux", "Carburant et huile"]
  },
  {
    id: "plombier", nom: "Plombier", famille: "Eau, chauffage, électricité", magasins: ["fournisseur plomberie sanitaire"],
    note: "Coupez l'eau avant d'intervenir. Pour le gaz, il faut un professionnel qualifié et un certificat de conformité.",
    prestations: ["Recherche de fuite|forfait", "Réparation de fuite|forfait", "Remplacement de robinet|unité", "Pose de WC|unité", "Pose de lavabo|unité", "Pose de douche|unité", "Remplacement de chauffe-eau|unité", "Débouchage de canalisation|forfait", "Pose de tuyau d'alimentation|ml"],
    outils: ["Clé à molette et clé à griffe", "Coupe-tube", "Pince à sertir", "Chalumeau", "Furet de débouchage", "Pompe d'épreuve"],
    fournitures: ["Tubes cuivre, PER ou multicouche", "Raccords", "Tubes et raccords PVC d'évacuation", "Joints et filasse", "Colle PVC", "Silicone sanitaire", "Robinets d'arrêt", "Colliers de fixation"]
  },
  {
    id: "chauffagiste", nom: "Chauffagiste", famille: "Eau, chauffage, électricité", magasins: ["fournisseur chauffage plomberie"],
    note: "Pour le gaz, il faut un professionnel qualifié et un certificat de conformité. Installez un détecteur de monoxyde de carbone.",
    prestations: ["Entretien de chaudière|forfait", "Remplacement de chaudière|unité", "Pose de radiateur|unité", "Désembouage du circuit de chauffage|forfait", "Pose de plancher chauffant|m²", "Pose de poêle à bois|unité", "Pose de thermostat|unité", "Dépannage de chauffage|forfait"],
    outils: ["Analyseur de combustion", "Détecteur de gaz", "Pince à sertir", "Manomètre", "Pompe à désembouer", "Clés plates et à molette"],
    fournitures: ["Tubes et raccords", "Robinets thermostatiques", "Vase d'expansion", "Purgeurs", "Joints", "Conduit de fumée", "Produit désembouant et inhibiteur", "Isolant pour tuyaux"]
  },
  {
    id: "climaticien", nom: "Climaticien", famille: "Eau, chauffage, électricité", magasins: ["fournisseur climatisation"],
    note: "La manipulation des fluides frigorigènes est réservée aux entreprises et aux personnes qui ont l'attestation obligatoire.",
    prestations: ["Pose de climatiseur|unité", "Pose de pompe à chaleur|unité", "Entretien de climatisation|forfait", "Pose de VMC|unité", "Pose de gaine de ventilation|ml", "Dépannage de climatisation|forfait"],
    outils: ["Pompe à vide", "Manifold", "Dudgeonnière", "Détecteur de fuite", "Carotteuse", "Niveau"],
    fournitures: ["Liaisons frigorifiques", "Goulottes", "Supports muraux", "Tuyau de condensats", "Câble électrique", "Gaines et bouches", "Filtres"]
  },
  {
    id: "electricien", nom: "Électricien", famille: "Eau, chauffage, électricité", magasins: ["fournisseur matériel électrique"],
    note: "Coupez le courant et vérifiez l'absence de tension. Les installations suivent la norme NF C 15-100 : c'est à vous de choisir les sections et les protections.",
    prestations: ["Pose de prise électrique|unité", "Pose d'interrupteur|unité", "Pose de point lumineux|unité", "Remplacement de tableau électrique|unité", "Tirage de câble|ml", "Recherche de panne électrique|forfait", "Mise en sécurité électrique|forfait", "Pose de borne de recharge|unité"],
    outils: ["Vérificateur d'absence de tension", "Multimètre", "Pince à dénuder", "Tournevis isolés", "Tire-fil", "Rainureuse et perforateur"],
    fournitures: ["Fils et câbles", "Gaine ICTA", "Prises et interrupteurs", "Boîtes d'encastrement", "Disjoncteurs", "Interrupteurs différentiels", "Connecteurs", "Goulottes"]
  },
  {
    id: "ramoneur", nom: "Ramoneur", famille: "Eau, chauffage, électricité", magasins: ["fournisseur fumisterie"],
    note: "Remettez un certificat de ramonage au client après chaque passage.",
    prestations: ["Ramonage de cheminée|unité", "Ramonage de poêle à bois|unité", "Ramonage de conduit de chaudière|unité", "Débistrage de conduit|forfait", "Tubage de conduit|ml", "Inspection de conduit par caméra|forfait"],
    outils: ["Hérissons et cannes", "Aspirateur à cendres", "Caméra d'inspection", "Débistreuse", "Échelle et harnais", "Lampe"],
    fournitures: ["Bâches de protection", "Masques FFP3", "Certificats de ramonage", "Tube inox", "Joint et mastic réfractaires", "Sacs à suie"]
  },
  {
    id: "peintre", nom: "Peintre", famille: "Murs et plafonds", magasins: ["magasin de peinture", "fournisseur peinture professionnel"],
    prestations: ["Peinture mur|m²", "Peinture plafond|m²", "Peinture boiserie|m²", "Peinture porte|unité", "Pose de papier peint|m²", "Dépose de papier peint|m²", "Enduit de lissage|m²", "Protection du chantier|forfait"]
  },
  {
    id: "plaquiste", nom: "Plaquiste", famille: "Murs et plafonds", magasins: ["négoce de plaques de plâtre"], note: AMIANTE,
    prestations: ["Pose de cloison en plaques de plâtre|m²", "Pose de faux plafond|m²", "Doublage de mur avec isolant|m²", "Isolation des combles|m²", "Bandes et joints|m²", "Pose de bloc-porte|unité", "Création de trappe|unité"],
    outils: ["Visseuse à placo", "Lève-plaque", "Cutter et rabot à placo", "Cisaille à rails", "Niveau laser", "Couteaux à enduire"],
    fournitures: ["Plaques de plâtre", "Plaques hydrofuges", "Rails et montants", "Fourrures et suspentes", "Vis à placo", "Bandes à joint", "Enduit à joint", "Laine de verre ou de roche"]
  },
  {
    id: "platrier", nom: "Plâtrier", famille: "Murs et plafonds", magasins: ["négoce de matériaux plâtre"], note: AMIANTE,
    prestations: ["Enduit au plâtre|m²", "Montage de cloison en carreaux de plâtre|m²", "Rebouchage de saignée|ml", "Pose de corniche|ml", "Réparation de plafond en plâtre|m²", "Pose de rosace|unité"],
    outils: ["Auge", "Truelle et taloche", "Lisseuse", "Règle à plâtre", "Malaxeur", "Échafaudage intérieur"],
    fournitures: ["Plâtre", "Carreaux de plâtre et colle", "Baguettes d'angle", "Corniches et rosaces", "Primaire d'accrochage", "Bâches de protection"]
  },
  {
    id: "carreleur", nom: "Carreleur", famille: "Sols", magasins: ["magasin de carrelage"], note: AMIANTE,
    prestations: ["Pose de carrelage au sol|m²", "Pose de faïence|m²", "Dépose de carrelage|m²", "Ragréage de sol|m²", "Pose de plinthes en carrelage|ml", "Étanchéité de douche|m²", "Réfection des joints|m²"],
    outils: ["Coupe-carreaux", "Peigne à colle", "Malaxeur", "Niveau et règle", "Maillet en caoutchouc", "Taloche à joints", "Disqueuse et disque diamant"],
    fournitures: ["Carrelage ou faïence", "Mortier-colle", "Mortier à joints", "Croisillons", "Primaire d'accrochage", "Ragréage", "Kit d'étanchéité", "Silicone et profilés de finition"]
  },
  {
    id: "solier", nom: "Solier-moquettiste", famille: "Sols", magasins: ["magasin de revêtement de sol"], note: AMIANTE,
    prestations: ["Pose de moquette|m²", "Pose de sol PVC en lés|m²", "Pose de lames PVC|m²", "Pose de linoléum|m²", "Dépose de revêtement de sol|m²", "Ragréage de sol|m²", "Pose de plinthes|ml", "Pose de barre de seuil|unité"],
    outils: ["Cutter et lames", "Règle métallique", "Maroufleur", "Coup de genou", "Spatule crantée", "Chalumeau pour cordon de soudure"],
    fournitures: ["Moquette, PVC ou linoléum", "Colle pour sol souple", "Ragréage et primaire", "Sous-couche", "Cordon de soudure", "Plinthes", "Barres de seuil"]
  },
  {
    id: "parqueteur", nom: "Parqueteur", famille: "Sols", magasins: ["magasin de parquet"], note: AMIANTE,
    prestations: ["Pose de parquet flottant|m²", "Pose de parquet collé|m²", "Pose de parquet cloué|m²", "Ponçage de parquet|m²", "Vitrification de parquet|m²", "Huilage de parquet|m²", "Pose de plinthes|ml", "Remplacement de lames|m²"],
    outils: ["Scie à onglet", "Cale et maillet", "Tire-lame", "Cloueur à parquet", "Ponceuse à parquet et bordeuse", "Humidimètre"],
    fournitures: ["Parquet", "Sous-couche acoustique", "Pare-vapeur", "Colle à parquet", "Abrasifs", "Vitrificateur ou huile", "Plinthes", "Barres de seuil"]
  },
  {
    id: "menuisier", nom: "Menuisier", famille: "Bois, verre, métal", magasins: ["fournisseur menuiserie"], note: AMIANTE,
    prestations: ["Pose de porte intérieure|unité", "Pose de porte d'entrée|unité", "Pose de fenêtre|unité", "Pose de volet roulant|unité", "Pose de placard|unité", "Pose de cuisine|forfait", "Pose de plan de travail|ml", "Pose d'escalier|unité", "Fabrication sur mesure|heure"],
    outils: ["Scie circulaire et scie sauteuse", "Défonceuse", "Rabot et ciseaux à bois", "Visseuse", "Serre-joints", "Niveau et équerre"],
    fournitures: ["Portes, fenêtres ou panneaux", "Vis et chevilles", "Cales de pose", "Mousse et mastic d'étanchéité", "Colle à bois", "Charnières et poignées", "Tasseaux et moulures"]
  },
  {
    id: "vitrier", nom: "Vitrier-miroitier", famille: "Bois, verre, métal", magasins: ["vitrerie miroiterie"],
    prestations: ["Remplacement de vitre simple|m²", "Remplacement de double vitrage|m²", "Pose de miroir sur mesure|m²", "Pose de paroi de douche|unité", "Pose de crédence en verre|m²", "Pose de vitrine|m²", "Mise en sécurité après bris de glace|forfait"],
    outils: ["Ventouses", "Coupe-verre", "Couteau à mastic", "Pistolet à silicone", "Niveau et mètre", "Gants anti-coupure"],
    fournitures: ["Vitrage sur mesure", "Miroir", "Mastic de vitrier", "Silicone", "Cales de vitrage", "Parcloses et joints", "Colle pour miroir", "Film de protection"]
  },
  {
    id: "serrurier", nom: "Serrurier-métallier", famille: "Bois, verre, métal", magasins: ["fournisseur serrurerie quincaillerie"],
    note: "Avant d'ouvrir une porte, vérifiez que la personne habite bien le logement.",
    prestations: ["Ouverture de porte|forfait", "Remplacement de cylindre|unité", "Pose de serrure multipoints|unité", "Blindage de porte|unité", "Pose de grille de défense|unité", "Pose de rideau métallique|unité", "Pose de garde-corps|ml", "Pose de portail|unité"],
    outils: ["Outils de crochetage", "Perceuse et forets métal", "Poste à souder", "Meuleuse", "Extracteur de cylindre", "Niveau et équerre"],
    fournitures: ["Cylindres et serrures", "Gâches et poignées", "Profilés en acier", "Électrodes ou fil à souder", "Disques à couper et à poncer", "Chevilles et scellement chimique", "Peinture antirouille"]
  },
  {
    id: "ferronnier", nom: "Ferronnier", famille: "Bois, verre, métal", magasins: ["fournisseur acier et métaux"],
    prestations: ["Fabrication de rampe d'escalier|ml", "Fabrication de portail en fer forgé|unité", "Fabrication de grille en fer forgé|m²", "Restauration de ferronnerie|heure", "Pose de ferronnerie|heure", "Traitement antirouille|m²"],
    outils: ["Forge et enclume", "Marteaux et pinces", "Poste à souder", "Meuleuse", "Étau et cintreuse", "Masque de soudeur"],
    fournitures: ["Barres et plats en acier", "Éléments décoratifs", "Électrodes ou fil à souder", "Disques à couper et à poncer", "Antirouille et peinture", "Scellement chimique"]
  }
];
const MAGASIN_COURANT = "magasin de bricolage";

// Les métiers cochés, dans l'ordre de la liste. Un métier inconnu est ignoré
function lireMetiers() {
  const choisis = lireListe("metiers");
  return METIERS.filter(({ id }) => choisis.includes(id));
}
const autreMetier = () => (lireMemoire("metier-autre") || "").trim();

const creerElement = (balise, texte = "", classe = "") =>
  Object.assign(document.createElement(balise), { textContent: texte, className: classe });

function creerCase(texte, cochee, changer) {
  const etiquette = creerElement("label", "", "case");
  const coche = document.createElement("input");
  coche.type = "checkbox";
  coche.checked = cochee;
  coche.addEventListener("change", () => changer(coche.checked));
  etiquette.append(coche, creerElement("span", texte));
  return etiquette;
}

// ----- Écran Entreprise : les cases à cocher

function afficherChoixMetiers() {
  const choisis = lireMetiers();
  const familles = [...new Set(METIERS.map((metier) => metier.famille))];
  document.getElementById("liste-metiers").replaceChildren(...familles.map(function (famille) {
    const groupe = creerElement("fieldset", "", "famille");
    groupe.append(creerElement("legend", famille), ...METIERS.filter((metier) => metier.famille === famille)
      .map((metier) => creerCase(metier.nom, choisis.includes(metier), (cochee) => changerMetier(metier.id, cochee))));
    return groupe;
  }));
}

function changerMetier(id, cochee) {
  const autres = lireMetiers().map((metier) => metier.id).filter((autre) => autre !== id);
  ecrireMemoire("metiers", JSON.stringify(cochee ? [...autres, id] : autres));
  appliquerMetiers();
}

// ----- Écran Mes prix : les prestations des métiers cochés qui n'ont pas encore de prix

function prestationsProposees() {
  const connues = new Set(lireListe("catalogue").map((tarif) => cleDuNom(tarif.nom)));
  const proposees = [];
  for (const metier of lireMetiers()) {
    for (const texte of metier.prestations) {
      const [nom, unite] = texte.split("|");
      const cle = cleDuNom(nom);
      if (connues.has(cle)) continue;
      connues.add(cle); // deux métiers peuvent avoir la même prestation
      proposees.push({ metier: metier.nom, nom, unite });
    }
  }
  return proposees;
}

function trouverPrestation(description) {
  const cle = cleDuNom(separerUnite(description).nom);
  return prestationsProposees().find((prestation) => cleDuNom(prestation.nom) === cle);
}

function afficherPrestations() {
  const proposees = prestationsProposees();
  const ouverts = new Set([...document.querySelectorAll("#liste-prestations details[open]")].map((zone) => zone.dataset.metier));
  document.getElementById("prestations").hidden = !proposees.length;
  document.getElementById("prestations-sans-metier").hidden = lireMetiers().length > 0;
  document.getElementById("liste-prestations").replaceChildren(...[...new Set(proposees.map((p) => p.metier))].map(function (metier) {
    const siennes = proposees.filter((p) => p.metier === metier);
    const zone = document.createElement("details");
    zone.dataset.metier = metier;
    zone.open = ouverts.has(metier);
    const liste = creerElement("ul", "", "articles");
    liste.append(...siennes.map(function (prestation) {
      const element = creerElement("li", "", "prestation");
      const bouton = creerElement("button", "Ajouter le prix", "discret");
      bouton.type = "button";
      bouton.setAttribute("aria-label", "Ajouter le prix : " + prestation.nom);
      bouton.addEventListener("click", () => preparerTarif(prestation));
      element.append(creerElement("span", libelleTarif(prestation)), bouton);
      return element;
    }));
    zone.append(creerElement("summary", metier + " (" + siennes.length + ")"), liste);
    return zone;
  }));
}

// Remplit le formulaire de prix : il ne reste que le prix et la TVA à indiquer
function preparerTarif({ nom, unite }) {
  viderFormulaireTarif();
  document.getElementById("tarif-nom").value = nom;
  document.getElementById("tarif-unite").value = unite;
  document.getElementById("message-tarif").textContent = "";
  formulaireTarif.scrollIntoView({ block: "center" });
  document.getElementById("tarif-prix").focus({ preventScroll: true });
}

// ----- Écran Matériel : une liste à cocher par métier. Le peintre a son calcul dans materiel.js

let besoins = {}; // « plombier|Raccords » : la quantité écrite par l'artisan, ou un texte vide

function garderBesoins() {
  ecrireMemoire("besoins", JSON.stringify(besoins));
  messageBesoins("");
}

function messageBesoins(texte, bon = false) {
  const message = document.getElementById("message-besoins");
  message.classList.toggle("bon", bon);
  message.textContent = texte;
}

function creerBesoin(cle, nom) {
  const element = creerElement("li", "", "besoin");
  const quantite = document.createElement("input");
  quantite.type = "text";
  quantite.placeholder = "Quantité";
  quantite.setAttribute("aria-label", "Quantité : " + nom);
  quantite.value = besoins[cle] || "";
  quantite.hidden = !(cle in besoins);
  quantite.addEventListener("input", function () {
    besoins[cle] = quantite.value;
    garderBesoins();
  });
  const etiquette = creerCase(nom, cle in besoins, function (cochee) {
    if (cochee) besoins[cle] = quantite.value;
    else delete besoins[cle];
    quantite.hidden = !cochee;
    garderBesoins();
  });
  const enStock = lireStock().filter((a) => a.quantite > 0 && cleDuNom(a.article) === cleDuNom(nom)).map(enQuantite).join(", ");
  if (enStock) etiquette.lastChild.append(creerElement("small", "En stock : " + enStock));
  element.append(etiquette, quantite);
  return element;
}

function afficherBesoins() {
  const metiers = lireMetiers();
  const listes = metiers.filter((metier) => metier.fournitures);
  // Sans métier coché, on garde l'écran de peinture d'avant
  document.getElementById("mat-peinture").hidden = !metiers.some(({ id }) => id === "peintre") && (metiers.length > 0 || Boolean(autreMetier()));
  document.getElementById("mat-sans-metier").hidden = metiers.length > 0 || Boolean(autreMetier());
  document.getElementById("mat-metiers").hidden = !listes.length && !autreMetier();

  const ouverts = new Set([...document.querySelectorAll("#listes-metiers details[open]")].map((zone) => zone.dataset.metier));
  document.getElementById("listes-metiers").replaceChildren(...listes.map(function (metier) {
    const zone = document.createElement("details");
    zone.dataset.metier = metier.id;
    zone.open = listes.length === 1 || ouverts.has(metier.id);
    zone.append(creerElement("summary", metier.nom));
    if (metier.note) zone.append(creerElement("p", metier.note, "avis"));
    for (const [titre, noms] of [["Fournitures", metier.fournitures], ["Outils", metier.outils]]) {
      const liste = creerElement("ul", "", "besoins");
      liste.append(...noms.map((nom) => creerBesoin(metier.id + "|" + nom, nom)));
      zone.append(creerElement("h3", titre), liste);
    }
    return zone;
  }));
  document.getElementById("besoins-autres").value = besoins.autres || "";
}

// Le texte à envoyer : seulement ce qui est coché, métier par métier
function texteBesoins() {
  const groupes = lireMetiers().filter((metier) => metier.fournitures).map(function (metier) {
    const choisis = [...metier.fournitures, ...metier.outils].filter((nom) => metier.id + "|" + nom in besoins);
    return choisis.length && metier.nom + "\n" + choisis.map(function (nom) {
      const quantite = besoins[metier.id + "|" + nom].trim();
      return "- " + nom + (quantite && " : " + quantite);
    }).join("\n");
  });
  const autres = (besoins.autres || "").split("\n").map((ligne) => ligne.trim()).filter(Boolean);
  if (autres.length) groupes.push("Autres articles\n" + autres.map((ligne) => "- " + ligne).join("\n"));
  const remplis = groupes.filter(Boolean);
  return remplis.length ? ["Matériel à prévoir", ...remplis].join("\n\n") : "";
}

document.getElementById("besoins-autres").addEventListener("input", function (evenement) {
  besoins.autres = evenement.target.value;
  garderBesoins();
});
document.getElementById("besoins-envoyer").addEventListener("click", function () {
  const texte = texteBesoins();
  if (texte) partagerTexte(texte, messageBesoins);
  else messageBesoins("Cochez d'abord ce qu'il vous faut.");
});
document.getElementById("besoins-vider").addEventListener("click", function () {
  if (!texteBesoins() || !confirm("Vider la liste de matériel ?")) return;
  besoins = {};
  garderBesoins();
  afficherBesoins();
});

// Les types de magasins qui correspondent aux métiers cochés
function proposerMagasins() {
  const choix = document.getElementById("mat-magasin");
  const avant = choix.value;
  const metiers = lireMetiers();
  const magasins = metiers.flatMap((metier) => metier.magasins);
  if (autreMetier()) magasins.push("fournisseur " + autreMetier());
  if (!magasins.length) magasins.push(...METIERS.find(({ id }) => id === "peintre").magasins);
  choix.replaceChildren(...[...new Set([...magasins, MAGASIN_COURANT])].map((nom) => new Option(nom)));
  if ([...choix.options].some((option) => option.value === avant)) choix.value = avant;
  preparerMagasins();
}

// Met à jour tous les écrans qui dépendent des métiers
function appliquerMetiers() {
  const noms = [...lireMetiers().map((metier) => metier.nom), autreMetier()].filter(Boolean);
  document.getElementById("metiers-choisis").textContent = noms.length ? "Vos métiers : " + noms.join(", ") + "." : "Aucun métier choisi.";
  afficherCatalogue();
  afficherBesoins();
  proposerMagasins();
}

// Appelée par app.js au démarrage
function demarrerMetiers() {
  try { besoins = JSON.parse(lireMemoire("besoins")) || {}; } catch (erreur) { /* liste vide */ }
  const autre = document.getElementById("metier-autre");
  autre.value = lireMemoire("metier-autre") || "";
  autre.addEventListener("input", function () {
    ecrireMemoire("metier-autre", autre.value);
    appliquerMetiers();
  });
  afficherChoixMetiers();
  document.getElementById("choix-metiers").open = !lireMetiers().length && !autreMetier();
  appliquerMetiers();
}
