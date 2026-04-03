// l'adresse de l'API qu'on va appeler pour récupérer les données
const BASE_URL = "https://opendata.paris.fr/api/explore/v2.1/catalog/datasets/sanisettesparis/records";

// nombre de résultats qu'on affiche à chaque fois
const LIMIT = 20;

// offset = combien de résultats on a déjà chargés (pour le "charger plus")
let offset = 0;

// ce que l'utilisateur a tapé dans la barre de recherche
let currentSearch = "";

// nombre total de sanisettes renvoyé par l'API
let totalCount = 0;

// on récupère tous les éléments HTML dont on a besoin
const loader = document.getElementById("loader");
const errorDiv = document.getElementById("error");
const cardsContainer = document.getElementById("cards-container");
const loadMoreContainer = document.getElementById("load-more-container");
const loadMoreBtn = document.getElementById("loadMoreBtn");
const searchInput = document.getElementById("searchInput");
const searchBtn = document.getElementById("searchBtn");
const retryBtn = document.getElementById("retryBtn");
const resultsInfo = document.getElementById("results-info");

// cette fonction va chercher les données sur l'API
// "async" veut dire qu'elle est asynchrone : elle attend la réponse avant de continuer
// "reset" sert à savoir si on repart de zéro (nouvelle recherche) ou si on charge plus
async function fetchSanisettes(reset = false) {

  // on affiche le loader pendant qu'on attend les données
  showLoader(true);
  hideError();

  // si on repart de zéro : on vide les cartes et on remet l'offset à 0
  if (reset) {
    offset = 0;
    cardsContainer.innerHTML = "";
    loadMoreContainer.classList.add("hidden");
  }

  // on prépare les paramètres qu'on va mettre dans l'URL
  // limit = combien de résultats, offset = depuis quel numéro
  const params = new URLSearchParams({
    limit: LIMIT,
    offset: offset,
  });

  // si l'utilisateur a tapé quelque chose, on ajoute un filtre dans l'URL
  // "where" est un paramètre de l'API qui permet de filtrer les résultats
  if (currentSearch) {
    params.append(
      "where",
      `search(adresse, "${currentSearch}") OR search(arrondissement, "${currentSearch}")`
    );
  }

  // on construit l'URL finale avec tous les paramètres
  const url = `${BASE_URL}?${params.toString()}`;

  // try/catch : on essaie de faire le fetch, et si ça plante on affiche une erreur
  try {
    const response = await fetch(url);

    // si le serveur répond avec une erreur (ex: 404, 500) on la lance
    if (!response.ok) {
      throw new Error(`Erreur HTTP : ${response.status}`);
    }

    // on convertit la réponse en objet JavaScript
    const data = await response.json();

    // on sauvegarde le nombre total de résultats (ex: 617)
    totalCount = data.total_count || 0;

    // on affiche les cartes, le compteur, et on gère le bouton "charger plus"
    displayCards(data.results);
    updateResultsInfo();
    updateLoadMoreBtn(data.results.length);

  } catch (err) {
    // si quelque chose s'est mal passé, on affiche le message d'erreur
    console.error("Erreur lors du fetch :", err);
    showError();

  } finally {
    // dans tous les cas (succès ou erreur), on cache le loader
    showLoader(false);
  }
}

// cette fonction affiche toutes les cartes reçues
function displayCards(records) {

  // si l'API renvoie 0 résultat et qu'on est au début, on affiche un message
  if (records.length === 0 && offset === 0) {
    cardsContainer.innerHTML = `
      <p style="grid-column:1/-1; color: var(--text-muted); text-align:center; padding: 3rem 0; font-style: italic;">
        Aucun résultat trouvé pour "<strong>${currentSearch}</strong>".
      </p>`;
    return;
  }

  // pour chaque sanisette reçue, on crée une carte et on l'ajoute à la page
  records.forEach((record, i) => {
    const card = createCard(record, i);
    cardsContainer.appendChild(card);
  });
}

