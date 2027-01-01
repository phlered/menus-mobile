(() => {
  "use strict";

  const app = document.getElementById("app");
  const CLE_STOCKAGE = "menusMobile.cle";
  const SEL_STOCKAGE = "menusMobile.sel";
  const ITER_STOCKAGE = "menusMobile.iterations";
  const PREF_AFFICHER_COCHES = "menusMobile.courses.afficherCoches";
  const JOURS_HISTORIQUE = 10;
  const PORTIONS_MIN = 1;
  const PORTIONS_MAX = 50;
  const PHOTO_TOKEN_STOCKAGE = "menusMobile.githubToken";
  const PHOTO_MARQUEUR_PREFIXE = "menusMobile.photo.";
  const PHOTO_DB_NOM = "menusMobilePhotos";
  const PHOTO_DB_STORE = "attente";
  const PHOTO_MAX_DIMENSION = 1600;
  const PHOTO_QUALITE = 0.82;
  const PHOTO_DEPOT_DEFAUT = { proprietaire: "phlered", nom: "menus-photos", dossier: "pending" };
  const MINUTEURS_STOCKAGE = "menusMobile.minuteurs";
  const MINUTEUR_SEUIL_SECONDES = 180;
  const MINUTEUR_PAS_COURT = 30;
  const MINUTEUR_PAS_LONG = 60;
  const MINUTEUR_ALARME_DUREE_MS = 5 * 60 * 1000;
  const MINUTEUR_ALARME_INTERVALLE_MS = 2200;
  const UNITES_PLURIEL = Object.freeze({
    tranche: "tranches",
    gousse: "gousses",
    pincée: "pincées",
    sachet: "sachets",
    paquet: "paquets",
    boîte: "boîtes",
    bocal: "bocaux",
    pot: "pots",
    tasse: "tasses",
    verre: "verres",
    branche: "branches",
    brin: "brins",
    bouquet: "bouquets",
    botte: "bottes",
    tête: "têtes",
    rouleau: "rouleaux",
    tube: "tubes",
    part: "parts",
    filet: "filets",
    feuille: "feuilles",
    tige: "tiges",
    bâton: "bâtons",
    graine: "graines",
    poignée: "poignées",
    noix: "noix",
    morceau: "morceaux",
    rondelle: "rondelles",
    conserve: "conserves",
    goutte: "gouttes",
    dose: "doses",
    mesure: "mesures",
  });
  const ELISION = new Set("aeiouyàâäéèêëîïôöùûüœæ");
  let sentinelleEcran = null;
  let demandeEcran = null;
  const raisonsVeille = new Set();
  let minuteurs = [];
  let minuteursInitialises = false;
  let intervalMinuteurs = null;
  let contexteAudio = null;
  let minuteurDetailId = null;
  let surToucheDetail = null;
  let departMinuteur = null;
  let fermerRecetteActive = null;
  let modeCuisineGlobal = false;
  let minuteurToastMode = null;
  let minuteurToastModeTimer = null;
  let intervalSonnerie = null;
  let prochaineSonnerie = 0;
  const NOMS_JOURS = ["dimanche", "lundi", "mardi", "mercredi", "jeudi", "vendredi", "samedi"];
  const NOMS_MOIS = [
    "janvier", "février", "mars", "avril", "mai", "juin",
    "juillet", "août", "septembre", "octobre", "novembre", "décembre",
  ];

  const etat = {
    enveloppe: null,
    payload: null,
    jours: [],
    index: 0,
    onglet: "menus",
  };

  const SVG_MARQUE = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="4" width="18" height="17" rx="3"></rect><path d="M3 9h18M8 2v4M16 2v4M9 13h6M9 17h4"></path></svg>`;
  const SVG_APPAREIL_PHOTO = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 7h3l1.5-2h7L17 7h3a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V9a2 2 0 0 1 2-2Z"></path><circle cx="12" cy="13" r="3.5"></circle><path d="M8.2 9.4h.01"></path></svg>`;
  const SVG_REGLAGES = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"></circle><path d="M9.6 9.2a2.5 2.5 0 1 1 4.2 1.8c-.9.7-1.8 1.2-1.8 2.5"></path><path d="M12 16.7h.01"></path></svg>`;
  const SVG_MODE_CUISINE = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3.5 10.5h12.5v4.2a4.3 4.3 0 0 1-4.3 4.3H7.8a4.3 4.3 0 0 1-4.3-4.3v-4.2Z"></path><path d="M2.5 10.5h15"></path><path d="M16 12.5h4.5a1.2 1.2 0 0 1 0 2.4H16"></path><path d="M7.7 10.5V8.7a3 3 0 0 1 6 0v1.8"></path><path d="M10.7 5.7V4.2"></path></svg>`;
  const SVG_MINUTEUR = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="13" r="8"></circle><path d="M12 9v4l2.5 1.5M9 2h6M12 2v3M18.2 5.8l1.4-1.4"></path></svg>`;

  function echapperHtml(valeur) {
    return String(valeur ?? "")
      .replaceAll("&", "&amp;")
      .replaceAll("<", "&lt;")
      .replaceAll(">", "&gt;")
      .replaceAll('"', "&quot;")
      .replaceAll("'", "&#39;");
  }

  function parseIso(iso) {
    const [annee, mois, jour] = iso.split("-").map(Number);
    return new Date(Date.UTC(annee, mois - 1, jour));
  }

  function versIso(date) {
    const annee = date.getUTCFullYear();
    const mois = String(date.getUTCMonth() + 1).padStart(2, "0");
    const jour = String(date.getUTCDate()).padStart(2, "0");
    return `${annee}-${mois}-${jour}`;
  }

  function ajouterJours(iso, nombre) {
    const date = parseIso(iso);
    date.setUTCDate(date.getUTCDate() + nombre);
    return versIso(date);
  }

  function aujourdHuiIso() {
    const maintenant = new Date();
    const annee = maintenant.getFullYear();
    const mois = String(maintenant.getMonth() + 1).padStart(2, "0");
    const jour = String(maintenant.getDate()).padStart(2, "0");
    return `${annee}-${mois}-${jour}`;
  }

  function elementsDate(iso) {
    const date = parseIso(iso);
    return {
      semaine: NOMS_JOURS[date.getUTCDay()],
      jour: date.getUTCDate(),
      mois: NOMS_MOIS[date.getUTCMonth()],
      annee: date.getUTCFullYear(),
    };
  }

  function base64EnOctets(texte) {
    const binaire = atob(texte);
    const octets = new Uint8Array(binaire.length);
    for (let i = 0; i < binaire.length; i += 1) octets[i] = binaire.charCodeAt(i);
    return octets;
  }

  function octetsEnBase64(octets) {
    let binaire = "";
    for (const octet of octets) binaire += String.fromCharCode(octet);
    return btoa(binaire);
  }

  function lireStockage(cle) {
    try {
      return window.localStorage.getItem(cle);
    } catch (erreur) {
      return null;
    }
  }

  function ecrireStockage(cle, valeur) {
    try {
      window.localStorage.setItem(cle, valeur);
    } catch (erreur) {
      /* stockage indisponible */
    }
  }

  function supprimerStockage(cle) {
    try {
      window.localStorage.removeItem(cle);
    } catch (erreur) {
      /* stockage indisponible */
    }
  }

  function lireCleMemorisee() {
    const cle = lireStockage(CLE_STOCKAGE);
    const sel = lireStockage(SEL_STOCKAGE);
    const iterations = Number.parseInt(lireStockage(ITER_STOCKAGE) || "", 10);
    if (!cle || !sel || !Number.isFinite(iterations)) return null;
    return { cle, sel, iterations };
  }

  function memoriserCle(cleBits, sel, iterations) {
    ecrireStockage(CLE_STOCKAGE, octetsEnBase64(cleBits));
    ecrireStockage(SEL_STOCKAGE, sel);
    ecrireStockage(ITER_STOCKAGE, String(iterations));
  }

  function oublierCle() {
    supprimerStockage(CLE_STOCKAGE);
    supprimerStockage(SEL_STOCKAGE);
    supprimerStockage(ITER_STOCKAGE);
  }

  async function deriverCle(phrase, selBase64, iterations) {
    const encodeur = new TextEncoder();
    const sel = base64EnOctets(selBase64);
    const cleBase = await crypto.subtle.importKey(
      "raw",
      encodeur.encode(phrase),
      "PBKDF2",
      false,
      ["deriveBits"],
    );
    const bits = await crypto.subtle.deriveBits(
      { name: "PBKDF2", salt: sel, iterations, hash: "SHA-256" },
      cleBase,
      256,
    );
    return new Uint8Array(bits);
  }

  async function dechiffrer(enveloppe, cleBits) {
    const cle = await crypto.subtle.importKey(
      "raw",
      cleBits,
      { name: "AES-GCM" },
      false,
      ["decrypt"],
    );
    const iv = base64EnOctets(enveloppe.cipher.iv);
    const chiffre = base64EnOctets(enveloppe.data);
    const clair = await crypto.subtle.decrypt({ name: "AES-GCM", iv }, cle, chiffre);
    return JSON.parse(new TextDecoder().decode(clair));
  }

  function rendreEnLigne(texte) {
    let resultat = echapperHtml(texte);
    resultat = resultat.replace(/`([^`]+)`/g, "<code>$1</code>");
    resultat = resultat.replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>");
    resultat = resultat.replace(/__([^_]+)__/g, "<strong>$1</strong>");
    resultat = resultat.replace(/(^|[^*])\*([^*\n]+)\*(?!\*)/g, "$1<em>$2</em>");
    resultat = resultat.replace(/(^|[^_])_([^_\n]+)_(?!_)/g, "$1<em>$2</em>");
    resultat = resultat.replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (tout, libelle, url) => {
      const adresse = url.replaceAll("&amp;", "&");
      if (!/^(https?:\/\/|mailto:|\/|#)/i.test(adresse)) return libelle;
      return `<a href="${echapperHtml(adresse)}" target="_blank" rel="noopener noreferrer">${libelle}</a>`;
    });
    return resultat;
  }

  function estDebutDeBloc(ligne) {
    return (
      /^#{1,6}\s+/.test(ligne) ||
      /^>\s?/.test(ligne) ||
      /^([-*+]|\d+[.)])\s+/.test(ligne) ||
      /^(-{3,}|\*{3,}|_{3,})$/.test(ligne)
    );
  }

  function estLigneHtmlTechnique(ligne) {
    return (
      /^!\[/.test(ligne) ||
      /^<\/?(?:img|figure|picture|source|br|div|p|span|center)\b[^>]*>/i.test(ligne)
    );
  }

  function rendreMarkdown(markdown, { sauterTitre = false } = {}) {
    const lignes = String(markdown ?? "")
      .replaceAll("\r\n", "\n")
      .replaceAll("\r", "\n")
      .split("\n");
    const blocs = [];
    let i = 0;
    let premierH1Saute = !sauterTitre;

    while (i < lignes.length) {
      const ligne = lignes[i].trim();
      if (!ligne || estLigneHtmlTechnique(ligne)) {
        i += 1;
        continue;
      }
      const titre = ligne.match(/^(#{1,6})\s+(.+?)\s*#*$/);
      if (titre) {
        const niveau = titre[1].length;
        if (niveau === 1 && !premierH1Saute) {
          premierH1Saute = true;
          i += 1;
          continue;
        }
        const niveauHtml = Math.min(6, Math.max(2, niveau + 1));
        blocs.push(`<h${niveauHtml}>${rendreEnLigne(titre[2])}</h${niveauHtml}>`);
        i += 1;
        continue;
      }
      if (/^(-{3,}|\*{3,}|_{3,})$/.test(ligne)) {
        blocs.push("<hr>");
        i += 1;
        continue;
      }
      if (/^>\s?/.test(ligne)) {
        const morceaux = [];
        while (i < lignes.length && /^>\s?/.test(lignes[i].trim())) {
          morceaux.push(lignes[i].trim().replace(/^>\s?/, ""));
          i += 1;
        }
        blocs.push(`<blockquote><p>${rendreEnLigne(morceaux.join(" "))}</p></blockquote>`);
        continue;
      }
      if (/^[-*+]\s+/.test(ligne)) {
        const elements = [];
        while (i < lignes.length && /^[-*+]\s+/.test(lignes[i].trim())) {
          elements.push(`<li>${rendreEnLigne(lignes[i].trim().replace(/^[-*+]\s+/, ""))}</li>`);
          i += 1;
        }
        blocs.push(`<ul>${elements.join("")}</ul>`);
        continue;
      }
      if (/^\d+[.)]\s+/.test(ligne)) {
        const elements = [];
        while (i < lignes.length && /^\d+[.)]\s+/.test(lignes[i].trim())) {
          elements.push(`<li>${rendreEnLigne(lignes[i].trim().replace(/^\d+[.)]\s+/, ""))}</li>`);
          i += 1;
        }
        blocs.push(`<ol>${elements.join("")}</ol>`);
        continue;
      }
      const paragraphe = [];
      while (i < lignes.length) {
        const suivante = lignes[i].trim();
        if (!suivante || estDebutDeBloc(suivante) || estLigneHtmlTechnique(suivante)) break;
        paragraphe.push(suivante);
        i += 1;
      }
      if (paragraphe.length) {
        blocs.push(`<p>${rendreEnLigne(paragraphe.join(" "))}</p>`);
      } else {
        i += 1;
      }
    }
    return blocs.join("\n");
  }

  function normaliserComparaison(texte) {
    return String(texte ?? "")
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase();
  }

  function formaterNombre(valeur) {
    if (!Number.isFinite(valeur)) return "";
    if (Math.abs(valeur - Math.round(valeur)) < 1e-9) return String(Math.round(valeur));
    const decimales = Math.abs(valeur) >= 0.1 ? 2 : 3;
    return valeur
      .toFixed(decimales)
      .replace(/0+$/, "")
      .replace(/\.$/, "")
      .replace(".", ",");
  }

  function formaterUnite(unite, quantite) {
    if (!unite) return "";
    if (quantite !== null && Math.abs(quantite) > 1.0001) {
      return UNITES_PLURIEL[unite] || unite;
    }
    return unite;
  }

  function eliderNom(nom) {
    const n = normaliserComparaison(nom);
    if (!n) return "de ";
    if (n.startsWith("haricot")) return "de ";
    if (n.startsWith("huile") || n.startsWith("herbe") || n.startsWith("huitre")) return "d'";
    if (ELISION.has(n[0])) return "d'";
    return "de ";
  }

  function formaterIngredient(ingredient, portions, portionsBase) {
    const nom = String(ingredient?.name ?? "").trim();
    const quantiteBase = ingredient?.quantity;
    let quantite = null;
    if (quantiteBase !== null && quantiteBase !== undefined && quantiteBase !== "") {
      const nombre = Number(quantiteBase);
      if (Number.isFinite(nombre)) {
        quantite = portionsBase > 0 ? (nombre * portions) / portionsBase : nombre;
      }
    }
    const unite = ingredient?.unit || null;
    let resultat;
    if (quantite === null) {
      resultat = unite ? `${formaterUnite(unite, null)} ${eliderNom(nom)}${nom}` : nom;
    } else {
      const prefixe = ingredient?.approx ? "≈ " : "";
      if (unite) {
        resultat = `${prefixe}${formaterNombre(quantite)} ${formaterUnite(unite, quantite)} ${eliderNom(nom)}${nom}`;
      } else {
        resultat = `${prefixe}${formaterNombre(quantite)} ${nom}`;
      }
    }
    if (ingredient?.optional) resultat += " (facultatif)";
    return resultat;
  }

  function retirerSectionIngredients(markdown) {
    const lignes = String(markdown ?? "")
      .replaceAll("\r\n", "\n")
      .replaceAll("\r", "\n")
      .split("\n");
    const resultat = [];
    let niveauIngredients = null;
    for (const ligne of lignes) {
      const titre = ligne.trim().match(/^(#{1,6})\s+(.+?)\s*#*$/);
      if (titre) {
        const niveau = titre[1].length;
        if (niveauIngredients !== null && niveau <= niveauIngredients) niveauIngredients = null;
        if (niveauIngredients === null && /ingr[ée]dients?/i.test(titre[2])) {
          niveauIngredients = niveau;
          continue;
        }
      }
      if (niveauIngredients === null) resultat.push(ligne);
    }
    return resultat.join("\n");
  }

  function adapterMentionPortions(markdown, portions) {
    return String(markdown ?? "").replace(
      /Pour\s+\d+\s+personnes?/gi,
      `Pour ${portions} personne${portions > 1 ? "s" : ""}`,
    );
  }

  function htmlIngredientsAjustes(recette, portions) {
    const lignes = (recette.ingredients || [])
      .map(
        (ingredient) =>
          `<li>${echapperHtml(formaterIngredient(ingredient, portions, Number(recette.servings)))}</li>`,
      )
      .join("");
    const note = recette.servings_approx
      ? '<p class="ingredients-note">Portions de base estimées.</p>'
      : "";
    return `<section class="ingredients-ajustes">
      <h2>Ingrédients</h2>
      <p class="ingredients-sous-titre">Pour ${portions} personne${portions > 1 ? "s" : ""}</p>
      ${note}
      <ul>${lignes}</ul>
    </section>`;
  }

  async function activerEcranAllume() {
    if (!("wakeLock" in navigator)) return false;
    if (sentinelleEcran) return true;
    if (demandeEcran) return demandeEcran;
    demandeEcran = (async () => {
      try {
        const sentinelle = await navigator.wakeLock.request("screen");
        sentinelleEcran = sentinelle;
        sentinelle.addEventListener("release", () => {
          if (sentinelleEcran === sentinelle) sentinelleEcran = null;
        });
        return true;
      } catch (erreur) {
        sentinelleEcran = null;
        return false;
      } finally {
        demandeEcran = null;
      }
    })();
    return demandeEcran;
  }

  async function libererEcranAllume() {
    const sentinelle = sentinelleEcran;
    sentinelleEcran = null;
    if (!sentinelle) return;
    try {
      await sentinelle.release();
    } catch (erreur) {
      /* veille déjà libérée */
    }
  }

  async function demanderVeille(raison) {
    raisonsVeille.add(raison);
    const ok = await activerEcranAllume();
    if (!ok) raisonsVeille.delete(raison);
    return ok;
  }

  async function relacherVeille(raison) {
    raisonsVeille.delete(raison);
    if (raisonsVeille.size === 0) await libererEcranAllume();
  }

  function htmlMarque() {
    return `<div class="brand"><span class="brand-mark">${SVG_MARQUE}</span><span>Menus</span></div>`;
  }

  function configDepotPhotos() {
    const fourni = etat.payload?.photo_depot;
    return {
      proprietaire: String(fourni?.proprietaire || PHOTO_DEPOT_DEFAUT.proprietaire),
      nom: String(fourni?.nom || PHOTO_DEPOT_DEFAUT.nom),
      dossier: String(fourni?.dossier || PHOTO_DEPOT_DEFAUT.dossier),
    };
  }

  function lireTokenGithub() {
    return String(lireStockage(PHOTO_TOKEN_STOCKAGE) || "").trim();
  }

  function enregistrerTokenGithub(valeur) {
    const token = String(valeur || "").trim();
    if (token) ecrireStockage(PHOTO_TOKEN_STOCKAGE, token);
    else supprimerStockage(PHOTO_TOKEN_STOCKAGE);
  }

  function clePhoto(source, slug) {
    return `${source}--${slug}`;
  }

  function lireMarqueurPhoto(cle) {
    const brut = lireStockage(PHOTO_MARQUEUR_PREFIXE + cle);
    if (!brut) return null;
    try {
      const valeur = JSON.parse(brut);
      return valeur && typeof valeur === "object" ? valeur : null;
    } catch (erreur) {
      return null;
    }
  }

  function ecrireMarqueurPhoto(cle, statut = "envoyee") {
    ecrireStockage(
      PHOTO_MARQUEUR_PREFIXE + cle,
      JSON.stringify({ statut, date: Date.now() }),
    );
  }

  function effacerMarqueurPhoto(cle) {
    supprimerStockage(PHOTO_MARQUEUR_PREFIXE + cle);
  }

  function etatPhotoRecette(recette, cle) {
    const photoSite = Boolean(recette?.photo_site);
    const photoMaj = recette?.photo_maj ? Date.parse(recette.photo_maj) : 0;
    const marqueur = lireMarqueurPhoto(cle);
    if (marqueur && Number.isFinite(marqueur.date)) {
      if (photoSite && photoMaj && photoMaj >= marqueur.date) {
        effacerMarqueurPhoto(cle);
        return "site";
      }
      return "envoyee";
    }
    return photoSite ? "site" : "aucune";
  }

  function ouvrirBasePhotos() {
    return new Promise((resolve, reject) => {
      if (!("indexedDB" in window)) {
        reject(new Error("Stockage local des photos indisponible."));
        return;
      }
      const requete = indexedDB.open(PHOTO_DB_NOM, 1);
      requete.onupgradeneeded = () => {
        const base = requete.result;
        if (!base.objectStoreNames.contains(PHOTO_DB_STORE)) {
          base.createObjectStore(PHOTO_DB_STORE, { keyPath: "cle" });
        }
      };
      requete.onsuccess = () => resolve(requete.result);
      requete.onerror = () => reject(requete.error || new Error("Stockage local des photos indisponible."));
    });
  }

  async function operationPhotos(mode, action) {
    const base = await ouvrirBasePhotos();
    return new Promise((resolve, reject) => {
      const transaction = base.transaction(PHOTO_DB_STORE, mode);
      const magasin = transaction.objectStore(PHOTO_DB_STORE);
      let requete;
      try {
        requete = action(magasin);
      } catch (erreur) {
        reject(erreur);
        return;
      }
      transaction.onabort = () => {
        reject(transaction.error || new Error("Stockage local des photos indisponible."));
      };
      transaction.onerror = () => {
        reject(transaction.error || new Error("Stockage local des photos indisponible."));
      };
      requete.onsuccess = () => resolve(requete.result);
      requete.onerror = () => reject(requete.error || new Error("Stockage local des photos indisponible."));
    });
  }

  function enregistrerPhotoAttente(photo) {
    return operationPhotos("readwrite", (magasin) => magasin.put(photo));
  }

  function lirePhotoAttente(cle) {
    return operationPhotos("readonly", (magasin) => magasin.get(cle));
  }

  function supprimerPhotoAttente(cle) {
    return operationPhotos("readwrite", (magasin) => magasin.delete(cle));
  }

  function listerPhotosAttente() {
    return operationPhotos("readonly", (magasin) => magasin.getAll());
  }

  function blobEnBase64(blob) {
    return new Promise((resolve, reject) => {
      const lecteur = new FileReader();
      lecteur.onload = () => {
        const resultat = String(lecteur.result || "");
        const virgule = resultat.indexOf(",");
        resolve(virgule >= 0 ? resultat.slice(virgule + 1) : "");
      };
      lecteur.onerror = () => reject(lecteur.error || new Error("Lecture de la photo impossible."));
      lecteur.readAsDataURL(blob);
    });
  }

  async function chargerImageFichier(fichier) {
    if ("createImageBitmap" in window) {
      try {
        return await createImageBitmap(fichier, { imageOrientation: "from-image" });
      } catch (erreur) {
        /* essayer avec Image */
      }
    }
    return new Promise((resolve, reject) => {
      const image = new Image();
      const url = URL.createObjectURL(fichier);
      image.onload = () => {
        URL.revokeObjectURL(url);
        resolve(image);
      };
      image.onerror = () => {
        URL.revokeObjectURL(url);
        reject(new Error("Photo illisible ou format non pris en charge."));
      };
      image.src = url;
    });
  }

  async function compresserPhoto(fichier) {
    const image = await chargerImageFichier(fichier);
    const largeur = image.width || image.naturalWidth || 0;
    const hauteur = image.height || image.naturalHeight || 0;
    if (!largeur || !hauteur) throw new Error("Dimensions de la photo illisibles.");
    const echelle = Math.min(1, PHOTO_MAX_DIMENSION / Math.max(largeur, hauteur));
    const largeurCible = Math.max(1, Math.round(largeur * echelle));
    const hauteurCible = Math.max(1, Math.round(hauteur * echelle));
    const canvas = document.createElement("canvas");
    canvas.width = largeurCible;
    canvas.height = hauteurCible;
    const contexte = canvas.getContext("2d");
    if (!contexte) throw new Error("Impossible de préparer la photo.");
    contexte.fillStyle = "#ffffff";
    contexte.fillRect(0, 0, largeurCible, hauteurCible);
    contexte.drawImage(image, 0, 0, largeurCible, hauteurCible);
    if (typeof image.close === "function") image.close();
    const blob = await new Promise((resolve) => canvas.toBlob(resolve, "image/jpeg", PHOTO_QUALITE));
    if (!blob) throw new Error("Impossible de préparer la photo.");
    if (blob.size > 10 * 1024 * 1024) throw new Error("Photo trop volumineuse après compression.");
    return blob;
  }

  function entetesGithub(token, avecJson = false) {
    const entetes = {
      Authorization: `Bearer ${token}`,
      Accept: "application/vnd.github+json",
      "X-GitHub-Api-Version": "2022-11-28",
    };
    if (avecJson) entetes["Content-Type"] = "application/json";
    return entetes;
  }

  function urlDepotGithub() {
    const config = configDepotPhotos();
    return `https://api.github.com/repos/${encodeURIComponent(config.proprietaire)}/${encodeURIComponent(config.nom)}`;
  }

  function urlContenuPhotoGithub(nomFichier) {
    const config = configDepotPhotos();
    const segments = `${config.dossier}/${nomFichier}`.split("/").filter(Boolean).map(encodeURIComponent);
    return `${urlDepotGithub()}/contents/${segments.join("/")}`;
  }

  function erreurGithub(reponse, donnees) {
    const detail = donnees && donnees.message ? ` (${donnees.message})` : "";
    if (reponse.status === 401) return new Error("Jeton GitHub invalide ou expiré.");
    if (reponse.status === 403) return new Error(`Le jeton GitHub n'a pas les droits nécessaires${detail}.`);
    if (reponse.status === 404) return new Error("Dépôt GitHub introuvable ou inaccessible avec ce jeton.");
    return new Error(`GitHub a refusé l'opération (${reponse.status})${detail}.`);
  }

  async function testerTokenGithub(token) {
    const valeur = String(token || lireTokenGithub() || "").trim();
    if (!valeur) throw new Error("Jeton GitHub manquant.");
    const reponse = await fetch(urlDepotGithub(), { headers: entetesGithub(valeur) });
    if (!reponse.ok) {
      let donnees = null;
      try {
        donnees = await reponse.json();
      } catch (erreur) {
        /* réponse non JSON */
      }
      throw erreurGithub(reponse, donnees);
    }
  }

  async function envoyerPhotoGithub(photo) {
    const token = lireTokenGithub();
    if (!token) throw new Error("Configure d'abord le jeton GitHub.");
    const nomFichier = `${photo.source}--${photo.slug}.jpg`;
    const url = urlContenuPhotoGithub(nomFichier);
    let sha = null;
    const existante = await fetch(url, { headers: entetesGithub(token) });
    if (existante.ok) {
      const donnees = await existante.json();
      sha = donnees.sha || null;
    } else if (existante.status !== 404) {
      let donnees = null;
      try {
        donnees = await existante.json();
      } catch (erreur) {
        /* réponse non JSON */
      }
      throw erreurGithub(existante, donnees);
    }
    const contenu = await blobEnBase64(photo.blob);
    const corps = {
      message: `photo ${photo.source} : ${photo.slug}`,
      content: contenu,
      branch: "main",
    };
    if (sha) corps.sha = sha;
    let reponse = await fetch(url, {
      method: "PUT",
      headers: entetesGithub(token, true),
      body: JSON.stringify(corps),
    });
    if (reponse.status === 409) {
      const relue = await fetch(url, { headers: entetesGithub(token) });
      if (relue.ok) {
        const donnees = await relue.json();
        corps.sha = donnees.sha;
        reponse = await fetch(url, {
          method: "PUT",
          headers: entetesGithub(token, true),
          body: JSON.stringify(corps),
        });
      }
    }
    if (!reponse.ok) {
      let donnees = null;
      try {
        donnees = await reponse.json();
      } catch (erreur) {
        /* réponse non JSON */
      }
      throw erreurGithub(reponse, donnees);
    }
    return reponse.json();
  }

  let vidagePhotosEnCours = false;

  async function viderPhotosAttente() {
    if (vidagePhotosEnCours || !navigator.onLine || !lireTokenGithub()) return;
    vidagePhotosEnCours = true;
    try {
      const photos = await listerPhotosAttente();
      for (const photo of photos) {
        if (photo.statut === "brouillon") continue;
        try {
          await envoyerPhotoGithub(photo);
          await supprimerPhotoAttente(photo.cle);
          ecrireMarqueurPhoto(photo.cle, "envoyee");
          document.dispatchEvent(new CustomEvent("menus-photo-envoyee", { detail: { cle: photo.cle } }));
        } catch (erreur) {
          break;
        }
      }
    } catch (erreur) {
      /* stockage local indisponible */
    } finally {
      vidagePhotosEnCours = false;
    }
  }

  function fermerReglages() {
    const overlay = document.getElementById("reglages-overlay");
    if (!overlay) return;
    overlay.remove();
    if (surToucheReglages) document.removeEventListener("keydown", surToucheReglages);
    surToucheReglages = null;
    document.body.style.overflow = document.getElementById("recette-overlay") ? "hidden" : "";
  }

  let surToucheReglages = null;

  function ouvrirReglages(messageInitial = "") {
    if (document.getElementById("reglages-overlay")) fermerReglages();
    const overlay = document.createElement("div");
    overlay.id = "reglages-overlay";
    overlay.className = "reglages-overlay";
    overlay.setAttribute("role", "dialog");
    overlay.setAttribute("aria-modal", "true");
    overlay.setAttribute("aria-labelledby", "reglages-titre");
    overlay.innerHTML = `
      <div class="reglages-panneau" role="document">
        <header class="reglages-entete">
          <div>
            <p class="reglages-surtitre">menus-mobile</p>
            <h2 id="reglages-titre">Aide et réglages</h2>
          </div>
          <button type="button" class="reglages-fermer" id="reglages-fermer" aria-label="Fermer l’aide et les réglages">×</button>
        </header>
        <section class="reglages-section" aria-labelledby="reglages-github-titre">
          <h3 id="reglages-github-titre">GitHub — photos</h3>
          <p class="reglages-note">Les photos prises depuis l'iPhone ne sont pas envoyées directement sur le site public des recettes. Elles passent d'abord par un espace privé réservé aux photos, <strong>${echapperHtml(configDepotPhotos().proprietaire + "/" + configDepotPhotos().nom)}</strong>, sur GitHub. Menus sur le Mac vient ensuite les y chercher pour les ajouter au site.</p>
          <p class="reglages-note">Cela garde les photos privées jusqu'à leur publication et permet à l'iPhone de les envoyer même quand le Mac est éteint.</p>
          <p class="reglages-note">Pour autoriser cet envoi, l'app a besoin d'un <strong>jeton GitHub</strong> : un mot de passe technique, limité à ce seul dépôt de photos et révocable à tout moment. Il reste stocké sur cet iPhone et n'est jamais publié.</p>
          <details class="reglages-details-jeton">
            <summary>Comment créer le jeton ?</summary>
            <ol>
              <li>Sur github.com : <strong>Settings → Developer settings → Personal access tokens → Fine-grained tokens</strong>.</li>
              <li>Créer un jeton limité au seul dépôt <strong>${echapperHtml(configDepotPhotos().proprietaire + "/" + configDepotPhotos().nom)}</strong>.</li>
              <li>Dans <strong>Repository permissions</strong>, autoriser <strong>Contents</strong> en <strong>Read and write</strong>.</li>
              <li>Copier le jeton, puis le coller dans le champ ci-dessous.</li>
            </ol>
          </details>
          <label class="reglages-champ">
            <span>Jeton GitHub</span>
            <input type="password" id="reglages-token" autocomplete="off" spellcheck="false" placeholder="github_pat_…">
          </label>
          <p class="reglages-message" id="reglages-message" hidden></p>
          <p class="reglages-etat" id="reglages-etat"></p>
          <div class="reglages-actions">
            <button type="button" class="reglages-primaire" id="reglages-enregistrer">Enregistrer</button>
            <button type="button" class="lien-discret" id="reglages-tester">Tester</button>
            <button type="button" class="lien-discret" id="reglages-oublier">Oublier</button>
          </div>
        </section>
        <section class="reglages-section reglages-guide" aria-labelledby="reglages-guide-titre">
          <h3 id="reglages-guide-titre">Mode d’emploi</h3>
          <details open>
            <summary>Menus et recettes</summary>
            <ul>
              <li>L’app s’ouvre sur le menu du jour. Les flèches ou un glissement horizontal changent de jour ; les points en bas permettent de revenir à un jour précis.</li>
              <li>Chaque jour affiche le <strong>midi</strong> et le <strong>soir</strong>. Toucher un plat ouvre la recette.</li>
              <li>Dans une recette, le bouton ‹ en bas de l’écran ou un glissement depuis le bord gauche permet de revenir au menu sans remonter en haut de la page.</li>
              <li>La recette s’adapte aux convives du repas : les quantités sont recalculées et peuvent être ajustées avec − / + pour la session en cours.</li>
            </ul>
          </details>
          <details>
            <summary>Mode cuisine</summary>
            <ul>
              <li>Le bouton casserole du dock en bas de l’écran active le mode cuisine global : l’écran reste allumé sur toutes les pages et les recettes. Un message de 3 secondes le confirme à l’activation.</li>
              <li>Toucher à nouveau ce bouton pour quitter le mode. Il reste actif en changeant de recette ou d’onglet, et redémarre désactivé au rechargement de l’app.</li>
            </ul>
          </details>
          <details>
            <summary>Minuteurs de recette</summary>
            <ul>
              <li>Des boutons ⏱ apparaissent dans les étapes de <strong>Préparation</strong> lorsqu’une durée de 3 minutes ou plus est détectée. Pour une plage (« 10 à 15 min »), le minuteur démarre sur la durée basse (10 min).</li>
              <li>Toucher un bouton ⏱ démarre le minuteur ; il reste actif si on quitte la recette.</li>
              <li>Le bandeau en bas de l’écran présente les minuteurs côte à côte, classés par temps restant croissant (le plus court en premier) : balayer horizontalement pour les voir tous. Chaque carte compacte affiche uniquement la recette/tâche et le temps restant.</li>
              <li>Toucher une carte ouvre le minuteur en grand : grands boutons − / +, Pause / Reprendre et Fermer le minuteur. Toucher à côté referme la fenêtre sans arrêter le minuteur ; Fermer le minuteur l’arrête et le retire.</li>
              <li>À la fin d’un minuteur, une sonnerie boucle jusqu’à « Arrêter la sonnerie » ou 5 minutes maximum. Un bandeau d’alerte en haut de l’écran et un halo clignotant autour de la fenêtre signalent la fin, même si le son est faible ou coupé.</li>
              <li>Quand aucun minuteur n’existe, un bouton rond avec une icône de minuteur permet d’en créer un. Quand des minuteurs existent, le bandeau commence par un bouton + pour ajouter un minuteur personnalisé (libellé/tâche et durée).</li>
              <li>Les minuteurs sont conservés si l’app est rechargée et l’écran reste allumé tant qu’un minuteur tourne. iOS peut suspendre le son d’un minuteur si l’app est verrouillée ou en arrière-plan.</li>
            </ul>
          </details>
          <details>
            <summary>Photos des recettes</summary>
            <ul>
              <li>Sur une recette d’un menu planifié, l’icône appareil photo prend une photo, l’affiche en aperçu puis le bouton <strong>Insérer dans les recettes</strong> l’envoie vers le dépôt privé GitHub.</li>
              <li>Une seule photo est mémorisée par recette ; reprendre une photo remplace la précédente.</li>
              <li>Le point orange sur l’appareil photo indique une photo prise non envoyée, en file d’attente ou envoyée en attente de publication. La coche verte indique une photo déjà présente sur le site recettes.</li>
              <li>Si une photo est déjà en ligne, une confirmation est demandée avant de la remplacer.</li>
              <li>La photo est publiée sur le site recettes depuis Menus sur le Mac ; elle n’est pas affichée dans l’app.</li>
              <li>Hors ligne, la photo reste en attente sur l’iPhone et part automatiquement au retour du réseau.</li>
            </ul>
          </details>
          <details>
            <summary>Liste de courses</summary>
            <ul>
              <li>L’onglet <strong>Courses</strong> affiche la dernière liste publiée depuis le Mac, avec la date de mise à jour.</li>
              <li>Toucher un article le coche. Les articles cochés sont masqués par défaut ; la case <strong>Afficher les articles cochés</strong> les réaffiche.</li>
              <li>La barre indique la progression et <strong>Tout décocher</strong> réinitialise les cases de la liste. Les cases restent locales à cet iPhone.</li>
            </ul>
          </details>
          <details>
            <summary>Hors ligne et confidentialité</summary>
            <ul>
              <li>Après une première ouverture en ligne, les menus, recettes et la dernière liste restent consultables hors ligne.</li>
              <li>Les données publiées sont chiffrées (AES-256-GCM) et déverrouillées par la phrase secrète, mémorisée sur cet appareil.</li>
              <li>Le jeton GitHub reste local à l’iPhone et peut être oublié à tout moment. Il ne donne accès qu’au dépôt privé des photos.</li>
            </ul>
          </details>
        </section>
      </div>`;
    document.body.append(overlay);
    document.body.style.overflow = "hidden";

    const champToken = overlay.querySelector("#reglages-token");
    const message = overlay.querySelector("#reglages-message");
    const etatToken = overlay.querySelector("#reglages-etat");
    if (champToken) champToken.value = lireTokenGithub();

    const afficherMessage = (texte, type = "info") => {
      if (!message) return;
      message.textContent = texte || "";
      message.dataset.type = type;
      message.hidden = !texte;
    };
    const majEtatToken = () => {
      if (!etatToken) return;
      etatToken.textContent = lireTokenGithub()
        ? "Un jeton GitHub est enregistré sur cet appareil."
        : "Aucun jeton GitHub configuré.";
    };
    majEtatToken();
    if (messageInitial) afficherMessage(messageInitial, "info");

    overlay.querySelector("#reglages-fermer")?.addEventListener("click", fermerReglages);
    overlay.addEventListener("click", (evenement) => {
      if (evenement.target === overlay) fermerReglages();
    });

    overlay.querySelector("#reglages-enregistrer")?.addEventListener("click", () => {
      const valeur = String(champToken?.value || "").trim();
      if (!valeur) {
        afficherMessage("Saisis un jeton GitHub.", "erreur");
        return;
      }
      enregistrerTokenGithub(valeur);
      majEtatToken();
      afficherMessage("Jeton enregistré sur cet appareil.", "succes");
      viderPhotosAttente();
    });

    overlay.querySelector("#reglages-tester")?.addEventListener("click", async () => {
      const valeur = String(champToken?.value || "").trim() || lireTokenGithub();
      afficherMessage("Test de la connexion GitHub…", "info");
      try {
        await testerTokenGithub(valeur);
        afficherMessage("Connexion GitHub OK.", "succes");
      } catch (erreur) {
        afficherMessage(erreur.message || "Connexion GitHub impossible.", "erreur");
      }
    });

    overlay.querySelector("#reglages-oublier")?.addEventListener("click", () => {
      enregistrerTokenGithub("");
      if (champToken) champToken.value = "";
      majEtatToken();
      afficherMessage("Jeton oublié sur cet appareil.", "info");
    });

    surToucheReglages = (evenement) => {
      if (evenement.key === "Escape") fermerReglages();
    };
    document.addEventListener("keydown", surToucheReglages);
    overlay.querySelector("#reglages-fermer")?.focus();
  }

  function secondesDepuisUnite(valeur, unite) {
    const nombre = Number(String(valeur ?? "").replace(",", "."));
    if (!Number.isFinite(nombre)) return 0;
    const u = String(unite || "").toLowerCase();
    if (u.startsWith("h")) return nombre * 3600;
    if (u.startsWith("min")) return nombre * 60;
    return nombre;
  }

  function analyserDureesTexte(texte) {
    const uh = "(?:heures?|h)";
    const ums = "(?:minutes?|min|secondes?|sec|s)";
    const cUms = `(${ums}\\b)`;
    const regexes = [
      new RegExp(
        `(\\d+(?:[.,]\\d+)?)\\s*${uh}\\b(?:\\s*(\\d{1,2}))?\\s*(?:à|ou|[-–—])\\s*(\\d+(?:[.,]\\d+)?)\\s*${uh}\\b(?:\\s*(\\d{1,2}))?`,
        "gi",
      ),
      new RegExp(
        `(\\d+(?:[.,]\\d+)?)\\s*${cUms}\\s*(?:à|ou|[-–—])\\s*(\\d+(?:[.,]\\d+)?)\\s*${cUms}`,
        "gi",
      ),
      new RegExp(
        `(\\d+(?:[.,]\\d+)?)\\s*(?:à|ou|[-–—])\\s*(\\d+(?:[.,]\\d+)?)\\s*${cUms}`,
        "gi",
      ),
      new RegExp(
        `(\\d+(?:[.,]\\d+)?)\\s*${uh}\\b(?:\\s*(\\d{1,2})\\s*(?:min(?:utes?)?)?)?`,
        "gi",
      ),
      new RegExp(`(\\d+(?:[.,]\\d+)?)\\s*${cUms}`, "gi"),
    ];
    const resultats = [];
    let position = 0;
    while (position < texte.length) {
      let meilleur = null;
      for (let index = 0; index < regexes.length; index += 1) {
        const regex = regexes[index];
        regex.lastIndex = position;
        const m = regex.exec(texte);
        if (m && (!meilleur || m.index < meilleur.m.index)) {
          meilleur = { m, index, regex };
        }
      }
      if (!meilleur) break;
      const { m, index, regex } = meilleur;
      let secondes = 0;
      if (index === 0) {
        const h1 = secondesDepuisUnite(m[1], "h");
        const min1 = Number(m[2] || 0) * 60;
        secondes = h1 + min1;
      } else if (index === 1) {
        secondes = secondesDepuisUnite(m[1], m[2]);
      } else if (index === 2) {
        secondes = secondesDepuisUnite(m[1], m[3]);
      } else if (index === 3) {
        secondes = secondesDepuisUnite(m[1], "h") + Number(m[2] || 0) * 60;
      } else {
        secondes = secondesDepuisUnite(m[1], m[2]);
      }
      if (Number.isFinite(secondes) && secondes >= MINUTEUR_SEUIL_SECONDES) {
        resultats.push({
          secondes: Math.round(secondes),
          index: m.index,
          avant: texte.slice(0, m.index),
        });
      }
      position = Math.max(regex.lastIndex || m.index + 1, m.index + 1);
    }
    return resultats;
  }

  function formaterDureeMinuteur(secondes) {
    const total = Math.max(0, Math.round(secondes));
    const heures = Math.floor(total / 3600);
    const minutes = Math.floor((total % 3600) / 60);
    const sec = total % 60;
    if (heures > 0) {
      if (minutes > 0) return `${heures} h ${String(minutes).padStart(2, "0")}`;
      return `${heures} h`;
    }
    if (minutes > 0) {
      if (sec > 0) return `${minutes} min ${String(sec).padStart(2, "0")} s`;
      return `${minutes} min`;
    }
    return `${sec} s`;
  }

  function formaterCompteRebours(secondes) {
    const total = Math.max(0, Math.ceil(secondes));
    const heures = Math.floor(total / 3600);
    const minutes = Math.floor((total % 3600) / 60);
    const sec = total % 60;
    if (heures > 0) {
      return `${heures}:${String(minutes).padStart(2, "0")}:${String(sec).padStart(2, "0")}`;
    }
    return `${String(minutes).padStart(2, "0")}:${String(sec).padStart(2, "0")}`;
  }

  function extraireTacheEtape(texte, index, numeroEtape) {
    let avant = String(texte || "")
      .slice(0, index)
      .replace(/\s+/g, " ")
      .trim()
      .replace(/^[\s\d.)-]+/, "");
    if (!avant) return `Étape ${numeroEtape}`;
    if (avant.length > 64) {
      avant = `${avant.slice(0, 64).replace(/\s+\S*$/, "")}…`;
    }
    return avant;
  }

  function chargerMinuteursStockes() {
    minuteurs = [];
    const brut = lireStockage(MINUTEURS_STOCKAGE);
    if (!brut) return;
    try {
      const liste = JSON.parse(brut);
      if (!Array.isArray(liste)) return;
      const maintenant = Date.now();
      minuteurs = liste
        .filter((item) => item && typeof item.id === "string" && Number.isFinite(Number(item.duree)))
        .map((item) => {
          const t = { ...item, duree: Number(item.duree), restant: Number(item.restant) || 0 };
          if (!t.texte) t.texte = t.tache || "Minuteur";
          if (!Number.isFinite(t.alarmeJusquA)) t.alarmeJusquA = null;
          if (typeof t.sonnerieArretee !== "boolean") t.sonnerieArretee = true;
          if (t.statut === "actif") {
            if (!Number.isFinite(t.deadline) || t.deadline <= maintenant) {
              const fin = (Number.isFinite(t.deadline) ? t.deadline : maintenant) + MINUTEUR_ALARME_DUREE_MS;
              t.statut = "termine";
              t.restant = 0;
              t.deadline = null;
              t.alerteJouee = true;
              t.alarmeJusquA = fin;
              t.sonnerieArretee = fin <= maintenant;
            } else {
              t.alarmeJusquA = null;
              t.sonnerieArretee = false;
            }
          } else if (t.statut === "pause") {
            if (!Number.isFinite(t.restant)) t.restant = t.duree;
            t.alarmeJusquA = null;
            t.sonnerieArretee = false;
          } else {
            t.statut = "termine";
            t.restant = 0;
            t.deadline = null;
            if (!t.alarmeJusquA || t.alarmeJusquA <= maintenant) t.sonnerieArretee = true;
          }
          return t;
        });
      trierMinuteurs();
    } catch (erreur) {
      minuteurs = [];
    }
  }

  function sauvegarderMinuteurs() {
    ecrireStockage(MINUTEURS_STOCKAGE, JSON.stringify(minuteurs));
  }

  function tempsRestantMinuteur(t) {
    if (t.statut === "actif") {
      return Math.max(0, Math.ceil(((t.deadline || Date.now()) - Date.now()) / 1000));
    }
    return Math.max(0, Math.ceil(t.restant || 0));
  }

  function pasMinuteur(t) {
    return t.duree < 600 ? MINUTEUR_PAS_COURT : MINUTEUR_PAS_LONG;
  }

  function trierMinuteurs() {
    minuteurs.sort((a, b) => {
      const tempsA = tempsRestantMinuteur(a);
      const tempsB = tempsRestantMinuteur(b);
      if (tempsA !== tempsB) return tempsA - tempsB;
      return (a.cree_le || 0) - (b.cree_le || 0);
    });
  }

  function preparerAudio() {
    try {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;
      if (!contexteAudio) contexteAudio = new AudioCtx();
      if (contexteAudio.state === "suspended") contexteAudio.resume().catch(() => {});
    } catch (erreur) {
      /* audio indisponible */
    }
  }

  function estSonnerieActive(t) {
    return Boolean(
      t &&
        t.statut === "termine" &&
        !t.sonnerieArretee &&
        Number.isFinite(t.alarmeJusquA) &&
        Date.now() < t.alarmeJusquA,
    );
  }

  function jouerMotifSonnerie() {
    preparerAudio();
    try {
      if (contexteAudio) {
        const depart = contexteAudio.currentTime;
        for (let i = 0; i < 4; i += 1) {
          const oscillateur = contexteAudio.createOscillator();
          const gain = contexteAudio.createGain();
          oscillateur.type = i % 2 === 0 ? "square" : "triangle";
          oscillateur.frequency.value = i % 2 === 0 ? 880 : 1175;
          gain.gain.setValueAtTime(0.0001, depart + i * 0.28);
          gain.gain.exponentialRampToValueAtTime(0.45, depart + i * 0.28 + 0.02);
          gain.gain.exponentialRampToValueAtTime(0.0001, depart + i * 0.28 + 0.22);
          oscillateur.connect(gain).connect(contexteAudio.destination);
          oscillateur.start(depart + i * 0.28);
          oscillateur.stop(depart + i * 0.28 + 0.25);
        }
      }
    } catch (erreur) {
      /* audio indisponible */
    }
    if (navigator.vibrate) {
      try {
        navigator.vibrate([400, 150, 400]);
      } catch (erreur) {
        /* vibration indisponible */
      }
    }
  }

  function arreterBoucleSonnerie() {
    if (intervalSonnerie) {
      clearInterval(intervalSonnerie);
      intervalSonnerie = null;
    }
    if (navigator.vibrate) {
      try {
        navigator.vibrate(0);
      } catch (erreur) {
        /* vibration indisponible */
      }
    }
  }

  function majAlerteGlobal(actives = null) {
    const alerte = document.getElementById("alerte-minuteur");
    if (!alerte) return;
    const liste = actives || minuteurs.filter(estSonnerieActive);
    if (!liste.length) {
      alerte.hidden = true;
      return;
    }
    const texte = document.getElementById("alerte-minuteur-texte");
    if (texte) {
      texte.textContent =
        liste.length === 1
          ? `Minuteur terminé : ${liste[0].texte || liste[0].tache || "Minuteur"}`
          : `${liste.length} minuteurs terminés`;
    }
    alerte.hidden = false;
  }

  function majSonnerieMinuteurs() {
    const actives = minuteurs.filter(estSonnerieActive);
    if (!actives.length) {
      arreterBoucleSonnerie();
      document.body.classList.remove("alarme-minuteur-active");
      majAlerteGlobal([]);
      return;
    }
    document.body.classList.add("alarme-minuteur-active");
    majAlerteGlobal(actives);
    if (!intervalSonnerie) {
      jouerMotifSonnerie();
      prochaineSonnerie = Date.now() + MINUTEUR_ALARME_INTERVALLE_MS;
      intervalSonnerie = setInterval(sonnerieTick, 500);
    }
  }

  function sonnerieTick() {
    const maintenant = Date.now();
    let change = false;
    for (const t of minuteurs) {
      if (
        t.statut === "termine" &&
        !t.sonnerieArretee &&
        t.alarmeJusquA &&
        maintenant >= t.alarmeJusquA
      ) {
        t.sonnerieArretee = true;
        change = true;
      }
    }
    const actives = minuteurs.filter(estSonnerieActive);
    if (!actives.length) {
      if (change) {
        sauvegarderMinuteurs();
        rendreBanniereMinuteurs();
        if (minuteurDetailId) rendreDetailMinuteur();
      }
      arreterBoucleSonnerie();
      document.body.classList.remove("alarme-minuteur-active");
      majAlerteGlobal([]);
      return;
    }
    if (change) {
      sauvegarderMinuteurs();
      rendreBanniereMinuteurs();
      if (minuteurDetailId) rendreDetailMinuteur();
    }
    majAlerteGlobal(actives);
    if (maintenant >= prochaineSonnerie) {
      jouerMotifSonnerie();
      prochaineSonnerie = maintenant + MINUTEUR_ALARME_INTERVALLE_MS;
    }
  }

  function arreterSonnerieMinuteurs() {
    let change = false;
    for (const t of minuteurs) {
      if (estSonnerieActive(t)) {
        t.sonnerieArretee = true;
        change = true;
      }
    }
    if (!change) {
      majSonnerieMinuteurs();
      return;
    }
    sauvegarderMinuteurs();
    arreterBoucleSonnerie();
    document.body.classList.remove("alarme-minuteur-active");
    majAlerteGlobal([]);
    rendreBanniereMinuteurs();
    if (minuteurDetailId) rendreDetailMinuteur();
  }

  function texteTempsMinuteur(t) {
    return t.statut === "termine" ? "Terminé" : formaterCompteRebours(tempsRestantMinuteur(t));
  }

  function htmlCarteMinuteur(t) {
    const label = t.texte || t.tache || "Minuteur";
    const termine = t.statut === "termine";
    const classes = `minuteur-carte${termine ? " termine" : ""}${t.statut === "pause" ? " pause" : ""}${t.statut === "actif" ? " actif" : ""}`;
    return `<button type="button" class="${classes}" data-id="${echapperHtml(t.id)}" aria-label="${echapperHtml(label)} — ${echapperHtml(texteTempsMinuteur(t))}" title="${echapperHtml(label)}">
      <span class="minuteur-tache">${echapperHtml(label)}</span>
      <span class="minuteur-temps">${echapperHtml(texteTempsMinuteur(t))}</span>
    </button>`;
  }

  function elementCarteMinuteur(id) {
    return Array.from(document.querySelectorAll(".minuteur-carte")).find(
      (element) => element.dataset.id === id,
    ) || null;
  }

  function majCarteMinuteur(t) {
    const carte = elementCarteMinuteur(t.id);
    if (!carte) return;
    const label = t.texte || t.tache || "Minuteur";
    const texte = texteTempsMinuteur(t);
    const temps = carte.querySelector(".minuteur-temps");
    if (temps) temps.textContent = texte;
    carte.setAttribute("aria-label", `${label} — ${texte}`);
  }

  function fermerDetailMinuteur() {
    const overlay = document.getElementById("minuteur-detail-overlay");
    if (!overlay) return;
    overlay.remove();
    if (surToucheDetail) document.removeEventListener("keydown", surToucheDetail);
    surToucheDetail = null;
    minuteurDetailId = null;
    document.body.style.overflow = document.getElementById("recette-overlay") ? "hidden" : "";
  }

  function rendreDetailMinuteur() {
    const overlay = document.getElementById("minuteur-detail-overlay");
    if (!overlay || !minuteurDetailId) return;
    const t = minuteurs.find((item) => item.id === minuteurDetailId);
    if (!t) {
      fermerDetailMinuteur();
      return;
    }
    const focusAction =
      document.activeElement instanceof HTMLElement
        ? document.activeElement.getAttribute("data-detail-action")
        : null;
    const label = t.texte || t.tache || "Minuteur";
    const termine = t.statut === "termine";
    const pauseTexte = t.statut === "actif" ? "⏸ Pause" : "▶ Reprendre";
    const pauseLabel = t.statut === "actif" ? "Mettre en pause" : "Reprendre le minuteur";
    const controles = termine
      ? ""
      : `<div class="minuteur-detail-controles">
          <button type="button" class="minuteur-grand-btn" data-detail-action="moins" aria-label="Retirer du temps">−</button>
          <button type="button" class="minuteur-grand-btn minuteur-grand-pause" data-detail-action="pause" aria-label="${pauseLabel}">${pauseTexte}</button>
          <button type="button" class="minuteur-grand-btn" data-detail-action="plus" aria-label="Ajouter du temps">+</button>
        </div>`;
    const arreterSonnerie = estSonnerieActive(t)
      ? '<button type="button" class="minuteur-detail-stop" data-detail-action="arreter-sonnerie">Arrêter la sonnerie</button>'
      : "";
    overlay.innerHTML = `
      <div class="minuteur-detail-fond" data-fermer-detail="1"></div>
      <div class="minuteur-detail-panneau" role="document">
        <p class="minuteur-detail-tache">${echapperHtml(label)}</p>
        <div class="minuteur-detail-temps" id="minuteur-detail-temps">${echapperHtml(texteTempsMinuteur(t))}</div>
        ${controles}
        ${arreterSonnerie}
        <button type="button" class="minuteur-detail-fermer" data-detail-action="fermer">×&nbsp; Fermer le minuteur</button>
      </div>`;
    if (focusAction) {
      const cible = overlay.querySelector(`[data-detail-action="${focusAction}"]`);
      if (cible) cible.focus();
    }
  }

  function ouvrirDetailMinuteur(id) {
    if (!minuteurs.some((item) => item.id === id)) return;
    if (document.getElementById("minuteur-detail-overlay")) fermerDetailMinuteur();
    const overlay = document.createElement("div");
    overlay.id = "minuteur-detail-overlay";
    overlay.className = "minuteur-detail-overlay";
    overlay.setAttribute("role", "dialog");
    overlay.setAttribute("aria-modal", "true");
    overlay.setAttribute("aria-label", "Minuteur");
    document.body.append(overlay);
    minuteurDetailId = id;
    document.body.style.overflow = "hidden";
    surToucheDetail = (evenement) => {
      if (evenement.key === "Escape") fermerDetailMinuteur();
    };
    document.addEventListener("keydown", surToucheDetail);
    overlay.addEventListener("click", (evenement) => {
      const cible = evenement.target instanceof Element ? evenement.target : null;
      if (!cible) return;
      if (cible.closest("[data-fermer-detail]")) {
        fermerDetailMinuteur();
        return;
      }
      const bouton = cible.closest("[data-detail-action]");
      if (!bouton || !minuteurDetailId) return;
      const action = bouton.getAttribute("data-detail-action");
      if (action === "fermer") {
        fermerMinuteur(minuteurDetailId);
        return;
      }
      if (action === "arreter-sonnerie") {
        arreterSonnerieMinuteurs();
        return;
      }
      if (action === "pause") {
        basculerPauseMinuteur(minuteurDetailId);
        return;
      }
      if (action === "moins" || action === "plus") {
        const t = minuteurs.find((item) => item.id === minuteurDetailId);
        if (!t) return;
        ajusterMinuteur(minuteurDetailId, action === "plus" ? pasMinuteur(t) : -pasMinuteur(t));
        rendreDetailMinuteur();
      }
    });
    rendreDetailMinuteur();
    overlay.querySelector("[data-detail-action='pause']")?.focus();
  }

  function majBoutonsInlineMinuteurs() {
    document.querySelectorAll(".minuteur-inline").forEach((bouton) => {
      const existe = minuteurs.some((t) => t.id === bouton.dataset.minuteurId);
      bouton.disabled = existe;
      bouton.classList.toggle("actif", existe);
    });
  }

  function masquerToastModeCuisine() {
    if (minuteurToastModeTimer) {
      clearTimeout(minuteurToastModeTimer);
      minuteurToastModeTimer = null;
    }
    if (minuteurToastMode) {
      minuteurToastMode.remove();
      minuteurToastMode = null;
    }
  }

  function afficherToastModeCuisine() {
    masquerToastModeCuisine();
    const toast = document.createElement("div");
    toast.id = "toast-mode-cuisine";
    toast.className = "toast-mode-cuisine";
    toast.setAttribute("role", "status");
    toast.setAttribute("aria-live", "polite");
    toast.innerHTML = `
      <span class="toast-mode-icone" aria-hidden="true">${SVG_MODE_CUISINE}</span>
      <span>Mode cuisine activé : l’écran ne se verrouille pas.</span>`;
    toast.addEventListener("click", masquerToastModeCuisine);
    document.body.append(toast);
    minuteurToastMode = toast;
    minuteurToastModeTimer = setTimeout(() => {
      if (minuteurToastMode === toast) masquerToastModeCuisine();
    }, 3000);
  }

  function htmlBoutonModeCuisine() {
    const actif = modeCuisineGlobal;
    const libelle = actif
      ? "Quitter le mode cuisine"
      : "Activer le mode cuisine — garder l’écran allumé";
    return `<button type="button" class="minuteur-action minuteur-mode-cuisine${actif ? " actif" : ""}" id="minuteur-mode-cuisine" aria-pressed="${actif ? "true" : "false"}" aria-label="${libelle}" title="${libelle}">${SVG_MODE_CUISINE}</button>`;
  }

  async function basculerModeCuisineGlobal() {
    if (modeCuisineGlobal) {
      modeCuisineGlobal = false;
      await relacherVeille("cuisine-globale");
      masquerToastModeCuisine();
    } else {
      modeCuisineGlobal = true;
      const ok = await demanderVeille("cuisine-globale");
      if (!ok) {
        modeCuisineGlobal = false;
        await relacherVeille("cuisine-globale");
      } else {
        afficherToastModeCuisine();
      }
    }
    rendreBanniereMinuteurs();
  }

  function rendreBanniereMinuteurs({ reinitialiserScroll = false } = {}) {
    const conteneur = document.getElementById("minuteurs-flottants");
    if (!conteneur) return;
    const ancienneListe = document.getElementById("minuteurs-liste");
    const scroll = ancienneListe ? ancienneListe.scrollLeft : 0;
    conteneur.hidden = false;
    document.body.classList.add("minuteurs-visibles");
    document.body.classList.toggle("minuteurs-barre-visible", minuteurs.length > 0);
    const boutonRetour = fermerRecetteActive
      ? `<button type="button" class="minuteur-action minuteur-retour" id="minuteur-retour" aria-label="Retour au menu" title="Retour au menu">‹</button>`
      : "";
    if (!minuteurs.length) {
      conteneur.classList.add("vide");
      conteneur.innerHTML = `<div class="minuteurs-flottants-groupe">
        ${boutonRetour}
        <button type="button" class="minuteur-action minuteur-action-timer" id="minuteur-flottant" aria-label="Ajouter un minuteur" title="Ajouter un minuteur">${SVG_MINUTEUR}</button>
        ${htmlBoutonModeCuisine()}
      </div>`;
      majBoutonsInlineMinuteurs();
      return;
    }
    conteneur.classList.remove("vide");
    conteneur.innerHTML = `
      <div class="minuteurs-dock">
        <div class="minuteurs-dock-haut">
          ${boutonRetour}
          ${htmlBoutonModeCuisine()}
        </div>
        <div class="minuteur-barre">
          <button type="button" class="minuteur-action minuteur-action-plus" id="minuteur-ajouter" aria-label="Ajouter un minuteur personnalisé" title="Ajouter un minuteur personnalisé">+</button>
          <div class="minuteurs-liste" id="minuteurs-liste">${minuteurs.map(htmlCarteMinuteur).join("")}</div>
        </div>
      </div>`;
    const liste = document.getElementById("minuteurs-liste");
    if (liste) liste.scrollLeft = reinitialiserScroll ? 0 : scroll;
    majBoutonsInlineMinuteurs();
  }

  function elementTempsMinuteur(id) {
    const cartes = Array.from(document.querySelectorAll(".minuteur-carte"));
    const carte = cartes.find((element) => element.dataset.id === id);
    return carte ? carte.querySelector(".minuteur-temps") : null;
  }

  function majIntervalleMinuteurs() {
    const actif = minuteurs.some((t) => t.statut === "actif");
    if (actif && !intervalMinuteurs) {
      intervalMinuteurs = setInterval(rafraichirMinuteurs, 250);
    } else if (!actif && intervalMinuteurs) {
      clearInterval(intervalMinuteurs);
      intervalMinuteurs = null;
    }
  }

  function majVeilleMinuteurs() {
    if (minuteurs.some((t) => t.statut === "actif")) demanderVeille("minuteurs");
    else relacherVeille("minuteurs");
  }

  function rafraichirMinuteurs() {
    const maintenant = Date.now();
    let termine = false;
    for (const t of minuteurs) {
      if (t.statut === "actif" && t.deadline && maintenant >= t.deadline) {
        t.statut = "termine";
        t.restant = 0;
        t.deadline = null;
        t.alarmeJusquA = maintenant + MINUTEUR_ALARME_DUREE_MS;
        t.sonnerieArretee = false;
        if (!t.alerteJouee) {
          t.alerteJouee = true;
          termine = true;
        }
      }
    }
    if (termine) {
      trierMinuteurs();
      sauvegarderMinuteurs();
      rendreBanniereMinuteurs();
      if (minuteurDetailId) rendreDetailMinuteur();
      majIntervalleMinuteurs();
      majVeilleMinuteurs();
      majSonnerieMinuteurs();
      return;
    }
    for (const t of minuteurs) {
      if (t.statut === "termine") continue;
      majCarteMinuteur(t);
      if (minuteurDetailId === t.id) {
        const detailTemps = document.getElementById("minuteur-detail-temps");
        if (detailTemps) detailTemps.textContent = texteTempsMinuteur(t);
      }
    }
  }

  function demarrerMinuteurEtape(bouton, recette) {
    const id = bouton.dataset.minuteurId;
    if (!id || minuteurs.some((t) => t.id === id)) return;
    const secondes = Number(bouton.dataset.secondes);
    if (!Number.isFinite(secondes) || secondes <= 0) return;
    preparerAudio();
    const recetteTitre = recette.title || bouton.dataset.recetteId || "Recette";
    const tache = bouton.dataset.tache || "Étape";
    minuteurs.push({
      id,
      kind: "etape",
      texte: `${recetteTitre} · ${tache}`,
      recette: recetteTitre,
      tache,
      duree: secondes,
      restant: secondes,
      statut: "actif",
      deadline: Date.now() + secondes * 1000,
      cree_le: Date.now(),
      alerteJouee: false,
      alarmeJusquA: null,
      sonnerieArretee: false,
    });
    trierMinuteurs();
    sauvegarderMinuteurs();
    rendreBanniereMinuteurs({ reinitialiserScroll: true });
    majIntervalleMinuteurs();
    majVeilleMinuteurs();
  }

  function fermerMinuteur(id) {
    minuteurs = minuteurs.filter((t) => t.id !== id);
    if (minuteurDetailId === id) fermerDetailMinuteur();
    sauvegarderMinuteurs();
    rendreBanniereMinuteurs();
    majIntervalleMinuteurs();
    majVeilleMinuteurs();
    majSonnerieMinuteurs();
  }

  function basculerPauseMinuteur(id) {
    const t = minuteurs.find((item) => item.id === id);
    if (!t || t.statut === "termine") return;
    if (t.statut === "actif") {
      t.restant = Math.max(0, Math.ceil((t.deadline - Date.now()) / 1000));
      t.deadline = null;
      t.statut = "pause";
    } else {
      preparerAudio();
      t.deadline = Date.now() + Math.max(0, t.restant) * 1000;
      t.statut = "actif";
    }
    trierMinuteurs();
    sauvegarderMinuteurs();
    rendreBanniereMinuteurs();
    if (minuteurDetailId === id) rendreDetailMinuteur();
    majIntervalleMinuteurs();
    majVeilleMinuteurs();
  }

  function ajusterMinuteur(id, delta) {
    const t = minuteurs.find((item) => item.id === id);
    if (!t || t.statut === "termine") return;
    if (t.statut === "actif") {
      const restant = Math.max(0, (t.deadline - Date.now()) / 1000);
      const nouveau = Math.max(30, restant + delta);
      t.deadline = Date.now() + nouveau * 1000;
      t.restant = Math.ceil(nouveau);
    } else {
      t.restant = Math.max(30, (t.restant || 0) + delta);
    }
    trierMinuteurs();
    sauvegarderMinuteurs();
    rendreBanniereMinuteurs();
    if (minuteurDetailId === id) {
      const detailTemps = document.getElementById("minuteur-detail-temps");
      if (detailTemps) detailTemps.textContent = texteTempsMinuteur(t);
    }
  }

  function fermerCreationMinuteur() {
    const overlay = document.getElementById("minuteur-creation-overlay");
    if (!overlay) return;
    overlay.remove();
    if (surToucheMinuteur) document.removeEventListener("keydown", surToucheMinuteur);
    surToucheMinuteur = null;
    document.body.style.overflow = document.getElementById("recette-overlay") ? "hidden" : "";
  }

  let surToucheMinuteur = null;

  function ouvrirCreationMinuteur() {
    if (document.getElementById("minuteur-creation-overlay")) return;
    const overlay = document.createElement("div");
    overlay.id = "minuteur-creation-overlay";
    overlay.className = "minuteur-creation-overlay";
    overlay.setAttribute("role", "dialog");
    overlay.setAttribute("aria-modal", "true");
    overlay.setAttribute("aria-labelledby", "minuteur-creation-titre");
    overlay.innerHTML = `
      <div class="minuteur-creation-fond" data-fermer="minuteur-creation"></div>
      <form class="minuteur-creation-panneau" id="minuteur-creation-form">
        <header class="minuteur-creation-entete">
          <h2 id="minuteur-creation-titre">Nouveau minuteur</h2>
          <button type="button" class="minuteur-creation-fermer" data-fermer="minuteur-creation" aria-label="Fermer">×</button>
        </header>
        <label class="minuteur-creation-champ">
          <span>Pour quoi ?</span>
          <input type="text" id="minuteur-libelle" maxlength="80" autocomplete="off" placeholder="Ex. Cuire les pâtes">
        </label>
        <fieldset class="minuteur-creation-duree">
          <legend>Durée</legend>
          <label><span>Heures</span><input type="number" id="minuteur-heures" min="0" max="23" step="1" inputmode="numeric" value="0"></label>
          <label><span>Minutes</span><input type="number" id="minuteur-minutes" min="0" max="59" step="1" inputmode="numeric" value="10"></label>
          <label><span>Secondes</span><input type="number" id="minuteur-secondes" min="0" max="59" step="1" inputmode="numeric" value="0"></label>
        </fieldset>
        <p class="minuteur-creation-erreur" id="minuteur-creation-erreur" hidden></p>
        <div class="minuteur-creation-actions">
          <button type="button" class="lien-discret" data-fermer="minuteur-creation">Annuler</button>
          <button type="submit" class="minuteur-creation-valider">Démarrer</button>
        </div>
      </form>`;
    document.body.append(overlay);
    document.body.style.overflow = "hidden";

    const fermer = () => fermerCreationMinuteur();
    surToucheMinuteur = (evenement) => {
      if (evenement.key === "Escape") fermer();
    };
    document.addEventListener("keydown", surToucheMinuteur);
    overlay.addEventListener("click", (evenement) => {
      const cible = evenement.target instanceof Element ? evenement.target : null;
      if (cible && cible.closest('[data-fermer="minuteur-creation"]')) fermer();
    });
    const formulaire = overlay.querySelector("#minuteur-creation-form");
    const erreur = overlay.querySelector("#minuteur-creation-erreur");
    formulaire?.addEventListener("submit", (evenement) => {
      evenement.preventDefault();
      const heures = Math.max(0, Number.parseInt(overlay.querySelector("#minuteur-heures")?.value || "0", 10) || 0);
      const minutes = Math.max(0, Number.parseInt(overlay.querySelector("#minuteur-minutes")?.value || "0", 10) || 0);
      const secondes = Math.max(0, Number.parseInt(overlay.querySelector("#minuteur-secondes")?.value || "0", 10) || 0);
      const total = heures * 3600 + minutes * 60 + secondes;
      if (total <= 0) {
        if (erreur) {
          erreur.textContent = "Indique une durée supérieure à zéro.";
          erreur.hidden = false;
        }
        return;
      }
      const libelle = String(overlay.querySelector("#minuteur-libelle")?.value || "").trim() || "Minuteur personnalisé";
      preparerAudio();
      const id = `perso:${Date.now()}:${Math.random().toString(36).slice(2, 8)}`;
      minuteurs.push({
        id,
        kind: "personnalise",
        texte: libelle,
        recette: "",
        tache: libelle,
        duree: total,
        restant: total,
        statut: "actif",
        deadline: Date.now() + total * 1000,
        cree_le: Date.now(),
        alerteJouee: false,
        alarmeJusquA: null,
        sonnerieArretee: false,
      });
      trierMinuteurs();
      sauvegarderMinuteurs();
      fermer();
      rendreBanniereMinuteurs({ reinitialiserScroll: true });
      majIntervalleMinuteurs();
      majVeilleMinuteurs();
    });
    overlay.querySelector("#minuteur-libelle")?.focus();
  }

  function decorerMinuteurs(zone, recette, recetteId) {
    if (!zone) return;
    const titres = Array.from(zone.querySelectorAll("h1,h2,h3,h4,h5,h6"));
    const titrePreparation = titres.find((titre) => {
      const texte = normaliserComparaison(titre.textContent)
        .replace(/[^a-z0-9]+/g, " ")
        .trim();
      return texte.startsWith("preparation");
    });
    if (!titrePreparation) return;
    let element = titrePreparation.nextElementSibling;
    let numero = 0;
    while (element && !/^H[1-6]$/.test(element.tagName)) {
      if (element.tagName === "OL" || element.tagName === "UL") {
        const items = Array.from(element.children).filter((enfant) => enfant.tagName === "LI");
        for (const li of items) {
          numero += 1;
          li.querySelectorAll(".minuteurs-etape").forEach((n) => n.remove());
          const texte = li.textContent || "";
          const durees = analyserDureesTexte(texte);
          if (!durees.length) continue;
          const conteneur = document.createElement("span");
          conteneur.className = "minuteurs-etape";
          durees.forEach((duree, index) => {
            const id = `etape:${recetteId}:${numero}:${index}`;
            const tache = extraireTacheEtape(texte, duree.index, numero);
            const bouton = document.createElement("button");
            bouton.type = "button";
            bouton.className = "minuteur-inline";
            bouton.dataset.minuteurId = id;
            bouton.dataset.recetteId = recetteId;
            bouton.dataset.tache = tache;
            bouton.dataset.secondes = String(duree.secondes);
            const dureeTexte = formaterDureeMinuteur(duree.secondes);
            bouton.innerHTML = `${SVG_MINUTEUR}<span>${echapperHtml(dureeTexte)}</span>`;
            bouton.setAttribute("aria-label", `Démarrer un minuteur de ${dureeTexte} : ${tache}`);
            bouton.title = `Minuteur ${dureeTexte} — ${tache}`;
            conteneur.append(bouton);
          });
          li.append(conteneur);
        }
      }
      element = element.nextElementSibling;
    }
    majBoutonsInlineMinuteurs();
  }

  function initialiserMinuteurs() {
    if (minuteursInitialises) return;
    minuteursInitialises = true;
    let conteneur = document.getElementById("minuteurs-flottants");
    if (!conteneur) {
      conteneur = document.createElement("div");
      conteneur.id = "minuteurs-flottants";
      conteneur.className = "minuteurs-flottants";
      conteneur.setAttribute("role", "region");
      conteneur.setAttribute("aria-label", "Minuteurs");
      conteneur.hidden = true;
      document.body.append(conteneur);
    }
    conteneur.addEventListener("pointerdown", (evenement) => {
      const carte = evenement.target instanceof Element ? evenement.target.closest(".minuteur-carte") : null;
      departMinuteur = carte
        ? { x: evenement.clientX, y: evenement.clientY, id: carte.dataset.id }
        : null;
    });
    conteneur.addEventListener("click", (evenement) => {
      const cible = evenement.target instanceof Element ? evenement.target : null;
      if (!cible) return;
      if (cible.closest("#minuteur-mode-cuisine")) {
        basculerModeCuisineGlobal();
        return;
      }
      if (cible.closest("#minuteur-retour")) {
        if (fermerRecetteActive) fermerRecetteActive();
        return;
      }
      if (cible.closest("#minuteur-ajouter, #minuteur-flottant")) {
        preparerAudio();
        ouvrirCreationMinuteur();
        return;
      }
      const carte = cible.closest(".minuteur-carte");
      if (!carte) return;
      const depart = departMinuteur;
      departMinuteur = null;
      if (depart && depart.id === carte.dataset.id) {
        if (Math.abs(evenement.clientX - depart.x) > 10 || Math.abs(evenement.clientY - depart.y) > 10) {
          return;
        }
      }
      ouvrirDetailMinuteur(carte.dataset.id);
    });
    document.getElementById("alerte-minuteur-arreter")?.addEventListener("click", arreterSonnerieMinuteurs);
    chargerMinuteursStockes();
    rendreBanniereMinuteurs();
    majIntervalleMinuteurs();
    majVeilleMinuteurs();
    majSonnerieMinuteurs();
    document.addEventListener("pointerdown", preparerAudio, { passive: true });
    document.addEventListener("visibilitychange", () => {
      if (document.visibilityState === "visible") {
        rafraichirMinuteurs();
        if (modeCuisineGlobal && !sentinelleEcran) {
          demanderVeille("cuisine-globale").then((ok) => {
            if (!ok && modeCuisineGlobal) {
              modeCuisineGlobal = false;
              rendreBanniereMinuteurs();
            }
          });
        }
        majVeilleMinuteurs();
        majSonnerieMinuteurs();
      }
    });
  }

  function configurerPhotoRecette(overlay, recette, recetteId) {
    const section = overlay.querySelector("#photo-recette");
    if (!section) return () => {};

    const source = recette.source || String(recetteId).split(":")[0];
    const slug = recette.slug || String(recetteId).split(":")[1];
    const cle = clePhoto(source, slug);
    const boutonPrendre = overlay.querySelector("#photo-prendre");
    const pastille = overlay.querySelector("#photo-pastille");
    const champFichier = overlay.querySelector("#photo-fichier");
    const apercu = section.querySelector("#photo-apercu");
    const imageApercu = section.querySelector("#photo-image");
    const boutonInserer = section.querySelector("#photo-inserer");
    const statut = section.querySelector("#photo-statut");
    let photoCourante = null;
    let urlApercu = null;
    let promesseBrouillon = null;

    const majVisibiliteSection = () => {
      if (!section) return;
      const apercuVisible = Boolean(apercu && !apercu.hidden);
      const statutVisible = Boolean(statut && !statut.hidden && statut.textContent.trim());
      section.hidden = !apercuVisible && !statutVisible;
    };

    const afficherStatut = (texte, type = "info") => {
      if (!statut) return;
      statut.textContent = texte || "";
      statut.dataset.type = type;
      statut.hidden = !texte;
      majVisibiliteSection();
    };

    const majPastille = (classe) => {
      if (!pastille) return;
      pastille.hidden = !classe;
      pastille.classList.toggle("site", classe === "site");
      pastille.classList.toggle("attente", classe === "attente");
    };

    const majLibelleCamera = (texte) => {
      if (!boutonPrendre) return;
      boutonPrendre.setAttribute("aria-label", texte);
      boutonPrendre.title = texte;
    };

    const afficherEtatSansApercu = (etatPhoto) => {
      if (etatPhoto === "site") {
        majPastille("site");
        majLibelleCamera("Photo déjà sur le site — prendre une nouvelle photo");
      } else if (etatPhoto === "envoyee") {
        majPastille("attente");
        majLibelleCamera("Photo envoyée, en attente de publication — reprendre une photo");
      } else {
        majPastille(null);
        majLibelleCamera("Prendre une photo");
      }
      afficherStatut("", "info");
    };

    const oublierApercu = () => {
      if (urlApercu) URL.revokeObjectURL(urlApercu);
      urlApercu = null;
      photoCourante = null;
      if (apercu) apercu.hidden = true;
      if (boutonInserer) {
        boutonInserer.disabled = false;
        boutonInserer.textContent = "Insérer dans les recettes";
      }
      majVisibiliteSection();
    };

    const afficherApercu = (blob) => {
      if (urlApercu) URL.revokeObjectURL(urlApercu);
      urlApercu = URL.createObjectURL(blob);
      photoCourante = {
        cle,
        source,
        slug,
        titre: recette.title || slug,
        blob,
        cree_le: Date.now(),
        statut: "brouillon",
      };
      if (imageApercu) imageApercu.src = urlApercu;
      if (apercu) apercu.hidden = false;
      if (boutonInserer) {
        boutonInserer.disabled = false;
        boutonInserer.textContent = "Insérer dans les recettes";
      }
      majLibelleCamera("Reprendre la photo");
      majVisibiliteSection();
    };

    afficherEtatSansApercu(etatPhotoRecette(recette, cle));

    boutonPrendre?.addEventListener("click", () => {
      if (!champFichier) return;
      champFichier.value = "";
      champFichier.click();
    });

    champFichier?.addEventListener("change", async () => {
      const fichier = champFichier.files && champFichier.files[0];
      if (!fichier) return;
      afficherStatut("Préparation de la photo…", "info");
      try {
        const blob = await compresserPhoto(fichier);
        afficherApercu(blob);
        majPastille("attente");
        afficherStatut("", "info");
        promesseBrouillon = enregistrerPhotoAttente(photoCourante);
        promesseBrouillon.catch(() => {
          /* le brouillon reste en mémoire pour la session */
        });
      } catch (erreur) {
        oublierApercu();
        afficherEtatSansApercu(etatPhotoRecette(recette, cle));
        afficherStatut(erreur.message || "Impossible de préparer la photo.", "erreur");
      } finally {
        champFichier.value = "";
      }
    });

    boutonInserer?.addEventListener("click", async () => {
      if (!photoCourante || !boutonInserer) return;
      if (!lireTokenGithub()) {
        afficherStatut("Configure le jeton GitHub avant d'envoyer la photo.", "erreur");
        ouvrirReglages("Configure le jeton GitHub avant d'envoyer la photo.");
        return;
      }
      if (
        etatPhotoRecette(recette, cle) === "site" &&
        !window.confirm("Remplacer la photo déjà en ligne pour cette recette ?")
      ) {
        return;
      }
      boutonInserer.disabled = true;
      boutonInserer.textContent = "Envoi…";
      afficherStatut("", "info");
      try {
        await envoyerPhotoGithub(photoCourante);
        if (promesseBrouillon) await promesseBrouillon.catch(() => {});
        await supprimerPhotoAttente(cle).catch(() => {});
        ecrireMarqueurPhoto(cle, "envoyee");
        oublierApercu();
        majPastille("attente");
        majLibelleCamera("Photo envoyée, en attente de publication — reprendre une photo");
        afficherStatut("", "info");
      } catch (erreur) {
        if (!navigator.onLine || erreur instanceof TypeError) {
          try {
            if (promesseBrouillon) await promesseBrouillon.catch(() => {});
            if (photoCourante) {
              photoCourante.statut = "attente";
              await enregistrerPhotoAttente(photoCourante);
            }
            oublierApercu();
            majPastille("attente");
            majLibelleCamera("Photo en attente d'envoi — reprendre une photo");
            afficherStatut("", "info");
            return;
          } catch (stockageErreur) {
            afficherStatut(stockageErreur.message || "Stockage local indisponible.", "erreur");
          }
        } else {
          afficherStatut(erreur.message || "Envoi de la photo impossible.", "erreur");
        }
        boutonInserer.disabled = false;
        boutonInserer.textContent = "Insérer dans les recettes";
      }
    });

    const surPhotoEnvoyee = (evenement) => {
      if (evenement.detail?.cle !== cle) return;
      oublierApercu();
      majPastille("attente");
      majLibelleCamera("Photo envoyée, en attente de publication — reprendre une photo");
      afficherStatut("", "info");
    };
    document.addEventListener("menus-photo-envoyee", surPhotoEnvoyee);

    lirePhotoAttente(cle)
      .then((photo) => {
        if (!photo || !photo.blob || photoCourante) return;
        afficherApercu(photo.blob);
        majPastille("attente");
        afficherStatut("", "info");
      })
      .catch(() => {});

    return () => {
      document.removeEventListener("menus-photo-envoyee", surPhotoEnvoyee);
      if (urlApercu) URL.revokeObjectURL(urlApercu);
      urlApercu = null;
    };
  }

  function afficherChargement(texte = "Chargement des menus…") {
    app.innerHTML = `<div class="chargement"><span class="spinner" aria-hidden="true"></span><p>${echapperHtml(texte)}</p></div>`;
  }

  function afficherErreurPage(titre, texte, avecReessayer = true) {
    app.innerHTML = `
      <div class="erreur-page">
        ${htmlMarque()}
        <h2>${echapperHtml(titre)}</h2>
        <p>${echapperHtml(texte)}</p>
        ${avecReessayer ? '<button type="button" class="btn btn-primary" id="btn-reessayer">Réessayer</button>' : ""}
      </div>`;
    document.getElementById("btn-reessayer")?.addEventListener("click", demarrer);
  }

  async function chargerEnveloppe() {
    const reponse = await fetch(`data/menus.enc.json?v=${Date.now()}`, { cache: "no-store" });
    if (reponse.status === 404) {
      const erreur = new Error("Aucun menu n'a encore été publié.");
      erreur.code = 404;
      throw erreur;
    }
    if (!reponse.ok) throw new Error("Les menus n'ont pas pu être chargés.");
    return reponse.json();
  }

  function afficherVerrou(messageErreur = "") {
    app.innerHTML = `
      <div class="topbar">${htmlMarque()}</div>
      <div class="unlock">
        <div class="unlock-carte">
          <h1>Déverrouiller les menus</h1>
          <p>Saisis la phrase secrète choisie dans l'application Menus. Elle ne sera demandée qu'une fois sur cet iPhone.</p>
          <form id="formulaire-deverrouillage" novalidate>
            <label class="champ">
              <span>Phrase secrète</span>
              <input type="password" id="phrase-secrete" autocomplete="current-password" autocapitalize="off" autocorrect="off" spellcheck="false" required>
            </label>
            <label class="souvenir">
              <input type="checkbox" id="souvenir" checked>
              <span>Se souvenir de cet appareil</span>
            </label>
            <p class="erreur" id="erreur-deverrouillage" ${messageErreur ? "" : "hidden"}>${echapperHtml(messageErreur)}</p>
            <button type="submit" class="btn btn-primary" id="btn-deverrouiller">Déverrouiller</button>
          </form>
        </div>
      </div>`;

    const formulaire = document.getElementById("formulaire-deverrouillage");
    const champ = document.getElementById("phrase-secrete");
    const bouton = document.getElementById("btn-deverrouiller");
    const zoneErreur = document.getElementById("erreur-deverrouillage");
    champ.focus();

    formulaire.addEventListener("submit", async (evenement) => {
      evenement.preventDefault();
      const phrase = champ.value;
      if (!phrase) {
        zoneErreur.textContent = "Saisis la phrase secrète.";
        zoneErreur.hidden = false;
        return;
      }
      bouton.disabled = true;
      bouton.textContent = "Déverrouillage…";
      zoneErreur.hidden = true;
      try {
        const enveloppe = etat.enveloppe;
        const cleBits = await deriverCle(phrase, enveloppe.kdf.salt, enveloppe.kdf.iterations);
        const payload = await dechiffrer(enveloppe, cleBits);
        if (document.getElementById("souvenir")?.checked) {
          memoriserCle(cleBits, enveloppe.kdf.salt, enveloppe.kdf.iterations);
        }
        afficherApplication(payload);
      } catch (erreur) {
        zoneErreur.textContent = "Phrase secrète incorrecte.";
        zoneErreur.hidden = false;
        bouton.disabled = false;
        bouton.textContent = "Déverrouiller";
        champ.select();
      }
    });
  }

  function htmlPlat(plat, convives) {
    if (plat.type === "recette" && plat.recette_id && etat.payload?.recettes?.[plat.recette_id]) {
      const nombreConvives = Number.isFinite(convives) ? convives : "";
      return `
        <button type="button" class="plat" data-recette="${echapperHtml(plat.recette_id)}" data-convives="${echapperHtml(nombreConvives)}">
          <span>${echapperHtml(plat.titre)}</span>
          <span class="plat-chevron" aria-hidden="true">›</span>
        </button>`;
    }
    const texte = plat.type === "texte" ? plat.texte : plat.titre || "Recette indisponible";
    return `<div class="plat plat-texte${plat.type === "recette" ? " indisponible" : ""}"><span>${echapperHtml(texte)}</span></div>`;
  }

  function htmlCarteJour(iso) {
    const jour = etat.payload?.jours?.[iso];
    if (!jour) {
      return '<article class="jour-carte"><p class="jour-vide">Aucun menu prévu ce jour.</p></article>';
    }
    const repasHtml = ["midi", "soir"]
      .map((repas) => {
        const contenu = jour[repas] || { convives: null, plats: [] };
        const plats = Array.isArray(contenu.plats) ? contenu.plats : [];
        const liste = plats.length
          ? plats.map((plat) => htmlPlat(plat, contenu.convives)).join("")
          : '<p class="repas-vide">Rien de prévu</p>';
        const convives = Number.isFinite(contenu.convives)
          ? `<span class="repas-convives">${contenu.convives} pers.</span>`
          : "";
        return `
          <section class="repas">
            <div class="repas-entete">
              <span class="repas-nom">${repas === "midi" ? "Midi" : "Soir"}</span>
              ${convives}
            </div>
            ${liste}
          </section>`;
      })
      .join("");
    return `<article class="jour-carte">${repasHtml}</article>`;
  }

  function rendreJour(direction = null) {
    const iso = etat.jours[etat.index];
    const date = elementsDate(iso);
    const titre = document.getElementById("jour-titre");
    const zone = document.getElementById("swipe-zone");
    if (!titre || !zone) return;

    titre.innerHTML = `
      <span class="jour-semaine">${echapperHtml(date.semaine)}</span>
      <span class="jour-date">${date.jour} ${echapperHtml(date.mois)}</span>
      <span class="jour-annee">${date.annee}</span>`;

    let classe = "jour-carte";
    if (direction === "gauche") classe += " entree-gauche";
    if (direction === "droite") classe += " entree-droite";
    zone.innerHTML = htmlCarteJour(iso).replace('class="jour-carte"', `class="${classe}"`);

    const precedent = document.getElementById("jour-prec");
    const suivant = document.getElementById("jour-suiv");
    if (precedent) precedent.disabled = etat.index <= 0;
    if (suivant) suivant.disabled = etat.index >= etat.jours.length - 1;
    rendrePoints();
  }

  function rendrePoints() {
    const zone = document.getElementById("points");
    if (!zone) return;
    if (etat.jours.length <= 31) {
      zone.innerHTML = etat.jours
        .map(
          (iso, index) =>
            `<button type="button" class="point${index === etat.index ? " actif" : ""}" data-index="${index}" aria-label="Jour ${index + 1}" aria-current="${index === etat.index ? "date" : "false"}"></button>`,
        )
        .join("");
    } else {
      zone.innerHTML = `<span class="points-texte">${etat.index + 1} / ${etat.jours.length}</span>`;
    }
  }

  function changerJour(delta) {
    const nouvelIndex = etat.index + delta;
    if (nouvelIndex < 0 || nouvelIndex >= etat.jours.length) return;
    etat.index = nouvelIndex;
    rendreJour(delta > 0 ? "gauche" : "droite");
  }

  function installerSwipe() {
    const zone = document.getElementById("swipe-zone");
    if (!zone) return;
    let touche = null;

    zone.addEventListener(
      "touchstart",
      (evenement) => {
        if (evenement.touches.length !== 1) return;
        const t = evenement.touches[0];
        touche = { x: t.clientX, y: t.clientY, dx: 0, horizontal: null };
      },
      { passive: true },
    );

    zone.addEventListener(
      "touchmove",
      (evenement) => {
        if (!touche) return;
        const t = evenement.touches[0];
        const dx = t.clientX - touche.x;
        const dy = t.clientY - touche.y;
        if (touche.horizontal === null) {
          if (Math.abs(dx) > 8 || Math.abs(dy) > 8) {
            touche.horizontal = Math.abs(dx) > Math.abs(dy) * 1.2;
          }
        }
        if (!touche.horizontal) return;
        if (evenement.cancelable) evenement.preventDefault();
        touche.dx = dx;
        const carte = zone.querySelector(".jour-carte");
        if (!carte) return;
        const possible =
          (dx < 0 && etat.index < etat.jours.length - 1) ||
          (dx > 0 && etat.index > 0);
        if (!possible) return;
        const limite = Math.max(-70, Math.min(70, dx * 0.32));
        carte.style.transition = "none";
        carte.style.transform = `translateX(${limite}px)`;
      },
      { passive: false },
    );

    const terminer = (annule = false) => {
      if (!touche) return;
      const geste = touche;
      touche = null;
      const carte = zone.querySelector(".jour-carte");
      if (carte) {
        carte.style.transition = "transform 0.16s ease";
        carte.style.transform = "translateX(0)";
      }
      if (annule || !geste.horizontal) return;
      if (geste.dx < -55 && etat.index < etat.jours.length - 1) {
        changerJour(1);
      } else if (geste.dx > 55 && etat.index > 0) {
        changerJour(-1);
      }
    };

    zone.addEventListener("touchend", () => terminer(false), { passive: true });
    zone.addEventListener("touchcancel", () => terminer(true), { passive: true });
  }

  function lireOnglet() {
    return lireStockage("menusMobile.onglet") === "courses" ? "courses" : "menus";
  }

  function memoriserOnglet(onglet) {
    ecrireStockage("menusMobile.onglet", onglet);
  }

  function dateLongue(iso) {
    const d = elementsDate(iso);
    return `${d.jour} ${d.mois} ${d.annee}`;
  }

  function dateHeureLongue(iso) {
    if (!iso) return "";
    const date = new Date(iso);
    if (Number.isNaN(date.getTime())) return "";
    try {
      return new Intl.DateTimeFormat("fr-FR", {
        day: "numeric",
        month: "long",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
      })
        .format(date)
        .replace(",", " à");
    } catch (erreur) {
      return date.toLocaleString("fr-FR");
    }
  }

  function lirePrefAfficherCoches() {
    return lireStockage(PREF_AFFICHER_COCHES) === "1";
  }

  function ecrirePrefAfficherCoches(valeur) {
    ecrireStockage(PREF_AFFICHER_COCHES, valeur ? "1" : "0");
  }

  function cleEtatListe(listeId) {
    return `menusMobile.courses.${listeId}`;
  }

  function lireEtatListe(listeId) {
    try {
      const brut = lireStockage(cleEtatListe(listeId));
      const valeur = brut ? JSON.parse(brut) : {};
      return valeur && typeof valeur === "object" ? valeur : {};
    } catch (erreur) {
      return {};
    }
  }

  function ecrireEtatListe(listeId, coches) {
    ecrireStockage(cleEtatListe(listeId), JSON.stringify(coches));
  }

  function afficherApplication(payload) {
    etat.payload = payload;
    const aujourdHui = aujourdHuiIso();
    const limite = ajouterJours(aujourdHui, -JOURS_HISTORIQUE);
    const dates = Object.keys(payload.jours || {})
      .filter((iso) => /^\d{4}-\d{2}-\d{2}$/.test(iso) && iso >= limite)
      .sort();

    const debut = dates.length && dates[0] < aujourdHui ? dates[0] : aujourdHui;
    const fin = dates.length && dates[dates.length - 1] > aujourdHui ? dates[dates.length - 1] : aujourdHui;
    const jours = [];
    let courant = debut;
    let securite = 0;
    while (courant <= fin && securite < 1000) {
      jours.push(courant);
      courant = ajouterJours(courant, 1);
      securite += 1;
    }
    if (!jours.includes(aujourdHui)) jours.push(aujourdHui);
    jours.sort();
    etat.jours = jours;
    etat.index = Math.max(0, jours.indexOf(aujourdHui));
    etat.onglet = lireOnglet();

    app.innerHTML = `
      <nav class="onglets" aria-label="Navigation principale">
        <button type="button" class="onglet" data-onglet="menus">Menus</button>
        <button type="button" class="onglet" data-onglet="courses">Courses</button>
        <button type="button" class="onglet-reglages" id="bouton-reglages" aria-label="Aide et réglages" title="Aide et réglages">${SVG_REGLAGES}</button>
      </nav>
      <div id="vue" class="vue"></div>`;

    app.querySelectorAll(".onglet").forEach((bouton) => {
      bouton.addEventListener("click", () => changerOnglet(bouton.getAttribute("data-onglet")));
    });
    document.getElementById("bouton-reglages")?.addEventListener("click", () => ouvrirReglages());
    afficherOnglet();
    initialiserMinuteurs();
  }

  function changerOnglet(onglet) {
    if (onglet !== "menus" && onglet !== "courses") return;
    if (etat.onglet === onglet) return;
    etat.onglet = onglet;
    memoriserOnglet(onglet);
    afficherOnglet();
    window.scrollTo({ top: 0, behavior: "auto" });
  }

  function majOnglets() {
    app.querySelectorAll(".onglet").forEach((bouton) => {
      const actif = bouton.getAttribute("data-onglet") === etat.onglet;
      bouton.classList.toggle("actif", actif);
      if (actif) bouton.setAttribute("aria-current", "page");
      else bouton.removeAttribute("aria-current");
    });
  }

  function afficherOnglet() {
    majOnglets();
    if (etat.onglet === "courses") afficherOngletCourses();
    else afficherOngletMenus();
  }

  function afficherOngletMenus() {
    const vue = document.getElementById("vue");
    if (!vue) return;
    vue.innerHTML = `
      <div class="jour-nav">
        <button type="button" class="fleche" id="jour-prec" aria-label="Jour précédent">‹</button>
        <div class="jour-titre" id="jour-titre" aria-live="polite"></div>
        <button type="button" class="fleche" id="jour-suiv" aria-label="Jour suivant">›</button>
      </div>
      <div class="swipe-zone" id="swipe-zone"></div>
      <div class="points" id="points"></div>`;

    document.getElementById("jour-prec").addEventListener("click", () => changerJour(-1));
    document.getElementById("jour-suiv").addEventListener("click", () => changerJour(1));
    document.getElementById("points").addEventListener("click", (evenement) => {
      const cible = evenement.target instanceof Element ? evenement.target.closest(".point") : null;
      if (!cible) return;
      const index = Number.parseInt(cible.getAttribute("data-index") || "", 10);
      if (Number.isInteger(index) && index !== etat.index) {
        const direction = index > etat.index ? "gauche" : "droite";
        etat.index = index;
        rendreJour(direction);
      }
    });
    document.getElementById("swipe-zone").addEventListener("click", (evenement) => {
      const cible = evenement.target instanceof Element ? evenement.target.closest("[data-recette]") : null;
      if (!cible) return;
      const convives = Number.parseInt(cible.getAttribute("data-convives") || "", 10);
      ouvrirRecette(cible.getAttribute("data-recette"), convives);
    });

    installerSwipe();
    rendreJour();
  }

  function afficherOngletCourses() {
    const vue = document.getElementById("vue");
    if (!vue) return;
    const liste = etat.payload?.liste_courses;
    if (!liste || !Array.isArray(liste.rayons) || !liste.debut || !liste.fin) {
      vue.innerHTML = `
        <section class="courses">
          <div class="courses-vide">
            <h1>Aucune liste de courses</h1>
            <p>Génère une liste dans Menus sur le Mac, puis ferme l’application (ou utilise « Publier maintenant ») pour la retrouver ici.</p>
          </div>
        </section>`;
      return;
    }

    const listeId = String(liste.id || `courses_${liste.debut}_${liste.fin}`);
    const coches = lireEtatListe(listeId);
    let afficherCoches = lirePrefAfficherCoches();
    const rayons = (liste.rayons || []).filter(
      (rayon) => rayon && Array.isArray(rayon.articles) && rayon.articles.length,
    );
    const total = rayons.reduce((nombre, rayon) => nombre + rayon.articles.length, 0);
    const dateMaj = dateHeureLongue(liste.genere_le);

    const rayonsHtml = rayons
      .map((rayon, indexRayon) => {
        const articles = rayon.articles
          .map((article, indexArticle) => {
            const articleId = String(article.id || `${rayon.id || indexRayon}:${indexArticle}`);
            const coche = Boolean(coches[articleId]);
            const recettes = Array.isArray(article.recettes_courtes)
              ? article.recettes_courtes.join(", ")
              : "";
            const optionnel = article.optionnel
              ? ' <span class="article-optionnel">(facultatif)</span>'
              : "";
            return `
              <label class="article${coche ? " coche" : ""}">
                <input type="checkbox" data-article="${echapperHtml(articleId)}" ${coche ? "checked" : ""}>
                <span class="article-corps">
                  <span class="article-nom">${echapperHtml(article.nom)}${optionnel}</span>
                  ${recettes ? `<span class="article-recettes">(${echapperHtml(recettes)})</span>` : ""}
                </span>
                <span class="article-qte">${echapperHtml(article.texte_quantite)}</span>
              </label>`;
          })
          .join("");
        return `<section class="courses-rayon"><h2>${echapperHtml(rayon.libelle)}</h2><div class="articles">${articles}</div></section>`;
      })
      .join("");

    vue.innerHTML = `
      <section class="courses">
        <header class="courses-entete">
          <span class="courses-surtitre">Liste de courses</span>
          <h1>Du ${echapperHtml(dateLongue(liste.debut))}<br>au ${echapperHtml(dateLongue(liste.fin))}</h1>
          ${dateMaj ? `<p class="courses-maj">Mise à jour le ${echapperHtml(dateMaj)}</p>` : ""}
          <div class="courses-progression">
            <span id="courses-compteur"></span>
            <button type="button" class="lien-discret" id="courses-reinitialiser">Tout décocher</button>
          </div>
          <div class="barre-progression" aria-hidden="true"><span id="courses-barre"></span></div>
          <label class="courses-option">
            <input type="checkbox" id="courses-afficher-coches" ${afficherCoches ? "checked" : ""}>
            <span>Afficher les articles cochés</span>
          </label>
        </header>
        ${rayonsHtml || '<p class="courses-vide-texte">Cette liste ne contient aucun article.</p>'}
        <p class="courses-tout-coche" id="courses-tout-coche" hidden>Tous les articles sont cochés.</p>
      </section>`;

    const majProgression = () => {
      const cases = Array.from(vue.querySelectorAll("input[data-article]"));
      const nb = cases.filter((c) => c.checked).length;
      const compteur = document.getElementById("courses-compteur");
      const barre = document.getElementById("courses-barre");
      const boutonReset = document.getElementById("courses-reinitialiser");
      if (compteur) compteur.textContent = `${nb} / ${total} acheté${nb === 1 ? "" : "s"}`;
      if (barre) barre.style.width = `${total ? Math.round((nb / total) * 100) : 0}%`;
      if (boutonReset) boutonReset.disabled = nb === 0;
    };

    const majVisibilite = () => {
      vue.querySelectorAll("input[data-article]").forEach((input) => {
        const article = input.closest(".article");
        if (!article) return;
        article.classList.toggle("masque", input.checked && !afficherCoches);
      });
      vue.querySelectorAll(".courses-rayon").forEach((section) => {
        const visibles = Array.from(section.querySelectorAll(".article")).some(
          (article) => !article.classList.contains("masque"),
        );
        section.classList.toggle("masque", !visibles);
      });
      const cases = Array.from(vue.querySelectorAll("input[data-article]"));
      const toutCoches = total > 0 && cases.every((input) => input.checked);
      const message = document.getElementById("courses-tout-coche");
      if (message) message.hidden = !(toutCoches && !afficherCoches);
    };

    vue.addEventListener("change", (evenement) => {
      const input = evenement.target instanceof HTMLInputElement ? evenement.target : null;
      if (!input) return;
      if (input.id === "courses-afficher-coches") {
        afficherCoches = input.checked;
        ecrirePrefAfficherCoches(afficherCoches);
        majVisibilite();
        return;
      }
      if (!input.matches("input[data-article]")) return;
      const articleId = input.getAttribute("data-article");
      if (input.checked) coches[articleId] = true;
      else delete coches[articleId];
      ecrireEtatListe(listeId, coches);
      input.closest(".article")?.classList.toggle("coche", input.checked);
      majProgression();
      majVisibilite();
    });

    document.getElementById("courses-reinitialiser")?.addEventListener("click", () => {
      if (!Object.keys(coches).length) return;
      if (!window.confirm("Tout décocher la liste de courses ?")) return;
      Object.keys(coches).forEach((cle) => delete coches[cle]);
      ecrireEtatListe(listeId, coches);
      vue.querySelectorAll("input[data-article]").forEach((input) => {
        input.checked = false;
        input.closest(".article")?.classList.remove("coche");
      });
      majProgression();
      majVisibilite();
    });

    majProgression();
    majVisibilite();
  }

  function ouvrirRecette(recetteId, convivesRepas = null) {
    const recette = etat.payload?.recettes?.[recetteId];
    if (!recette) return;
    document.getElementById("recette-overlay")?.remove();

    const baseServings = Number(recette.servings);
    const portionsBase = Number.isFinite(baseServings) && baseServings >= 1 ? baseServings : null;
    const ingredients = Array.isArray(recette.ingredients) ? recette.ingredients : [];
    const peutAjuster = Boolean(portionsBase && ingredients.length);
    const convives = Number.isFinite(convivesRepas) && convivesRepas >= 1 ? Math.round(convivesRepas) : null;
    let portions = Math.min(PORTIONS_MAX, Math.max(PORTIONS_MIN, convives ?? portionsBase ?? 4));

    const overlay = document.createElement("div");
    overlay.id = "recette-overlay";
    overlay.className = "recette-overlay";
    overlay.setAttribute("role", "dialog");
    overlay.setAttribute("aria-modal", "true");
    overlay.setAttribute("aria-labelledby", "recette-titre");
    const badges = [
      `<span class="badge">${recette.source === "locale" ? "Recette locale" : "Recette du site"}</span>`,
    ];
    if (recette.a_valider) badges.push('<span class="badge accent">Brouillon IA</span>');
    const base = portionsBase
      ? `Base : ${formaterNombre(portionsBase)} personne${portionsBase > 1 ? "s" : ""}${recette.servings_approx ? " (estimée)" : ""}`
      : "Base inconnue";
    const tags = (recette.tags || []).slice(0, 5).join(" · ");

    overlay.innerHTML = `
      <div class="recette-interieur">
        <header class="recette-entete">
          <div class="recette-entete-texte">
            <div class="recette-source">${badges.join("")}</div>
            <h1 class="recette-titre" id="recette-titre" tabindex="-1">${echapperHtml(recette.title)}</h1>
            <p class="recette-meta">${echapperHtml(base)}${tags ? ` · ${echapperHtml(tags)}` : ""}</p>
          </div>
          <button type="button" class="photo-bouton photo-bouton-entete" id="photo-prendre" aria-label="Prendre une photo" title="Prendre une photo">${SVG_APPAREIL_PHOTO}<span class="photo-pastille" id="photo-pastille" hidden aria-hidden="true"></span></button>
        </header>
        <input type="file" id="photo-fichier" accept="image/*" capture="environment" hidden>
        <section class="photo-recette" id="photo-recette" aria-label="Photo de la recette" hidden>
          <div class="photo-apercu" id="photo-apercu" hidden>
            <img id="photo-image" alt="Aperçu de la photo">
            <button type="button" class="lien-discret" id="photo-inserer">Insérer dans les recettes</button>
          </div>
          <p class="photo-statut" id="photo-statut" hidden></p>
        </section>
        <section class="cuisine-controles" aria-label="Portions">
          ${
            peutAjuster
              ? `<div class="cuisine-portions">
                  <span class="cuisine-label">Portions</span>
                  <div class="cuisine-stepper">
                    <button type="button" class="cuisine-bouton" id="portions-moins" aria-label="Retirer une portion">−</button>
                    <input type="number" id="portions-valeur" min="${PORTIONS_MIN}" max="${PORTIONS_MAX}" step="1" inputmode="numeric" value="${portions}" aria-label="Nombre de portions">
                    <button type="button" class="cuisine-bouton" id="portions-plus" aria-label="Ajouter une portion">+</button>
                  </div>
                </div>`
              : '<p class="cuisine-note">Les portions ne peuvent pas être ajustées pour cette recette.</p>'
          }
        </section>
        <div class="recette-contenu" id="recette-contenu"></div>
      </div>`;

    document.body.append(overlay);
    document.body.style.overflow = "hidden";

    const zoneContenu = document.getElementById("recette-contenu");

    const rendreContenu = () => {
      if (!zoneContenu) return;
      if (peutAjuster) {
        const markdown = adapterMentionPortions(retirerSectionIngredients(recette.content), portions);
        zoneContenu.innerHTML =
          htmlIngredientsAjustes(recette, portions) +
          rendreMarkdown(markdown, { sauterTitre: true });
      } else {
        zoneContenu.innerHTML = rendreMarkdown(recette.content, { sauterTitre: true });
      }
      decorerMinuteurs(zoneContenu, recette, recetteId);
    };

    zoneContenu?.addEventListener("click", (evenement) => {
      const bouton = evenement.target instanceof Element ? evenement.target.closest(".minuteur-inline") : null;
      if (!bouton || bouton.disabled) return;
      demarrerMinuteurEtape(bouton, recette);
    });

    const appliquerPortions = (valeur) => {
      const nombre = Number.parseInt(valeur, 10);
      if (!Number.isFinite(nombre)) return;
      portions = Math.min(PORTIONS_MAX, Math.max(PORTIONS_MIN, nombre));
      const champ = document.getElementById("portions-valeur");
      if (champ) champ.value = String(portions);
      rendreContenu();
    };

    const champPortions = document.getElementById("portions-valeur");
    document.getElementById("portions-moins")?.addEventListener("click", () => {
      appliquerPortions(portions - 1);
    });
    document.getElementById("portions-plus")?.addEventListener("click", () => {
      appliquerPortions(portions + 1);
    });
    champPortions?.addEventListener("change", () => {
      const nombre = Number.parseInt(champPortions.value, 10);
      if (Number.isFinite(nombre)) appliquerPortions(nombre);
      else champPortions.value = String(portions);
    });

    let nettoyerPhoto = null;
    const fermer = () => {
      if (nettoyerPhoto) nettoyerPhoto();
      document.removeEventListener("keydown", surTouche);
      overlay.remove();
      document.body.style.overflow = "";
      if (fermerRecetteActive === fermer) {
        fermerRecetteActive = null;
        rendreBanniereMinuteurs();
      }
    };
    const surTouche = (evenement) => {
      if (evenement.key === "Escape") fermer();
    };
    let toucheBord = null;
    const surToucheBordDebut = (evenement) => {
      if (evenement.touches.length !== 1) {
        toucheBord = null;
        return;
      }
      const cible = evenement.target instanceof Element ? evenement.target : null;
      if (cible?.closest(".minuteurs-flottants, .minuteur-detail-overlay, .minuteur-creation-overlay")) {
        toucheBord = null;
        return;
      }
      const touche = evenement.touches[0];
      if (touche.clientX > 26) {
        toucheBord = null;
        return;
      }
      toucheBord = { x: touche.clientX, y: touche.clientY, dx: 0, dy: 0, horizontal: false };
    };
    const surToucheBordMouvement = (evenement) => {
      if (!toucheBord || evenement.touches.length !== 1) return;
      const touche = evenement.touches[0];
      const dx = touche.clientX - toucheBord.x;
      const dy = touche.clientY - toucheBord.y;
      toucheBord.dx = dx;
      toucheBord.dy = dy;
      if (!toucheBord.horizontal && Math.abs(dx) > 10 && Math.abs(dx) > Math.abs(dy) * 1.2) {
        toucheBord.horizontal = true;
      }
      if (Math.abs(dy) > Math.abs(dx) * 1.5 && Math.abs(dy) > 12) {
        toucheBord = null;
      }
    };
    const surToucheBordFin = () => {
      if (!toucheBord) return;
      const geste = toucheBord;
      toucheBord = null;
      if (geste.horizontal && geste.dx >= 70 && Math.abs(geste.dy) <= 60) fermer();
    };
    const surToucheBordAnnule = () => {
      toucheBord = null;
    };
    overlay.addEventListener("touchstart", surToucheBordDebut, { passive: true });
    overlay.addEventListener("touchmove", surToucheBordMouvement, { passive: true });
    overlay.addEventListener("touchend", surToucheBordFin, { passive: true });
    overlay.addEventListener("touchcancel", surToucheBordAnnule, { passive: true });
    document.addEventListener("keydown", surTouche);
    fermerRecetteActive = fermer;
    rendreBanniereMinuteurs();
    document.getElementById("recette-titre")?.focus({ preventScroll: true });
    rendreContenu();
    nettoyerPhoto = configurerPhotoRecette(overlay, recette, recetteId);
  }

  async function demarrer() {
    afficherChargement();
    if (!window.crypto?.subtle) {
      afficherErreurPage(
        "Navigateur trop ancien",
        "Ce site a besoin de Web Crypto (Safari récent) pour déverrouiller les menus.",
        false,
      );
      return;
    }
    let enveloppe;
    try {
      enveloppe = await chargerEnveloppe();
    } catch (erreur) {
      if (erreur.code === 404) {
        afficherErreurPage(
          "Aucun menu publié",
          "Publie le site mobile depuis l'application Menus sur ton Mac, puis reviens sur cette page.",
          true,
        );
      } else {
        afficherErreurPage(
          "Connexion impossible",
          "Impossible de charger les menus. Vérifie ta connexion Internet puis réessaie.",
          true,
        );
      }
      return;
    }
    etat.enveloppe = enveloppe;
    const memorisee = lireCleMemorisee();
    if (
      memorisee &&
      memorisee.sel === enveloppe.kdf?.salt &&
      memorisee.iterations === enveloppe.kdf?.iterations
    ) {
      try {
        const payload = await dechiffrer(enveloppe, base64EnOctets(memorisee.cle));
        afficherApplication(payload);
        return;
      } catch (erreur) {
        oublierCle();
      }
    }
    afficherVerrou();
  }

  if ("serviceWorker" in navigator) {
    navigator.serviceWorker.register("sw.js").catch(() => {
      /* mode hors ligne indisponible */
    });
  }

  window.addEventListener("online", () => {
    viderPhotosAttente();
  });

  demarrer().then(() => {
    setTimeout(viderPhotosAttente, 500);
  });
})();
