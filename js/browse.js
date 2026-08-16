/**
 * Main Browse Page Controller
 * Manages featured hero rotation, category rows, hover card previews, movie detail modal, search, and AI picks.
 */

// Category Row Definitions
const ROW_CONFIG = [
  { key: 'trending',    title: 'Trending Now',      fetchFn: () => TMDB.getTrending() },
  { key: 'topRated',   title: 'Top Rated',          fetchFn: () => TMDB.getTopRated() },
  { key: 'tvShows',    title: 'Popular TV Shows',   fetchFn: () => TMDB.getPopularTV() },
  { key: 'action',     title: 'Action & Thrillers', fetchFn: () => TMDB.getByGenre(28) },
  { key: 'comedy',     title: 'Feel-Good Comedies', fetchFn: () => TMDB.getByGenre(35) },
  { key: 'newReleases',title: 'New on Nettle',      fetchFn: () => TMDB.getNowPlaying() },
  { key: 'sciFi',      title: 'Sci-Fi & Fantasy',   fetchFn: () => TMDB.getByGenre(878) },
  { key: 'romance',    title: 'Romance',             fetchFn: () => TMDB.getByGenre(10749) },
];

let heroMovies = [];
let heroCurrentIndex = 0;
let heroRotationTimer = null;
let isAudioMuted = true;
let activeModalMovie = null;

// Page Initialization
document.addEventListener('DOMContentLoaded', async () => {
  const currentUser = await waitForAuthReady();
  if (!currentUser) {
    window.location.href = CONFIG.APP.AUTH_PAGE;
    return;
  }
  store.dispatch(AuthActions.setUser(currentUser));

  // Hydrate saved My List from LocalStorage
  const savedList = LS.get('myList', []);
  store.dispatch(MovieActions.loadMyList(savedList));

  // Initialize UI Event Handlers
  initNavbar(currentUser);
  initModal();
  initSearch();

  // Load Content Layers
  await loadHero();
  hidePageLoader();
  loadAllRows();
  loadContinueWatching();
  loadMyListRow();

  // Non-blocking deferred AI recommendations
  setTimeout(loadAIPicks, 2000);
});

