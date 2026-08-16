/**
 * Redux Action Creator Dispatchers
 */

// Authentication Actions
const AuthActions = {
  setUser: (user) => ({
    type: ACTION_TYPES.SET_USER,
    payload: user
      ? { uid: user.uid, email: user.email, displayName: user.displayName, photoURL: user.photoURL }
      : null
  }),

  setLoading: (isLoading) => ({
    type: ACTION_TYPES.SET_AUTH_LOADING,
    payload: isLoading
  }),

  setError: (errorMessage) => ({
    type: ACTION_TYPES.SET_AUTH_ERROR,
    payload: errorMessage
  }),

  signOut: () => ({
    type: ACTION_TYPES.SIGN_OUT
  }),
};

// Media & Movie Actions
const MovieActions = {
  setMovies: (categoryKey, movies) => ({
    type: ACTION_TYPES.SET_MOVIES,
    payload: { key: categoryKey, movies }
  }),

  setLoading: (categoryKey, isLoading) => ({
    type: ACTION_TYPES.SET_MOVIE_LOADING,
    payload: { key: categoryKey, value: isLoading }
  }),

  setCurrentMovie: (movie) => ({
    type: ACTION_TYPES.SET_CURRENT_MOVIE,
    payload: movie
  }),

  setHeroMovie: (movie) => ({
    type: ACTION_TYPES.SET_HERO_MOVIE,
    payload: movie
  }),

  setAIPicks: (movies) => ({
    type: ACTION_TYPES.SET_AI_PICKS,
    payload: movies
  }),

  setSearchResults: (results) => ({
    type: ACTION_TYPES.SET_SEARCH_RESULTS,
    payload: results
  }),

  addToMyList: (movie) => ({
    type: ACTION_TYPES.ADD_TO_MY_LIST,
    payload: movie
  }),

  removeFromList: (movieId) => ({
    type: ACTION_TYPES.REMOVE_FROM_LIST,
    payload: movieId
  }),

  loadMyList: (list) => ({
    type: ACTION_TYPES.LOAD_MY_LIST,
    payload: list
  }),

  addToHistory: (movie) => ({
    type: ACTION_TYPES.ADD_TO_HISTORY,
    payload: movie
  }),
};

// UI State Actions
const UIActions = {
  setSearchOpen: (isOpen) => ({
    type: ACTION_TYPES.SET_SEARCH_OPEN,
    payload: isOpen
  }),

  setSearchQuery: (query) => ({
    type: ACTION_TYPES.SET_SEARCH_QUERY,
    payload: query
  }),

  setModalOpen: (isOpen) => ({
    type: ACTION_TYPES.SET_MODAL_OPEN,
    payload: isOpen
  }),

  showNotification: (message, type = 'info') => ({
    type: ACTION_TYPES.SET_NOTIFICATION,
    payload: { msg: message, type, id: Date.now() }
  }),
};
