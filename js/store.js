/**
 * Redux State Store
 * Centralized state management using Redux (loaded via CDN as window.Redux).
 */

// Action Type Constants
const ACTION_TYPES = {
  // Authentication State
  SET_USER: 'SET_USER',
  SET_AUTH_LOADING: 'SET_AUTH_LOADING',
  SET_AUTH_ERROR: 'SET_AUTH_ERROR',
  SIGN_OUT: 'SIGN_OUT',

  // Movies & Media Catalog
  SET_MOVIES: 'SET_MOVIES',
  SET_MOVIE_LOADING: 'SET_MOVIE_LOADING',
  SET_CURRENT_MOVIE: 'SET_CURRENT_MOVIE',
  SET_HERO_MOVIE: 'SET_HERO_MOVIE',
  SET_AI_PICKS: 'SET_AI_PICKS',
  SET_SEARCH_RESULTS: 'SET_SEARCH_RESULTS',
  ADD_TO_MY_LIST: 'ADD_TO_MY_LIST',
  REMOVE_FROM_LIST: 'REMOVE_FROM_LIST',
  LOAD_MY_LIST: 'LOAD_MY_LIST',
  ADD_TO_HISTORY: 'ADD_TO_HISTORY',

  // User Interface State
  SET_SEARCH_OPEN: 'SET_SEARCH_OPEN',
  SET_SEARCH_QUERY: 'SET_SEARCH_QUERY',
  SET_MODAL_OPEN: 'SET_MODAL_OPEN',
  SET_NOTIFICATION: 'SET_NOTIFICATION',
};

// Initial States
const initialAuthState = {
  user: null,
  loading: true,
  error: null,
};

const initialMoviesState = {
  rows: {},
  loading: {},
  currentMovie: null,
  heroMovie: null,
  aiPicks: [],
  searchResults: [],
  myList: [],
  watchHistory: [],
};

const initialUIState = {
  searchOpen: false,
  searchQuery: '',
  modalOpen: false,
  notification: null,
};

// Reducers
function authReducer(state = initialAuthState, action) {
  switch (action.type) {
    case ACTION_TYPES.SET_USER:
      return { ...state, user: action.payload, loading: false, error: null };
    case ACTION_TYPES.SET_AUTH_LOADING:
      return { ...state, loading: action.payload };
    case ACTION_TYPES.SET_AUTH_ERROR:
      return { ...state, error: action.payload, loading: false };
    case ACTION_TYPES.SIGN_OUT:
      return { user: null, loading: false, error: null };
    default:
      return state;
  }
}

function moviesReducer(state = initialMoviesState, action) {
  switch (action.type) {
    case ACTION_TYPES.SET_MOVIES:
      return {
        ...state,
        rows: { ...state.rows, [action.payload.key]: action.payload.movies },
        loading: { ...state.loading, [action.payload.key]: false }
      };
    case ACTION_TYPES.SET_MOVIE_LOADING:
      return {
        ...state,
        loading: { ...state.loading, [action.payload.key]: action.payload.value }
      };
    case ACTION_TYPES.SET_CURRENT_MOVIE:
      return { ...state, currentMovie: action.payload };
    case ACTION_TYPES.SET_HERO_MOVIE:
      return { ...state, heroMovie: action.payload };
    case ACTION_TYPES.SET_AI_PICKS:
      return { ...state, aiPicks: action.payload };
    case ACTION_TYPES.SET_SEARCH_RESULTS:
      return { ...state, searchResults: action.payload };
    case ACTION_TYPES.ADD_TO_MY_LIST:
      if (state.myList.some(movie => movie.id === action.payload.id)) return state;
      return { ...state, myList: [action.payload, ...state.myList] };
    case ACTION_TYPES.REMOVE_FROM_LIST:
      return { ...state, myList: state.myList.filter(movie => movie.id !== action.payload) };
    case ACTION_TYPES.LOAD_MY_LIST:
      return { ...state, myList: action.payload };
    case ACTION_TYPES.ADD_TO_HISTORY:
      const updatedHistory = state.watchHistory.filter(movie => movie.id !== action.payload.id);
      return { ...state, watchHistory: [action.payload, ...updatedHistory].slice(0, 20) };
    default:
      return state;
  }
}

function uiReducer(state = initialUIState, action) {
  switch (action.type) {
    case ACTION_TYPES.SET_SEARCH_OPEN:
      return { ...state, searchOpen: action.payload };
    case ACTION_TYPES.SET_SEARCH_QUERY:
      return { ...state, searchQuery: action.payload };
    case ACTION_TYPES.SET_MODAL_OPEN:
      return { ...state, modalOpen: action.payload };
    case ACTION_TYPES.SET_NOTIFICATION:
      return { ...state, notification: action.payload };
    default:
      return state;
  }
}

// Store Initialization
const { createStore, combineReducers } = Redux;

const rootReducer = combineReducers({
  auth: authReducer,
  movies: moviesReducer,
  ui: uiReducer,
});

const store = createStore(rootReducer);
