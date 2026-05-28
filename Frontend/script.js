const apiKey = "7eda058925c53041e11cdb5abaeec91c";

const moviesContainer = document.getElementById("moviesContainer");
const searchInput = document.getElementById("searchInput");

// MODAL

const movieModal = document.getElementById("movieModal");
const closeModal = document.getElementById("closeModal");
const modalImage = document.getElementById("modalImage");
const modalTitle = document.getElementById("modalTitle");
const modalDescription = document.getElementById("modalDescription");
const modalRating = document.getElementById("modalRating");
const modalDate = document.getElementById("modalDate");

// ÁREAS EXTRAS DO MODAL

const modalInfo = document.querySelector(".modal-info");

const modalTrailer = document.createElement("div");
modalTrailer.classList.add("modal-trailer");

const modalProviders = document.createElement("div");
modalProviders.classList.add("modal-providers");

modalInfo.appendChild(modalTrailer);
modalInfo.appendChild(modalProviders);

// FALLBACK IMAGE

function getFallbackImage(title) {
  return `https://placehold.co/500x750/111111/FFFFFF?text=${encodeURIComponent(title)}`;
}

// TRADUÇÃO PT-BR COM LOCALSTORAGE

async function translateText(text) {
  if (!text) {
    return "Sem descrição.";
  }

  const limitedText = text.slice(0, 500);
  const cacheKey = `cineverse_translation_${limitedText}`;
  const cachedTranslation = localStorage.getItem(cacheKey);

  if (cachedTranslation) {
    return cachedTranslation;
  }

  try {
    const response = await fetch(
      `https://api.mymemory.translated.net/get?q=${encodeURIComponent(limitedText)}&langpair=en|pt-BR`
    );

    const data = await response.json();

    const translated =
      data.responseData?.translatedText || "";

    const hasLimitWarning =
      translated.toLowerCase().includes("mymemory warning") ||
      translated.toLowerCase().includes("all available free translations");

    if (translated && !hasLimitWarning && translated !== limitedText) {
      localStorage.setItem(cacheKey, translated);
      return translated;
    }
  } catch (error) {
    console.error("Erro MyMemory:", error);
  }

  try {
    const response = await fetch(
      "https://translate.googleapis.com/translate_a/single?client=gtx&sl=en&tl=pt-BR&dt=t&q=" +
      encodeURIComponent(limitedText)
    );

    const data = await response.json();

    const translated = data[0]
      .map((item) => item[0])
      .join("");

    if (translated) {
      localStorage.setItem(cacheKey, translated);
      return translated;
    }
  } catch (error) {
    console.error("Erro Google Translate:", error);
  }

  return limitedText;
}

// FILTRO ADULTO

function isAdultAnime(anime) {
  const bannedGenres = [
    "Hentai",
    "Erotica"
  ];

  return anime.genres?.some((genre) =>
    bannedGenres.includes(genre.name)
  );
}

// STREAMINGS DE ANIME

function getAnimeStreamingLinks(anime) {
  const officialLinks = [];

  const allowedPlatforms = [
    "Crunchyroll",
    "Netflix",
    "Prime Video",
    "Amazon Prime Video",
    "Disney+",
    "Hulu",
    "HIDIVE",
    "Bilibili",
    "YouTube",
    "Muse Asia",
    "Ani-One Asia"
  ];

  const allLinks = [
    ...(anime.streaming || []),
    ...(anime.external || [])
  ];

  allLinks.forEach((link) => {
    const name = link.name || "";
    const url = link.url || "";

    const isAllowed = allowedPlatforms.some((platform) =>
      name.toLowerCase().includes(platform.toLowerCase())
    );

    const alreadyExists = officialLinks.some(
      (item) => item.url === url
    );

    if (isAllowed && url && !alreadyExists) {
      officialLinks.push({
        name,
        url,
        type: "official"
      });
    }
  });

  if (officialLinks.length === 0) {
    officialLinks.push(
      {
        name: "Pesquisar na Crunchyroll",
        url: `https://www.crunchyroll.com/search?q=${encodeURIComponent(anime.title)}`,
        type: "search"
      },
      {
        name: "Pesquisar na Netflix",
        url: `https://www.netflix.com/search?q=${encodeURIComponent(anime.title)}`,
        type: "search"
      },
      {
        name: "Pesquisar no Prime Video",
        url: `https://www.primevideo.com/search/ref=atv_nb_sr?phrase=${encodeURIComponent(anime.title)}`,
        type: "search"
      }
    );
  }

  return officialLinks;
}

// TRAILER TMDB