// Navigation Header Controller
function initNavbar(user) {
  const navbarElement = document.getElementById('mainNavbar');
  if (!navbarElement) return;

  window.addEventListener('scroll', throttle(() => {
    navbarElement.classList.toggle('scrolled', window.scrollY > 20);
  }, 100));

  const avatarElement = document.getElementById('profileAvatar');
  const profileWrapper = document.getElementById('navProfile');

  if (user && avatarElement) {
    const initials = getInitials(user.displayName || user.email || '?');
    if (user.photoURL) {
      avatarElement.innerHTML = `<img src="${user.photoURL}" alt="${initials}" style="width:100%;height:100%;object-fit:cover;border-radius:4px;">`;
    } else {
      avatarElement.textContent = initials;
    }
  }

  const nameElement = document.getElementById('dropdownName');
  const emailElement = document.getElementById('dropdownEmail');
  if (nameElement) nameElement.textContent = user?.displayName || 'User';
  if (emailElement) emailElement.textContent = user?.email || '';

  profileWrapper?.addEventListener('click', (e) => {
    e.stopPropagation();
    profileWrapper.classList.toggle('open');
  });

  document.addEventListener('click', () => profileWrapper?.classList.remove('open'));

  document.getElementById('btnSignOut')?.addEventListener('click', async () => {
    await signOut();
    store.dispatch(AuthActions.signOut());
    window.location.href = CONFIG.APP.AUTH_PAGE;
  });

  document.querySelectorAll('.navbar__link[data-row]').forEach(link => {
    link.addEventListener('click', () => {
      const targetRow = document.getElementById(`row-${link.dataset.row}`);
      targetRow?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
  });
}

// Featured Hero Banner Controller
async function loadHero() {
  const trendingList = await TMDB.getTrending('movie');
  heroMovies = trendingList.slice(0, 5);

  if (heroMovies.length > 0) {
    renderHero(heroMovies[0]);
    startHeroRotation();
  }

  document.getElementById('heroMuteBtn')?.addEventListener('click', () => {
    isAudioMuted = !isAudioMuted;
    const muteButton = document.getElementById('heroMuteBtn');
    if (muteButton) muteButton.innerHTML = isAudioMuted ? '🔇' : '🔊';
  });

  document.getElementById('heroBannerPlayBtn')?.addEventListener('click', () => {
    const currentMovie = heroMovies[heroCurrentIndex];
    if (currentMovie) playMovie(currentMovie);
  });

  document.getElementById('heroBannerInfoBtn')?.addEventListener('click', () => {
    const currentMovie = heroMovies[heroCurrentIndex];
    if (currentMovie) openMovieModal(currentMovie);
  });
}

function renderHero(movieData) {
  if (!movieData) return;
  const movie = TMDB.normalize(movieData);

  const bgImage = document.getElementById('heroBgImg');
  if (bgImage) {
    const backdropUrl = TMDB.backdropUrl(movie.backdrop_path, 'w1280');
    if (backdropUrl) {
      const tempImg = new Image();
      tempImg.onload = () => {
        bgImage.src = backdropUrl;
        bgImage.style.opacity = '1';
      };
      tempImg.onerror = () => { bgImage.style.opacity = '0'; };
      bgImage.style.opacity = '0';
      bgImage.style.transition = 'opacity 1s ease';
      tempImg.src = backdropUrl;
    }
  }

  const titleElement = document.getElementById('heroBannerTitle');
  const descElement = document.getElementById('heroBannerDesc');
  const metaElement = document.getElementById('heroBannerMeta');

  if (titleElement) {
    titleElement.style.opacity = '0';
    titleElement.style.transform = 'translateY(10px)';
    setTimeout(() => {
      titleElement.textContent = movie.title;
      titleElement.style.transition = 'all 0.5s ease';
      titleElement.style.opacity = '1';
      titleElement.style.transform = 'translateY(0)';
    }, 100);
  }

  if (descElement) {
    descElement.style.opacity = '0';
    setTimeout(() => {
      descElement.textContent = truncate(movie.overview, 180);
      descElement.style.transition = 'opacity 0.5s ease 0.1s';
      descElement.style.opacity = '1';
    }, 150);
  }

  if (metaElement) {
    const year = formatYear(movie.release_date);
    const matchScore = getMatchPercent(movie.id);
    const genres = getGenreNames(movie.genre_ids, 3).join(' • ');
    metaElement.innerHTML = `
      <span class="match-pct">${matchScore}% Match</span>
      ${year ? `<span style="color:#b3b3b3">${year}</span>` : ''}
      ${genres ? `<span style="color:#b3b3b3">${genres}</span>` : ''}
    `;
  }

  store.dispatch(MovieActions.setHeroMovie(movie));
}

function startHeroRotation() {
  clearInterval(heroRotationTimer);
  heroRotationTimer = setInterval(() => {
    heroCurrentIndex = (heroCurrentIndex + 1) % heroMovies.length;
    renderHero(heroMovies[heroCurrentIndex]);
  }, 12000);
}

// Media Row Renderers
async function loadAllRows() {
  const container = document.getElementById('movieRowsContainer');
  if (!container) return;

  ROW_CONFIG.forEach(({ key, title }) => {
    container.appendChild(createRowSkeleton(key, title));
  });

  await Promise.all(ROW_CONFIG.map(async ({ key, title, fetchFn }) => {
    try {
      store.dispatch(MovieActions.setLoading(key, true));
      const movies = await fetchFn();
      store.dispatch(MovieActions.setMovies(key, movies));
      populateRow(key, movies);
    } catch (err) {
      console.error(`Row load failed [${title}]:`, err);
    }
  }));
}

function createRowSkeleton(rowKey, rowTitle) {
  const rowElement = document.createElement('div');
  rowElement.className = 'movie-row';
  rowElement.id = `row-${rowKey}`;
  rowElement.innerHTML = `
    <div class="movie-row__header">
      <div class="movie-row__title" data-row="${rowKey}">
        ${rowTitle}
        <span class="explore-all">Explore All ›</span>
      </div>
    </div>
    <div class="movie-row__scroll-container">
      <button class="row-arrow row-arrow--left hidden" aria-label="Scroll left">‹</button>
      <div class="movie-row__slider" id="slider-${rowKey}">
        ${Array.from({ length: 8 }, () => `<div class="skeleton-card skeleton"></div>`).join('')}
      </div>
      <button class="row-arrow row-arrow--right" aria-label="Scroll right">›</button>
    </div>
  `;

  const slider = rowElement.querySelector(`#slider-${rowKey}`);
  const leftArrow = rowElement.querySelector('.row-arrow--left');
  const rightArrow = rowElement.querySelector('.row-arrow--right');

  rightArrow?.addEventListener('click', () => {
    slider?.scrollBy({ left: slider.clientWidth * 0.8, behavior: 'smooth' });
  });
  leftArrow?.addEventListener('click', () => {
    slider?.scrollBy({ left: -slider.clientWidth * 0.8, behavior: 'smooth' });
  });
  slider?.addEventListener('scroll', () => {
    if (!slider) return;
    leftArrow?.classList.toggle('hidden', slider.scrollLeft < 10);
    rightArrow?.classList.toggle('hidden',
      slider.scrollLeft >= slider.scrollWidth - slider.clientWidth - 10
    );
  });

  return rowElement;
}

function populateRow(rowKey, moviesList) {
  const slider = document.getElementById(`slider-${rowKey}`);
  if (!slider) return;

  slider.innerHTML = '';
  moviesList.slice(0, 20).forEach((movieItem, index) => {
    const card = createMovieCard(movieItem, index, moviesList.length);
    slider.appendChild(card);
  });
}

// Movie Card Generator
function createMovieCard(movieData, index, totalCount) {
  const movie = TMDB.normalize(movieData);
  const thumbnailSrc = TMDB.backdropUrl(movie.backdrop_path, 'w780')
                     || TMDB.posterUrl(movie.poster_path, 'w300');
  const matchScore = getMatchPercent(movie.id);
  const year = formatYear(movie.release_date);
  const genres = getGenreNames(movie.genre_ids, 2);
  const isInList = store.getState().movies.myList.some(item => item.id === movie.id);

  const cardElement = document.createElement('div');
  cardElement.className = 'movie-card';
  cardElement.dataset.id = movie.id;
  cardElement.dataset.type = movie.media_type;

  cardElement.innerHTML = `
    <div class="movie-card__inner">
      ${thumbnailSrc
        ? `<img class="movie-card__thumb" src="${thumbnailSrc}" alt="${movie.title}" loading="lazy">`
        : `<div class="movie-card__thumb" style="background:linear-gradient(135deg,${getRandomColor(movie.id)});display:flex;align-items:center;justify-content:center;font-size:0.7rem;color:rgba(255,255,255,0.5);text-align:center;padding:8px;">${movie.title}</div>`
      }
      <div class="movie-card__overlay"></div>
      <div class="movie-card__title-label">${movie.title}</div>
    </div>
    <div class="movie-card__popup">
      <div class="popup__actions">
        <button class="popup__btn popup__btn--play" title="Play" aria-label="Play">▶</button>
        <button class="popup__btn popup__btn--add-list ${isInList ? 'in-list' : ''}" title="${isInList ? 'Remove from My List' : 'Add to My List'}" aria-label="My List">
          ${isInList ? '✓' : '+'}
        </button>
        <button class="popup__btn popup__btn--like" title="I like this" aria-label="Like">👍</button>
        <button class="popup__btn popup__btn--dislike" title="Not for me" aria-label="Not for me">👎</button>
        <button class="popup__btn popup__btn--expand" title="More info" aria-label="More info">⌄</button>
      </div>
      <div class="popup__info">
        <div class="popup__match-row">
          <span class="match-pct">${matchScore}% Match</span>
          <span class="badge badge-maturity">TV-MA</span>
          ${year ? `<span style="color:#b3b3b3;font-size:0.78rem">${year}</span>` : ''}
          <span class="badge badge-hd">HD</span>
        </div>
        <div class="popup__tags">
          ${genres.map(genre => `<span class="popup__tag">${genre}</span>`).join('')}
        </div>
        ${movieData._aiReason ? `<div style="color:#46d369;font-size:0.7rem;font-style:italic;margin-top:4px">✨ ${movieData._aiReason}</div>` : ''}
      </div>
    </div>
  `;

  cardElement.querySelector('.popup__btn--play')?.addEventListener('click', (e) => {
    e.stopPropagation();
    playMovie(movie);
  });

  cardElement.querySelector('.popup__btn--expand')?.addEventListener('click', (e) => {
    e.stopPropagation();
    openMovieModal(movieData);
  });

  const addListButton = cardElement.querySelector('.popup__btn--add-list');
  addListButton?.addEventListener('click', (e) => {
    e.stopPropagation();
    toggleMyList(movie, addListButton);
  });

  cardElement.querySelector('.popup__btn--like')?.addEventListener('click', (e) => {
    e.stopPropagation();
    showToast(`You liked "${movie.title}"`, 'success');
  });

  cardElement.querySelector('.popup__btn--dislike')?.addEventListener('click', (e) => {
    e.stopPropagation();
    showToast("Got it! We'll show fewer recommendations like this.", 'info');
  });

  cardElement.querySelector('.movie-card__inner')?.addEventListener('click', () => {
    openMovieModal(movieData);
  });

  return cardElement;
}

function getRandomColor(id) {
  const gradientPalettes = [
    '#1a1a2e,#16213e', '#0d0d0d,#1a1a1a', '#1e3a5f,#0d2137',
    '#2d1b69,#11003f', '#1a2a1a,#0d1f0d', '#3d1515,#1f0000',
  ];
  return gradientPalettes[id % gradientPalettes.length];
}

// History & Saved Lists
function loadContinueWatching() {
  const history = LS.get('watchHistory', []);
  if (history.length === 0) return;

  const container = document.getElementById('movieRowsContainer');
  if (!container) return;

  const row = createRowSkeleton('continue', 'Continue Watching');
  container.insertBefore(row, container.firstChild);

  const slider = document.getElementById('slider-continue');
  if (!slider) return;
  slider.innerHTML = '';

  history.slice(0, 10).forEach((movieItem, index) => {
    const card = createMovieCard(movieItem, index, history.length);
    const progressPercent = movieItem.progress || Math.floor(20 + Math.random() * 70);
    const innerCard = card.querySelector('.movie-card__inner');
    if (innerCard) {
      const progressBar = document.createElement('div');
      progressBar.className = 'continue-progress';
      progressBar.style.width = `${progressPercent}%`;
      innerCard.appendChild(progressBar);
    }
    slider.appendChild(card);
  });
}

function loadMyListRow() {
  const myList = store.getState().movies.myList;
  if (myList.length === 0) return;
  renderMyListRow(myList);
}

function renderMyListRow(myList) {
  const container = document.getElementById('movieRowsContainer');
  if (!container) return;

  document.getElementById('row-mylist')?.remove();
  if (myList.length === 0) return;

  const row = createRowSkeleton('mylist', 'My List');
  container.insertBefore(row, container.firstChild);

  const slider = document.getElementById('slider-mylist');
  if (!slider) return;
  slider.innerHTML = '';

  myList.forEach((movieItem, index) => {
    const card = createMovieCard(movieItem, index, myList.length);
    slider.appendChild(card);
  });
}

function toggleMyList(movie, buttonElement) {
  const currentState = store.getState();
  const isInList = currentState.movies.myList.some(item => item.id === movie.id);
  const savedList = LS.get('myList', []);

  if (isInList) {
    store.dispatch(MovieActions.removeFromList(movie.id));
    const updatedList = savedList.filter(item => item.id !== movie.id);
    LS.set('myList', updatedList);
    if (buttonElement) {
      buttonElement.textContent = '+';
      buttonElement.classList.remove('in-list');
      buttonElement.title = 'Add to My List';
    }
    showToast('Removed from My List', 'info');
  } else {
    store.dispatch(MovieActions.addToMyList(movie));
    savedList.unshift(movie);
    LS.set('myList', savedList);
    if (buttonElement) {
      buttonElement.textContent = '✓';
      buttonElement.classList.add('in-list');
      buttonElement.title = 'Remove from My List';
    }
    showToast('Added to My List', 'success');
  }

  renderMyListRow(store.getState().movies.myList);
}

// AI Picks Component Loaders
async function loadAIPicks() {
  const currentState = store.getState();
  const watchHistory = LS.get('watchHistory', []);
  const myList = currentState.movies.myList;

  if (watchHistory.length === 0 && myList.length === 0) return;

  const container = document.getElementById('movieRowsContainer');
  if (!container) return;

  const aiRow = createAIRowSkeleton();
  container.insertBefore(aiRow, container.children[Math.min(2, container.children.length)]);

  try {
    const picks = await GEMINI.fetchAIPicks(watchHistory, myList);

    if (picks && picks.length > 0) {
      store.dispatch(MovieActions.setAIPicks(picks));
      const slider = document.getElementById('slider-aiPicks');
      if (slider) {
        slider.innerHTML = '';
        picks.forEach((movieItem, index) => {
          const card = createMovieCard(movieItem, index, picks.length);
          slider.appendChild(card);
        });
      }
    } else {
      const fallbackList = await TMDB.getTrending();
      const slider = document.getElementById('slider-aiPicks');
      if (slider) {
        slider.innerHTML = '';
        fallbackList.slice(0, 10).forEach((movieItem, index) => {
          const card = createMovieCard(movieItem, index, 10);
          slider.appendChild(card);
        });
      }
    }
  } catch (err) {
    aiRow.remove();
  }
}

function createAIRowSkeleton() {
  const rowElement = document.createElement('div');
  rowElement.className = 'movie-row';
  rowElement.id = 'row-aiPicks';
  rowElement.innerHTML = `
    <div class="movie-row__header">
      <div class="movie-row__title">
        <span>AI Picks For You</span>
        <span class="row-ai-badge">✨ Gemini AI</span>
        <span class="explore-all">Explore All ›</span>
      </div>
    </div>
    <div class="movie-row__scroll-container">
      <button class="row-arrow row-arrow--left hidden" aria-label="Scroll left">‹</button>
      <div class="movie-row__slider" id="slider-aiPicks">
        ${Array.from({ length: 8 }, () => `<div class="skeleton-card skeleton"></div>`).join('')}
      </div>
      <button class="row-arrow row-arrow--right" aria-label="Scroll right">›</button>
    </div>
  `;

  const slider = rowElement.querySelector('#slider-aiPicks');
  rowElement.querySelector('.row-arrow--right')?.addEventListener('click', () =>
    slider?.scrollBy({ left: slider.clientWidth * 0.8, behavior: 'smooth' })
  );
  rowElement.querySelector('.row-arrow--left')?.addEventListener('click', () =>
    slider?.scrollBy({ left: -slider.clientWidth * 0.8, behavior: 'smooth' })
  );

  return rowElement;
}

// Movie Modal Details Window
function initModal() {
  const overlay = document.getElementById('movieModalOverlay');
  overlay?.addEventListener('click', (e) => {
    if (e.target === overlay) closeModal();
  });
  document.getElementById('modalClose')?.addEventListener('click', closeModal);
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') closeModal();
  });
}

