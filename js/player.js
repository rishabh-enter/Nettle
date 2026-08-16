/**
 * Watch Page Video Player Controller
 * Handles YouTube video embeds, fallback views, AI-powered recommendations, and navbar controls.
 */

document.addEventListener('DOMContentLoaded', async () => {
  const currentUser = await waitForAuthReady();
  if (!currentUser) {
    window.location.href = CONFIG.APP.AUTH_PAGE;
    return;
  }
  store.dispatch(AuthActions.setUser(currentUser));

  const queryParams = new URLSearchParams(window.location.search);
  const movieId = queryParams.get('id');
  const mediaType = queryParams.get('type') || 'movie';

  if (!movieId) {
    window.location.href = CONFIG.APP.BROWSE_PAGE;
    return;
  }

  await loadMovieAndPlay(movieId, mediaType, currentUser);
  hidePageLoader();
});

// Load Media Data & Initialize Video Stream
async function loadMovieAndPlay(id, mediaType, user) {
  try {
    const [details, trailerKey, similarMedia] = await Promise.all([
      TMDB.getMovieDetails(id, mediaType),
      TMDB.getTrailerKey(id, mediaType),
      TMDB.getSimilar(id, mediaType),
    ]);

    if (!details) {
      document.getElementById('playerTitle').textContent = 'Movie Not Found';
      return;
    }

    const movie = TMDB.normalize(details);

    // Save playback event into watch history
    const watchHistory = LS.get('watchHistory', []).filter(item => item.id !== movie.id);
    watchHistory.unshift({ ...movie, watchedAt: Date.now(), progress: 0 });
    LS.set('watchHistory', watchHistory.slice(0, 20));
    store.dispatch(MovieActions.addToHistory(movie));

    // Update document title and header labels
    document.title = `${movie.title} — Nettle`;
    document.getElementById('watchNavTitle').textContent = movie.title;
    document.getElementById('playerTitle').textContent = movie.title;

    // Render video player or fallback image view
    if (trailerKey) {
      renderYouTubePlayer(trailerKey, movie);
    } else {
      renderFallbackPlayer(movie, details);
    }

    // Render related recommendations
    if (similarMedia.length > 0) {
      const aiInsights = await getAIReasons(similarMedia.slice(0, 8), movie.title, watchHistory);
      renderMoreLikeThis(similarMedia.slice(0, 8), movie.title, aiInsights, user);
    }

    initWatchNavbar();
  } catch (err) {
    console.error('Player initialization failed:', err);
  }
}

// Embed YouTube Video Player
function renderYouTubePlayer(trailerKey, movie) {
  const container = document.getElementById('playerWrapper');
  if (!container) return;

  container.innerHTML = `
    <iframe
      src="https://www.youtube.com/embed/${trailerKey}?autoplay=1&rel=0&modestbranding=1&color=white&iv_load_policy=3"
      allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; fullscreen"
      allowfullscreen
      title="${movie.title} — Official Trailer"
    ></iframe>
  `;
}

// Render Fallback View When Video Key Unavailable
function renderFallbackPlayer(movie, details) {
  const container = document.getElementById('playerWrapper');
  if (!container) return;

  const posterSrc = TMDB.backdropUrl(movie.backdrop_path, 'w1280')
                 || TMDB.posterUrl(movie.poster_path, 'w500');
  const rating = details.vote_average ? details.vote_average.toFixed(1) : 'N/A';
  const year = formatYear(movie.release_date);
  const runtime = formatRuntime(details.runtime);

  container.innerHTML = `
    <div class="player-fallback">
      ${posterSrc ? `<img src="${posterSrc}" alt="${movie.title}" class="player-fallback__thumb" loading="lazy">` : ''}
      <h2>${movie.title}</h2>
      <div style="display:flex;align-items:center;gap:16px;color:#b3b3b3;font-size:0.9rem;">
        <span style="color:#46d369;font-weight:700;">★ ${rating}</span>
        <span>${year}</span>
        ${runtime !== 'N/A' ? `<span>${runtime}</span>` : ''}
      </div>
      <p style="color:#8c8c8c;font-size:0.875rem;">Full video player would stream here in a production app.</p>
      <p style="color:#8c8c8c;font-size:0.8rem;">No trailer available for this title via TMDB.</p>
    </div>
  `;
}