async function getTmdbTrailer(mediaType, id) {
  try {
    const response = await fetch(
      `https://api.themoviedb.org/3/${mediaType}/${id}/videos?api_key=${apiKey}&language=pt-BR`
    );

    const data = await response.json();

    let trailer = data.results?.find((video) =>
      video.site === "YouTube" &&
      video.type === "Trailer"
    );

    if (!trailer) {
      const fallbackResponse = await fetch(
        `https://api.themoviedb.org/3/${mediaType}/${id}/videos?api_key=${apiKey}&language=en-US`
      );

      const fallbackData = await fallbackResponse.json();

      trailer = fallbackData.results?.find((video) =>
        video.site === "YouTube" &&
        video.type === "Trailer"
      );
    }

    return trailer?.key || null;
  } catch (error) {
    console.error("Erro ao buscar trailer:", error);

    return null;
  }
}

// STREAMINGS TMDB

async function getTmdbProviders(mediaType, id) {
  try {
    const response = await fetch(
      `https://api.themoviedb.org/3/${mediaType}/${id}/watch/providers?api_key=${apiKey}`
    );

    const data = await response.json();

    const brProviders = data.results?.BR;

    if (!brProviders) {
      return [];
    }

    const providers = [
      ...(brProviders.flatrate || []),
      ...(brProviders.rent || []),
      ...(brProviders.buy || [])
    ];

    const uniqueProviders = providers.filter(
      (provider, index, self) =>
        index === self.findIndex((p) => p.provider_id === provider.provider_id)
    );

    return uniqueProviders;
  } catch (error) {
    console.error("Erro ao buscar streamings:", error);

    return [];
  }
}

// ABRIR MODAL

async function openModal({
  image,
  title,
  description,
  rating,
  date,
  mediaType,
  tmdbId,
  animeTrailer,
  animeStreams
}) {
  movieModal.style.display = "flex";

  modalImage.src = image;
  modalTitle.textContent = title;
  modalDescription.textContent = description || "Sem descrição.";
  modalRating.textContent = `⭐ ${rating || "N/A"}`;
  modalDate.textContent = `📅 ${date || "Desconhecida"}`;

  modalTrailer.innerHTML = `
    <p class="loading-text">Carregando trailer...</p>
  `;

  modalProviders.innerHTML = `
    <p class="loading-text">Buscando onde assistir...</p>
  `;

  // FILMES E SÉRIES

  if (mediaType && tmdbId) {
    const trailerKey = await getTmdbTrailer(mediaType, tmdbId);

    if (trailerKey) {
      modalTrailer.innerHTML = `
        <h3>Trailer</h3>

        <iframe
          src="https://www.youtube.com/embed/${trailerKey}"
          title="Trailer de ${title}"
          frameborder="0"
          allowfullscreen
        ></iframe>
      `;
    } else {
      modalTrailer.innerHTML = `
        <p class="empty-info">Trailer não encontrado.</p>
      `;
    }

    const providers = await getTmdbProviders(mediaType, tmdbId);

    if (providers.length > 0) {
      modalProviders.innerHTML = `
        <h3>Onde assistir</h3>

        <div class="providers-list">
          ${providers
            .map(
              (provider) => `
                <div class="provider-card">
                  <img
                    src="https://image.tmdb.org/t/p/w92${provider.logo_path}"
                    alt="${provider.provider_name}"
                  >

                  <span>${provider.provider_name}</span>
                </div>
              `
            )
            .join("")}
        </div>
      `;
    } else {
      modalProviders.innerHTML = `
        <p class="empty-info">Nenhum streaming oficial encontrado no Brasil.</p>
      `;
    }

    return;
  }

  // ANIMES

  if (animeTrailer) {
    modalTrailer.innerHTML = `
      <h3>Trailer</h3>

      <iframe
        src="${animeTrailer}"
        title="Trailer de ${title}"
        frameborder="0"
        allowfullscreen
      ></iframe>
    `;
  } else {
    modalTrailer.innerHTML = `
      <p class="empty-info">Trailer não encontrado.</p>
    `;
  }

  if (animeStreams && animeStreams.length > 0) {
    modalProviders.innerHTML = `
      <h3>Onde assistir</h3>

      <div class="anime-streams-list">
        ${animeStreams
          .map(
            (stream) => `
              <a
                href="${stream.url}"
                target="_blank"
                rel="noopener noreferrer"
                class="anime-stream-link ${stream.type === "search" ? "search-link" : ""}"
              >
                ${stream.name}
              </a>
            `
          )
          .join("")}
      </div>
    `;
  } else {
    modalProviders.innerHTML = `
      <p class="empty-info">Nenhum streaming oficial encontrado.</p>
    `;
  }
}

// FECHAR MODAL

function closeMovieModal() {
  movieModal.style.display = "none";

  modalTrailer.innerHTML = "";
  modalProviders.innerHTML = "";
}

closeModal.addEventListener("click", closeMovieModal);

window.addEventListener("click", (e) => {
  if (e.target === movieModal) {
    closeMovieModal();
  }
});

// CARD