async function openMovieModal(movieData) {
  const movie = TMDB.normalize(movieData);
  const overlay = document.getElementById('movieModalOverlay');
  if (!overlay) return;

  store.dispatch(MovieActions.setCurrentMovie(movie));
  overlay.classList.add('open');
  document.body.style.overflow = 'hidden';

  renderModalBasic(movie);

  const [details, similar] = await Promise.all([
    TMDB.getMovieDetails(movie.id, movie.media_type),
    TMDB.getSimilar(movie.id, movie.media_type),
  ]);

  if (details) renderModalFull(movie, details, similar);
}

function closeModal() {
  const overlay = document.getElementById('movieModalOverlay');
  overlay?.classList.remove('open');
  document.body.style.overflow = '';
  store.dispatch(UIActions.setModalOpen(false));
}

function renderModalBasic(movie) {
  const backdropSrc = TMDB.backdropUrl(movie.backdrop_path, 'w1280')
                   || TMDB.posterUrl(movie.poster_path, 'w500');
  const matchScore = getMatchPercent(movie.id);
  const year = formatYear(movie.release_date);

  const heroImg = document.getElementById('modalHeroImg');
  const titleElement = document.getElementById('modalTitle');
  const metaElement = document.getElementById('modalMeta');
  const synElement = document.getElementById('modalSynopsis');

  if (heroImg && backdropSrc) {
    heroImg.src = backdropSrc;
    heroImg.alt = movie.title;
  }
  if (titleElement) titleElement.textContent = movie.title;
  if (metaElement) {
    metaElement.innerHTML = `
      <span class="match-pct">${matchScore}% Match</span>
      ${year ? `<span style="color:#b3b3b3">${year}</span>` : ''}
      <span class="badge badge-hd">HD</span>
    `;
  }
  if (synElement) synElement.textContent = movie.overview || 'Loading overview details…';

  document.getElementById('modalPlayBtn')?.addEventListener('click', () => {
    closeModal();
    playMovie(movie);
  });

  const listButton = document.getElementById('modalListBtn');
  if (listButton) {
    const isInList = store.getState().movies.myList.some(item => item.id === movie.id);
    listButton.innerHTML = isInList ? '✓ In My List' : '+ My List';
    listButton.onclick = () => {
      toggleMyList(movie, null);
      const isNowIn = store.getState().movies.myList.some(item => item.id === movie.id);
      listButton.innerHTML = isNowIn ? '✓ In My List' : '+ My List';
    };
  }
}