// cette fonction crée une carte HTML pour une sanisette
function createCard(record, index) {

  // on récupère les infos qui nous intéressent depuis l'objet renvoyé par l'API
  // si une info est absente, on met null pour le gérer proprement après
  const adresse = record.adresse || null;
  const arrondissement = record.arrondissement || null;
  const statut = record.statut || null;         // "En service" ou "Hors service"
  const horaire = record.horaire || null;        // ex: "06h00 - 22h00"
  const accesPmr = record.acces_pmr || null;     // "Oui" ou "Non"
  const relaisBebe = record.relais_bebe || null; // "Oui" ou "Non"
  const type = record.type || null;              // "Sanisette" ou "WC"
  const urlFiche = record.url_fiche_equipement || null;

  // on crée une div pour la carte et on lui ajoute la classe "card"
  const card = document.createElement("div");
  card.classList.add("card");

  // petit délai d'animation pour que les cartes apparaissent une par une
  card.style.animationDelay = `${index * 40}ms`;

  // on prépare le badge "En service" / "Hors service"
  let badgeHtml = "";
  if (statut) {
    // on vérifie si c'est "En service" (et pas "Hors service")
    const isOpen = statut.toLowerCase().includes("service") && !statut.toLowerCase().includes("hors");
    badgeHtml = `<span class="badge ${isOpen ? "open" : "closed"}">${statut}</span>`;
  }

  // on prépare l'adresse à afficher, avec l'arrondissement si disponible
  // si pas d'adresse du tout, on affiche un texte par défaut
  const adresseHtml = adresse
    ? `${adresse}${arrondissement ? ` <span style="color:var(--text-muted);font-weight:400">· ${arrondissement}e</span>` : ""}`
    : `<span class="no-data">Adresse non disponible</span>`;

  // on prépare les infos visibles directement sur la carte (juste le type)
  const metaItems = [];
  if (type) metaItems.push(`<span>🚻 ${type}</span>`);

  // on prépare le contenu caché derrière le bouton "Voir plus"
  const descLines = [];

  // horaires : si dispo on les affiche, sinon on dit que c'est pas renseigné
  if (horaire) descLines.push(`<p>🕐 <strong>Horaires :</strong> ${horaire}</p>`);
  else descLines.push(`<p>🕐 <strong>Horaires :</strong> <em>Non renseignés</em></p>`);

  // PMR et relais bébé : toujours affichés, avec fallback si absent
  descLines.push(`<p>♿ <strong>Accès PMR :</strong> ${accesPmr || "Non renseigné"}</p>`);
  descLines.push(`<p>🍼 <strong>Relais bébé :</strong> ${relaisBebe || "Non renseigné"}</p>`);

  // lien vers la fiche : seulement si l'URL existe dans les données
  if (urlFiche) {
    descLines.push(`<p>🔗 <a href="${urlFiche}" target="_blank" rel="noopener" style="color:var(--accent)">Voir la fiche équipement</a></p>`);
  }

  // identifiant unique pour ce bloc "voir plus" (pour ne pas mélanger les cartes)
  const descId = `desc-${offset}-${index}`;

  // on injecte tout le HTML dans la carte
  card.innerHTML = `
    <div class="card-header">
      <p class="card-address">${adresseHtml}</p>
      ${badgeHtml}
    </div>
    ${metaItems.length ? `<div class="card-meta">${metaItems.join("")}</div>` : ""}
    <div class="card-description">
      <button class="toggle-btn" data-target="${descId}">Voir plus</button>
      <div class="desc-content" id="${descId}">
        ${descLines.join("")}
      </div>
    </div>
  `;

  // on récupère le bouton et le bloc de contenu dans la carte qu'on vient de créer
  const toggleBtn = card.querySelector(".toggle-btn");
  const descContent = card.querySelector(`#${descId}`);

  // au clic sur le bouton, on affiche ou on cache le contenu
  // et on change le texte du bouton en conséquence
  toggleBtn.addEventListener("click", () => {
    const isVisible = descContent.classList.contains("visible");
    descContent.classList.toggle("visible", !isVisible);
    toggleBtn.textContent = isVisible ? "Voir plus" : "Voir moins";
  });

  return card;
}

// met à jour le petit texte qui dit combien de résultats sont affichés
function updateResultsInfo() {
  const loaded = cardsContainer.querySelectorAll(".card").length;
  resultsInfo.classList.remove("hidden");

  if (currentSearch) {
    resultsInfo.textContent = `${totalCount} résultat${totalCount > 1 ? "s" : ""} pour "${currentSearch}" — ${loaded} affiché${loaded > 1 ? "s" : ""}`;
  } else {
    resultsInfo.textContent = `${totalCount} sanisettes au total — ${loaded} affichée${loaded > 1 ? "s" : ""}`;
  }
}

// gère l'affichage du bouton "charger plus"
// si on a pas encore tout chargé, on montre le bouton, sinon on le cache
function updateLoadMoreBtn(fetchedCount) {
  const loaded = offset + fetchedCount;
  if (loaded < totalCount && fetchedCount === LIMIT) {
    loadMoreContainer.classList.remove("hidden");
    // on avance l'offset pour le prochain fetch
    offset += fetchedCount;
  } else {
    loadMoreContainer.classList.add("hidden");
  }
}

// affiche ou cache le loader
function showLoader(show) {
  loader.classList.toggle("hidden", !show);
}

// affiche le message d'erreur
function showError() {
  errorDiv.classList.remove("hidden");
}

// cache le message d'erreur
function hideError() {
  errorDiv.classList.add("hidden");
}

// quand on clique sur "Rechercher", on lance une nouvelle recherche depuis le début
searchBtn.addEventListener("click", () => {
  currentSearch = searchInput.value.toLowerCase().trim();
  fetchSanisettes(true);
});

// on peut aussi appuyer sur Entrée pour lancer la recherche
searchInput.addEventListener("keydown", (e) => {
  if (e.key === "Enter") {
    currentSearch = searchInput.value.toLowerCase().trim();
    fetchSanisettes(true);
  }
});

// quand on clique sur "Charger plus", on fetch les 20 suivants sans remettre à zéro
loadMoreBtn.addEventListener("click", () => {
  fetchSanisettes(false);
});

// bouton "Réessayer" dans le message d'erreur
retryBtn.addEventListener("click", () => {
  fetchSanisettes(true);
});

// on lance le fetch au chargement de la page
fetchSanisettes(true);