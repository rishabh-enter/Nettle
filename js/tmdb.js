/**
 * TMDB API Client Module
 * Provides helper methods for querying The Movie Database (TMDB) API v3 endpoints.
 */

const TMDB = {
  // Base HTTP Request Wrapper
  async _fetch(endpoint, queryParams = {}) {
    const apiKey = CONFIG.TMDB.API_KEY;
    if (!apiKey || apiKey === 'YOUR_TMDB_API_KEY') {
      console.warn('TMDB API Key missing. Falling back to local demo dataset.');
      return null;
    }

    const requestUrl = new URL(`${CONFIG.TMDB.BASE_URL}${endpoint}`);
    requestUrl.searchParams.set('api_key', apiKey);
    requestUrl.searchParams.set('language', CONFIG.TMDB.LANGUAGE);
    
    Object.entries(queryParams).forEach(([key, val]) => {
      requestUrl.searchParams.set(key, val);
    });

    try {
      const response = await fetch(requestUrl.toString());
      if (!response.ok) {
        throw new Error(`TMDB HTTP Error ${response.status}`);
      }
      return await response.json();
    } catch (err) {
      console.error(`TMDB Request failed [${endpoint}]:`, err.message);
      return null;
    }
  },

  // Image URL Generators
  backdropUrl(imagePath, size = 'w1280') {
    if (!imagePath) return '';
    return `${CONFIG.TMDB.IMAGE_BASE}${size}${imagePath}`;
  },

  posterUrl(imagePath, size = 'w500') {
    if (!imagePath) return '';
    return `${CONFIG.TMDB.IMAGE_BASE}${size}${imagePath}`;
  },

  // Catalog Category Queries
  async getTrending(mediaType = 'all', timeWindow = 'week') {
    const data = await this._fetch(`/trending/${mediaType}/${timeWindow}`);
    return data?.results || DEMO_MOVIES.trending;
  },

  async getTopRated() {
    const data = await this._fetch('/movie/top_rated');
    return data?.results || DEMO_MOVIES.topRated;
  },

  async getPopular() {
    const data = await this._fetch('/movie/popular');
    return data?.results || DEMO_MOVIES.popular;
  },

  async getNowPlaying() {
    const data = await this._fetch('/movie/now_playing');
    return data?.results || DEMO_MOVIES.trending;
  },

  async getPopularTV() {
    const data = await this._fetch('/tv/popular');
    return data?.results || DEMO_MOVIES.tvShows;
  },

  async getTopRatedTV() {
    const data = await this._fetch('/tv/top_rated');
    return data?.results || DEMO_MOVIES.tvShows;
  },

  async getByGenre(genreId, mediaType = 'movie') {
    const data = await this._fetch(`/discover/${mediaType}`, {
      with_genres: genreId,
      sort_by: 'popularity.desc',
    });
    return data?.results || DEMO_MOVIES.trending;
  },

  async search(queryTerm) {
    if (!queryTerm || queryTerm.trim().length < 2) return [];
    const data = await this._fetch('/search/multi', { query: queryTerm.trim() });
    return (data?.results || []).filter(item => item.media_type !== 'person');
  },

  // Media Detail Queries
  async getMovieDetails(id, mediaType = 'movie') {
    return await this._fetch(`/${mediaType}/${id}`, {
      append_to_response: 'credits,videos,similar,images'
    });
  },

  async getMovieCredits(id, mediaType = 'movie') {
    return await this._fetch(`/${mediaType}/${id}/credits`);
  },

  // Trailer Resolution
  async getTrailerKey(id, mediaType = 'movie') {
    const data = await this._fetch(`/${mediaType}/${id}/videos`);
    if (!data?.results) return null;

    const youtubeTrailers = data.results.filter(video =>
      video.site === 'YouTube' &&
      (video.type === 'Trailer' || video.type === 'Teaser')
    );

    youtubeTrailers.sort((a, b) => {
      if (a.type === 'Trailer' && b.type !== 'Trailer') return -1;
      if (a.official && !b.official) return -1;
      return 0;
    });

    return youtubeTrailers[0]?.key || null;
  },

  // Similar Recommendations
  async getSimilar(id, mediaType = 'movie') {
    const data = await this._fetch(`/${mediaType}/${id}/similar`);
    return data?.results?.slice(0, 12) || [];
  },

  // Title Lookup Helper (For Gemini AI integrations)
  async searchByTitle(title) {
    const data = await this._fetch('/search/multi', { query: title });
    return data?.results?.[0] || null;
  },

  // Media Data Normalization Routine
  normalize(item) {
    const isTVSeries = item.media_type === 'tv' || item.name !== undefined;
    return {
      id: item.id,
      title: item.title || item.name || 'Untitled',
      overview: item.overview || '',
      backdrop_path: item.backdrop_path,
      poster_path: item.poster_path,
      vote_average: item.vote_average,
      release_date: item.release_date || item.first_air_date,
      genre_ids: item.genre_ids || [],
      media_type: item.media_type || (isTVSeries ? 'tv' : 'movie'),
      popularity: item.popularity,
    };
  }
};