function renderModalFull(movie, details, similarList) {
  const runtime = formatRuntime(details.runtime);
  const seasons = details.number_of_seasons;
  const rating = details.vote_average?.toFixed(1);
  const genres = (details.genres || []).map(g => g.name).join(', ');
  const cast = (details.credits?.cast || []).slice(0, 5).map(actor => actor.name).join(', ');
  const directors = (details.credits?.crew || [])
    .filter(member => member.job === 'Director').map(director => director.name).join(', ');
  const year = formatYear(movie.release_date);
  const maturity = details.adult ? '18+' : 'PG-13';

  const metaElement = document.getElementById('modalMeta');
  if (metaElement) {
    metaElement.innerHTML = `
      <span class="match-pct">${getMatchPercent(movie.id)}% Match</span>
      ${year ? `<span style="color:#b3b3b3">${year}</span>` : ''}
      <span class="badge badge-maturity">${maturity}</span>
      ${runtime !== 'N/A' ? `<span style="color:#b3b3b3">${runtime}</span>` : ''}
      ${seasons ? `<span style="color:#b3b3b3">${seasons} Season${seasons > 1 ? 's' : ''}</span>` : ''}
      ${rating ? `<span style="color:#46d369;font-weight:700">★ ${rating}</span>` : ''}
      <span class="badge badge-hd">HD</span>
    `;
  }

  const detailsElement = document.getElementById('modalDetails');
  if (detailsElement) {
    detailsElement.innerHTML = `
      ${cast ? `
        <div>
          <div class="movie-modal__detail-label">Cast</div>
          <div class="movie-modal__detail-value">${cast}</div>
        </div>
      ` : ''}
      ${genres ? `
        <div>
          <div class="movie-modal__detail-label">Genres</div>
          <div class="movie-modal__detail-value">${genres}</div>
        </div>
      ` : ''}
      ${directors ? `
        <div>
          <div class="movie-modal__detail-label">Director</div>
          <div class="movie-modal__detail-value">${directors}</div>
        </div>
      ` : ''}
    `;
  }

  if (similarList.length > 0) {
    const similarGrid = document.getElementById('modalSimilarGrid');
    if (similarGrid) {
      similarGrid.innerHTML = '';
      similarList.slice(0, 6).forEach(similarItem => {
        const item = TMDB.normalize(similarItem);
        const imageSrc = TMDB.backdropUrl(item.backdrop_path, 'w780') || TMDB.posterUrl(item.poster_path, 'w300');
        const card = document.createElement('div');
        card.className = 'similar-card';
        card.innerHTML = `
          <div class="similar-card__thumb">
            ${imageSrc ? `<img src="${imageSrc}" alt="${item.title}" loading="lazy">` : ''}
          </div>
          <div class="similar-card__info">
            <div class="similar-card__title">${item.title}</div>
            <div class="similar-card__meta">
              <span class="match-pct">${getMatchPercent(item.id)}%</span>
              <span>${formatYear(item.release_date)}</span>
            </div>
          </div>
        `;
        card.addEventListener('click', () => {
          closeModal();
          setTimeout(() => openMovieModal(similarItem), 300);
        });
        similarGrid.appendChild(card);
      });
    }
  }
}

