(() => {
  "use strict";

  const app = document.getElementById("app");
  const CLE_STOCKAGE = "menusMobile.cle";
  const SEL_STOCKAGE = "menusMobile.sel";
  const ITER_STOCKAGE = "menusMobile.iterations";
  const JOURS_HISTORIQUE = 10;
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

  function htmlMarque() {
    return `<div class="brand"><span class="brand-mark">${SVG_MARQUE}</span><span>Menus</span></div>`;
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

  function htmlPlat(plat) {
    if (plat.type === "recette" && plat.recette_id && etat.payload?.recettes?.[plat.recette_id]) {
      return `
        <button type="button" class="plat" data-recette="${echapperHtml(plat.recette_id)}">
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
          ? plats.map(htmlPlat).join("")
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
      <div class="topbar">
        ${htmlMarque()}
        <button type="button" class="lien-discret" id="btn-verrouiller">Oublier cet appareil</button>
      </div>
      <div id="vue" class="vue"></div>
      <nav class="onglets" aria-label="Navigation principale">
        <button type="button" class="onglet" data-onglet="menus">Menus</button>
        <button type="button" class="onglet" data-onglet="courses">Courses</button>
      </nav>`;

    document.getElementById("btn-verrouiller").addEventListener("click", () => {
      oublierCle();
      afficherVerrou();
    });
    app.querySelectorAll(".onglet").forEach((bouton) => {
      bouton.addEventListener("click", () => changerOnglet(bouton.getAttribute("data-onglet")));
    });
    afficherOnglet();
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
      <div class="points" id="points"></div>
      <p class="swipe-aide">Glisse horizontalement pour changer de jour</p>`;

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
      ouvrirRecette(cible.getAttribute("data-recette"));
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
    const rayons = (liste.rayons || []).filter(
      (rayon) => rayon && Array.isArray(rayon.articles) && rayon.articles.length,
    );
    const total = rayons.reduce((nombre, rayon) => nombre + rayon.articles.length, 0);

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
          <div class="courses-progression">
            <span id="courses-compteur"></span>
            <button type="button" class="lien-discret" id="courses-reinitialiser">Tout décocher</button>
          </div>
          <div class="barre-progression" aria-hidden="true"><span id="courses-barre"></span></div>
        </header>
        ${rayonsHtml || '<p class="courses-vide-texte">Cette liste ne contient aucun article.</p>'}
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

    vue.addEventListener("change", (evenement) => {
      const input = evenement.target instanceof HTMLInputElement ? evenement.target : null;
      if (!input || !input.matches("input[data-article]")) return;
      const articleId = input.getAttribute("data-article");
      if (input.checked) coches[articleId] = true;
      else delete coches[articleId];
      ecrireEtatListe(listeId, coches);
      input.closest(".article")?.classList.toggle("coche", input.checked);
      majProgression();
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
    });

    majProgression();
  }

  function ouvrirRecette(recetteId) {
    const recette = etat.payload?.recettes?.[recetteId];
    if (!recette) return;
    document.getElementById("recette-overlay")?.remove();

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
    const base = recette.servings ? `Base : ${recette.servings} personnes` : "Base inconnue";
    const tags = (recette.tags || []).slice(0, 5).join(" · ");

    overlay.innerHTML = `
      <div class="recette-interieur">
        <button type="button" class="recette-retour" id="recette-retour">‹ Retour au menu</button>
        <header class="recette-entete">
          <div class="recette-source">${badges.join("")}</div>
          <h1 class="recette-titre" id="recette-titre">${echapperHtml(recette.title)}</h1>
          <p class="recette-meta">${echapperHtml(base)}${tags ? ` · ${echapperHtml(tags)}` : ""}</p>
        </header>
        <div class="recette-contenu">${rendreMarkdown(recette.content, { sauterTitre: true })}</div>
      </div>`;

    document.body.append(overlay);
    document.body.style.overflow = "hidden";
    const fermer = () => {
      overlay.remove();
      document.body.style.overflow = "";
      document.removeEventListener("keydown", surTouche);
    };
    const surTouche = (evenement) => {
      if (evenement.key === "Escape") fermer();
    };
    document.addEventListener("keydown", surTouche);
    document.getElementById("recette-retour").addEventListener("click", fermer);
    overlay.querySelector("#recette-retour")?.focus();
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

  demarrer();
})();