function createCard({
  image,
  title,
  description,
  rating,
  date = "Desconhecida",
  mediaType = null,
  tmdbId = null,
  animeTrailer = null,
  animeStreams = []
}) {
  const card = document.createElement("div");

  card.classList.add("movie-card");

  card.innerHTML = `
    <img src="${image}" alt="${title}">

    <div class="movie-info">

      <h4>${title}</h4>

      <p>
        ${description || "Sem descrição disponível."}
      </p>

      <div class="movie-rating">
        ⭐ ${rating || "N/A"}
      </div>

    </div>
  `;

  const imageElement = card.querySelector("img");

  imageElement.onerror = () => {
    imageElement.src = getFallbackImage(title);
  };

  card.addEventListener("click", () => {
    openModal({
      image,
      title,
      description,
      rating,
      date,
      mediaType,
      tmdbId,
      animeTrailer,
      animeStreams
    });
  });

  moviesContainer.appendChild(card);
}

// FILMES

async function fetchMovies() {
  const response = await fetch(
    `https://api.themoviedb.org/3/movie/popular?api_key=${apiKey}&language=pt-BR`
  );

  const data = await response.json();

  return data.results.slice(0, 6);
}

// SÉRIES

async function fetchSeries() {
  const response = await fetch(
    `https://api.themoviedb.org/3/tv/popular?api_key=${apiKey}&language=pt-BR`
  );

  const data = await response.json();

  return data.results.slice(0, 6);
}

// ANIMES

async function fetchAnimes() {
  const response = await fetch(
    "https://api.jikan.moe/v4/top/anime"
  );

  const data = await response.json();

  return data.data.slice(0, 10);
}

// RENDER

async function renderContent(movies, series, animes) {
  moviesContainer.innerHTML = "";

  movies.forEach((movie) => {
    createCard({
      image: movie.poster_path
        ? `https://image.tmdb.org/t/p/w500${movie.poster_path}`
        : getFallbackImage(movie.title),

      title: movie.title,
      description: movie.overview,
      rating: movie.vote_average?.toFixed(1),
      date: movie.release_date,
      mediaType: "movie",
      tmdbId: movie.id
    });
  });

  series.forEach((serie) => {
    createCard({
      image: serie.poster_path
        ? `https://image.tmdb.org/t/p/w500${serie.poster_path}`
        : getFallbackImage(serie.name),

      title: serie.name,
      description: serie.overview,
      rating: serie.vote_average?.toFixed(1),
      date: serie.first_air_date,
      mediaType: "tv",
      tmdbId: serie.id
    });
  });

  for (const anime of animes) {
    if (isAdultAnime(anime)) {
      continue;
    }

    const translatedSynopsis = await translateText(anime.synopsis);

    createCard({
      image:
        anime.images?.jpg?.large_image_url ||
        getFallbackImage(anime.title),

      title: anime.title,
      description: translatedSynopsis,
      rating: anime.score,
      date: anime.aired?.from?.split("T")[0],
      animeTrailer: anime.trailer?.embed_url || null,
      animeStreams: getAnimeStreamingLinks(anime)
    });
  }
}

// BUSCA TMDB

async function searchTMDB(query) {
  const response = await fetch(
    `https://api.themoviedb.org/3/search/multi?api_key=${apiKey}&language=pt-BR&query=${query}`
  );

  const data = await response.json();

  return data.results;
}

// BUSCA ANIME

async function searchAnime(query) {
  const response = await fetch(
    `https://api.jikan.moe/v4/anime?q=${query}`
  );

  const data = await response.json();

  return data.data;
}

// BUSCA GERAL

async function performSearch(query) {
  if (query.length < 2) {
    init();
    return;
  }

  moviesContainer.innerHTML = "";

  const tmdbResults = await searchTMDB(query);
  const animeResults = await searchAnime(query);

  tmdbResults.forEach((item) => {
    if (
      item.media_type !== "movie" &&
      item.media_type !== "tv"
    ) {
      return;
    }

    const title = item.title || item.name;

    const image =
      item.poster_path
        ? `https://image.tmdb.org/t/p/w500${item.poster_path}`
        : getFallbackImage(title);

    createCard({
      image,
      title,
      description: item.overview,
      rating: item.vote_average?.toFixed(1),
      date: item.release_date || item.first_air_date,
      mediaType: item.media_type,
      tmdbId: item.id
    });
  });

  for (const anime of animeResults) {
    if (isAdultAnime(anime)) {
      continue;
    }

    const translatedSynopsis = await translateText(anime.synopsis);

    createCard({
      image:
        anime.images?.jpg?.large_image_url ||
        getFallbackImage(anime.title),

      title: anime.title,
      description: translatedSynopsis,
      rating: anime.score,
      date: anime.aired?.from?.split("T")[0],
      animeTrailer: anime.trailer?.embed_url || null,
      animeStreams: getAnimeStreamingLinks(anime)
    });
  }
}

// EVENTO BUSCA

searchInput.addEventListener("input", (e) => {
  performSearch(e.target.value);
});

// INIT

async function init() {
  const movies = await fetchMovies();
  const series = await fetchSeries();
  const animes = await fetchAnimes();

  await renderContent(movies, series, animes);
}

init();