// Media Playback Navigation
function playMovie(movieData) {
  const movie = TMDB.normalize(movieData);
  store.dispatch(MovieActions.addToHistory(movie));

  const history = LS.get('watchHistory', []).filter(item => item.id !== movie.id);
  history.unshift({ ...movie, watchedAt: Date.now(), progress: 5 });
  LS.set('watchHistory', history.slice(0, 20));

  const type = movie.media_type || 'movie';
  window.location.href = `${CONFIG.APP.WATCH_PAGE}?id=${movie.id}&type=${type}`;
}

// Live Search Input Controller
function initSearch() {
  const searchIcon = document.getElementById('navSearchIcon');
  const searchInput = document.getElementById('navSearchInput');
  const searchWrapper = document.getElementById('navSearchWrap');
  const overlay = document.getElementById('searchOverlay');

  searchIcon?.addEventListener('click', (e) => {
    e.stopPropagation();
    searchWrapper?.classList.toggle('open');
    if (searchWrapper?.classList.contains('open')) {
      searchInput?.focus();
    } else {
      clearSearch();
    }
  });

  document.addEventListener('click', (e) => {
    if (!searchWrapper?.contains(e.target) && !overlay?.contains(e.target)) {
      searchWrapper?.classList.remove('open');
      clearSearch();
    }
  });

  const performSearch = debounce(async (queryText) => {
    if (!queryText || queryText.trim().length < 2) {
      clearSearch();
      return;
    }

    store.dispatch(UIActions.setSearchQuery(queryText));
    overlay?.classList.add('open');

    const displayElement = document.getElementById('searchQueryDisplay');
    if (displayElement) displayElement.innerHTML = `Results for <span>"${queryText}"</span>`;

    const results = await TMDB.search(queryText);
    store.dispatch(MovieActions.setSearchResults(results));
    renderSearchResults(results, queryText);
  }, 350);

  searchInput?.addEventListener('input', (e) => performSearch(e.target.value));

  searchInput?.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      searchWrapper?.classList.remove('open');
      clearSearch();
    }
  });
}

