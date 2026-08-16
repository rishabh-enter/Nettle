/**
 * Helper Utility Functions
 * Formatting helpers, DOM utilities, Storage accessors, and Toast notifications.
 */

// Format runtime minutes into readable string ("1h 45m")
function formatRuntime(totalMinutes) {
  if (!totalMinutes) return 'N/A';
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  if (hours === 0) return `${minutes}m`;
  if (minutes === 0) return `${hours}h`;
  return `${hours}h ${minutes}m`;
}

// Extract release year from date string
function formatYear(dateString) {
  if (!dateString) return '';
  return dateString.substring(0, 4);
}

// Format date into full string (e.g. "May 12, 2023")
function formatFullDate(dateString) {
  if (!dateString) return '';
  const parsedDate = new Date(dateString);
  return parsedDate.toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' });
}

// Truncate text string with ellipsis
function truncate(text, maxLength = 150) {
  if (!text) return '';
  if (text.length <= maxLength) return text;
  return text.substring(0, maxLength).replace(/\s+\S*$/, '') + '…';
}

// Generate initials from full display name
function getInitials(name) {
  if (!name) return '?';
  return name.split(' ').map(part => part[0]).join('').toUpperCase().slice(0, 2);
}

// Generate consistent match score percentage based on movie ID
function getMatchPercent(movieId) {
  const seed = Math.abs((movieId * 2654435761) >>> 0) % 100;
  return Math.max(65, Math.min(99, 65 + (seed % 35)));
}

// Random helpers
function randomPick(array) {
  return array[Math.floor(Math.random() * array.length)];
}

function shuffle(array) {
  const items = [...array];
  for (let i = items.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [items[i], items[j]] = [items[j], items[i]];
  }
  return items;
}

// DOM Selector Wrappers
const $ = (selector, context = document) => context.querySelector(selector);
const $$ = (selector, context = document) => [...context.querySelectorAll(selector)];

function el(tagName, attributes = {}, content = '') {
  const element = document.createElement(tagName);
  Object.entries(attributes).forEach(([attrKey, attrVal]) => {
    if (attrKey === 'class') element.className = attrVal;
    else if (attrKey === 'html') element.innerHTML = attrVal;
    else if (attrKey === 'text') element.textContent = attrVal;
    else if (attrKey.startsWith('data-')) element.dataset[attrKey.slice(5)] = attrVal;
    else element.setAttribute(attrKey, attrVal);
  });
  if (typeof content === 'string' && content && !attributes.html && !attributes.text) {
    element.textContent = content;
  }
  return element;
}

// Rate Limiting Utilities
function debounce(func, wait = 300) {
  let timeoutId;
  return (...args) => {
    clearTimeout(timeoutId);
    timeoutId = setTimeout(() => func(...args), wait);
  };
}

function throttle(func, wait = 100) {
  let lastExecTime = 0;
  return (...args) => {
    const currentTime = Date.now();
    if (currentTime - lastExecTime >= wait) {
      lastExecTime = currentTime;
      func(...args);
    }
  };
}

// LocalStorage Helper Wrapper
const LS = {
  get: (key, fallbackValue = null) => {
    try {
      const stored = localStorage.getItem(key);
      return stored !== null ? JSON.parse(stored) : fallbackValue;
    } catch {
      return fallbackValue;
    }
  },
  set: (key, value) => {
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch {}
  },
  remove: (key) => {
    try {
      localStorage.removeItem(key);
    } catch {}
  }
};

// Toast Notifications System
function showToast(message, type = 'info', duration = 3000) {
  let container = document.getElementById('toast-container');
  if (!container) {
    container = document.createElement('div');
    container.id = 'toast-container';
    document.body.appendChild(container);
  }

  const toast = document.createElement('div');
  toast.className = `toast toast--${type}`;

  const iconMap = { success: '✓', error: '✕', info: 'ℹ' };
  toast.innerHTML = `<span>${iconMap[type] || 'ℹ'}</span><span>${message}</span>`;
  container.appendChild(toast);

  setTimeout(() => {
    toast.style.animation = 'toast-out 0.3s ease forwards';
    setTimeout(() => toast.remove(), 300);
  }, duration);
}

// Image Loader with Fallback handling
function loadImage(imgElement, sourceUrl, fallbackUrl = '') {
  if (!sourceUrl) {
    if (fallbackUrl) imgElement.src = fallbackUrl;
    return;
  }
  imgElement.src = sourceUrl;
  imgElement.onload = () => imgElement.classList.add('loaded');
  imgElement.onerror = () => {
    if (fallbackUrl) {
      imgElement.src = fallbackUrl;
    } else {
      imgElement.closest('.movie-card, .similar-card')?.classList.add('no-image');
    }
  };
}

// Asynchronous condition polling helper
function waitFor(conditionFn, pollInterval = 50, timeoutMs = 5000) {
  return new Promise((resolve, reject) => {
    const startTime = Date.now();
    const intervalId = setInterval(() => {
      const result = conditionFn();
      if (result) {
        clearInterval(intervalId);
        resolve(result);
      } else if (Date.now() - startTime > timeoutMs) {
        clearInterval(intervalId);
        reject(new Error('Wait condition timed out'));
      }
    }, pollInterval);
  });
}

// TMDB Genre Dictionary Map
const GENRE_MAP = {
  28: 'Action', 12: 'Adventure', 16: 'Animation', 35: 'Comedy',
  80: 'Crime', 99: 'Documentary', 18: 'Drama', 10751: 'Family',
  14: 'Fantasy', 36: 'History', 27: 'Horror', 10402: 'Music',
  9648: 'Mystery', 10749: 'Romance', 878: 'Sci-Fi', 10770: 'TV Movie',
  53: 'Thriller', 10752: 'War', 37: 'Western',
  10759: 'Action & Adventure', 10762: 'Kids', 10763: 'News',
  10764: 'Reality', 10765: 'Sci-Fi & Fantasy', 10766: 'Soap',
  10767: 'Talk', 10768: 'War & Politics'
};

function getGenreNames(genreIds = [], maxCount = 3) {
  return genreIds.slice(0, maxCount).map(id => GENRE_MAP[id]).filter(Boolean);
}

// Page Loader Dismissal
function hidePageLoader() {
  const loader = document.getElementById('page-loader');
  if (loader) {
    loader.classList.add('fade-out');
    setTimeout(() => loader.remove(), 400);
  }
}