// Fallback Demo Dataset
const DEMO_MOVIES = {
  trending: Array.from({ length: 20 }, (_, index) => ({
    id: 1000 + index,
    title: [
      'Interstellar', 'The Dark Knight', 'Inception', 'Avengers: Endgame',
      'The Shawshank Redemption', 'Pulp Fiction', 'Forrest Gump', 'The Matrix',
      'Goodfellas', 'Fight Club', 'The Silence of the Lambs', "Schindler's List",
      'The Godfather', 'Parasite', 'Joker', 'Oppenheimer', 'Barbie',
      'Dune: Part Two', 'Poor Things', 'The Zone of Interest'
    ][index],
    overview: 'A gripping story that will keep you on the edge of your seat from start to finish. Critically acclaimed and loved by audiences worldwide.',
    backdrop_path: null,
    poster_path: null,
    vote_average: (7 + Math.random() * 2).toFixed(1),
    release_date: `${2019 + Math.floor(index / 5)}-0${(index % 9) + 1}-15`,
    genre_ids: [[28, 878], [18, 80], [35, 10749], [27, 53]][index % 4],
    media_type: 'movie',
    popularity: 1000 - index * 20
  })),

  tvShows: Array.from({ length: 20 }, (_, index) => ({
    id: 2000 + index,
    title: [
      'Breaking Bad', 'Game of Thrones', 'Stranger Things', 'The Crown',
      'Succession', 'The Boys', 'Squid Game', 'Wednesday', 'Ozark',
      'Black Mirror', 'Peaky Blinders', 'The Witcher', 'Bridgerton',
      'Emily in Paris', 'Lupin', 'Dark', 'Money Heist', 'Narcos',
      'Mindhunter', 'House of Cards'
    ][index],
    overview: 'A critically acclaimed series that redefined television storytelling.',
    backdrop_path: null,
    poster_path: null,
    vote_average: (7.5 + Math.random() * 2).toFixed(1),
    first_air_date: `${2016 + Math.floor(index / 5)}-0${(index % 9) + 1}-01`,
    genre_ids: [[18, 80], [10765, 28], [18, 10749], [35, 18]][index % 4],
    media_type: 'tv',
    name: [
      'Breaking Bad', 'Game of Thrones', 'Stranger Things', 'The Crown',
      'Succession', 'The Boys', 'Squid Game', 'Wednesday', 'Ozark',
      'Black Mirror', 'Peaky Blinders', 'The Witcher', 'Bridgerton',
      'Emily in Paris', 'Lupin', 'Dark', 'Money Heist', 'Narcos',
      'Mindhunter', 'House of Cards'
    ][index],
    popularity: 900 - index * 20
  })),

  topRated: Array.from({ length: 20 }, (_, index) => ({
    id: 3000 + index,
    title: [
      '12 Angry Men', 'The Godfather Part II', '2001: A Space Odyssey',
      'Vertigo', 'Rear Window', 'Citizen Kane', 'Casablanca',
      "Singin' in the Rain", 'Tokyo Story', 'City Lights',
      'Metropolis', 'Sunset Boulevard', 'Some Like It Hot',
      'All About Eve', 'Double Indemnity', 'The Third Man',
      'North by Northwest', 'Psycho', 'Bicycle Thieves', 'The Maltese Falcon'
    ][index],
    overview: 'A timeless classic that has stood the test of time.',
    backdrop_path: null,
    poster_path: null,
    vote_average: (8 + Math.random() * 1.5).toFixed(1),
    release_date: `${1950 + index * 3}-06-15`,
    genre_ids: [[18], [80, 18], [878, 18]][index % 3],
    media_type: 'movie',
  })),

  popular: Array.from({ length: 20 }, (_, index) => ({
    id: 4000 + index,
    title: `Movie Title ${index + 1}`,
    overview: 'A new release climbing the charts this week.',
    backdrop_path: null,
    poster_path: null,
    vote_average: (6.5 + Math.random() * 2).toFixed(1),
    release_date: '2024-03-15',
    genre_ids: [[28, 35], [18, 80], [27, 53], [10749, 35]][index % 4],
    media_type: 'movie',
  }))
};