function renderSearchResults(results, queryText) {
  const resultsGrid = document.getElementById('searchResultsGrid');
  if (!resultsGrid) return;

  resultsGrid.innerHTML = '';

  if (results.length === 0) {
    resultsGrid.innerHTML = `
      <div class="search-no-results" style="grid-column:1/-1">
        <h3>No results for "${queryText}"</h3>
        <p>Try different keywords, or check the spelling.</p>
        <p style="margin-top:12px;color:#757575;font-size:0.8rem">Tip: You can also search by mood — like "something funny" or "action movies"</p>
      </div>
    `;
    return;
  }

  results.slice(0, 20).forEach(item => {
    const movie = TMDB.normalize(item);
    const posterSrc = TMDB.posterUrl(movie.poster_path, 'w300')
                   || TMDB.backdropUrl(movie.backdrop_path, 'w780');
    const year = formatYear(movie.release_date);

    const card = document.createElement('div');
    card.className = 'search-result-card';
    card.innerHTML = `
      <div class="search-result-card__img">
        ${posterSrc
          ? `<img src="${posterSrc}" alt="${movie.title}" loading="lazy">`
          : `<div style="width:100%;height:100%;background:${`linear-gradient(135deg,${getRandomColor(movie.id)})`};display:flex;align-items:center;justify-content:center;color:#555;font-size:0.75rem;text-align:center;padding:8px">${movie.title}</div>`
        }
      </div>
      <div class="search-result-card__title">
        ${movie.title}
        ${year ? `<span style="color:#8c8c8c;font-weight:400"> (${year})</span>` : ''}
      </div>
    `;

    card.addEventListener('click', () => {
      clearSearch();
      openMovieModal(item);
    });

    resultsGrid.appendChild(card);
  });
}

function clearSearch() {
  const overlay = document.getElementById('searchOverlay');
  overlay?.classList.remove('open');
  const searchInput = document.getElementById('navSearchInput');
  if (searchInput) searchInput.value = '';
}