// Fetch AI Recommendation Notes
async function getAIReasons(moviesList, currentTitle, historyList) {
  const historyTitles = historyList.slice(0, 5).map(item => item.title).filter(Boolean);
  const insightsMap = {};

  if (CONFIG.GEMINI.API_KEY !== 'YOUR_GEMINI_API_KEY') {
    await Promise.all(moviesList.slice(0, 4).map(async (movieItem) => {
      const insightNote = await GEMINI.getMovieInsight(
        movieItem.title || movieItem.name,
        historyTitles
      );
      if (insightNote) insightsMap[movieItem.id] = insightNote;
    }));
  }

  return insightsMap;
}

// Render Related Titles Grid
function renderMoreLikeThis(moviesList, currentTitle, aiInsightsMap, user) {
  const gridContainer = document.getElementById('moreLikeGrid');
  const sectionContainer = document.getElementById('moreLikeSection');
  if (!gridContainer || !sectionContainer) return;

  sectionContainer.style.display = 'block';

  const isAIActive = CONFIG.GEMINI.API_KEY !== 'YOUR_GEMINI_API_KEY';
  const subtitleElement = document.getElementById('moreLikeSubtitle');
  if (subtitleElement) {
    subtitleElement.innerHTML = isAIActive
      ? `<span>AI-powered</span> suggestions similar to ${currentTitle}`
      : `Because you watched <span>${currentTitle}</span>`;
  }

  gridContainer.innerHTML = '';

  moviesList.forEach(movieItem => {
    const movie = TMDB.normalize(movieItem);
    const backdropSrc = TMDB.backdropUrl(movie.backdrop_path, 'w780');
    const posterSrc = TMDB.posterUrl(movie.poster_path, 'w300');
    const imageSrc = backdropSrc || posterSrc;
    const year = formatYear(movie.release_date);
    const matchScore = getMatchPercent(movie.id);
    const genres = getGenreNames(movie.genre_ids, 2).join(' • ');
    const aiReasonNote = aiInsightsMap[movieItem.id] || '';

    const cardElement = document.createElement('div');
    cardElement.className = 'more-like-card';
    cardElement.innerHTML = `
      <div class="more-like-card__thumb">
        ${imageSrc
          ? `<img src="${imageSrc}" alt="${movie.title}" loading="lazy">`
          : `<div style="width:100%;height:100%;background:linear-gradient(135deg,#2f2f2f,#1a1a1a);display:flex;align-items:center;justify-content:center;color:#555;font-size:0.75rem;">No Image</div>`
        }
      </div>
      <div class="more-like-card__body">
        <div class="more-like-card__title">${movie.title}</div>
        <div class="more-like-card__meta">
          <span class="text-green font-bold">${matchScore}% Match</span>
          ${year ? `<span>${year}</span>` : ''}
          ${genres ? `<span>${genres}</span>` : ''}
        </div>
        <div class="more-like-card__desc">${truncate(movie.overview, 100)}</div>
        ${aiReasonNote ? `<div class="more-like-card__reason">✨ ${aiReasonNote}</div>` : ''}
      </div>
    `;

    cardElement.addEventListener('click', () => {
      const mediaType = movie.media_type || 'movie';
      window.location.href = `${CONFIG.APP.WATCH_PAGE}?id=${movie.id}&type=${mediaType}`;
    });

    gridContainer.appendChild(cardElement);
  });
}

// Watch Navbar Controls (Auto-hide on Idle)
function initWatchNavbar() {
  const navbarElement = document.getElementById('watchNavbar');
  if (!navbarElement) return;

  let idleTimeout;

  const showNavbar = () => {
    navbarElement.classList.remove('hidden');
    clearTimeout(idleTimeout);
    idleTimeout = setTimeout(() => {
      navbarElement.classList.add('hidden');
    }, 4000);
  };

  document.addEventListener('mousemove', throttle(showNavbar, 200));
  document.addEventListener('click', showNavbar);
  document.addEventListener('keydown', showNavbar);

  document.getElementById('btnBackHome')?.addEventListener('click', () => {
    window.location.href = CONFIG.APP.BROWSE_PAGE;
  });

  idleTimeout = setTimeout(() => navbarElement.classList.add('hidden'), 4000);
}
