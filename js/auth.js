/**
 * Authentication & Landing Page Controller
 * Controls landing hero mosaic, FAQ accordion, auth modal state, and Firebase login/signup.
 */

document.addEventListener('DOMContentLoaded', () => {
  initPageLoader();
  initHeroMosaic();
  initFAQ();
  initEmailForm();
  initAuthModal();
  initNavSignin();
  checkAlreadyLoggedIn();
});

// Check Existing Auth Session
async function checkAlreadyLoggedIn() {
  const currentUser = await waitForAuthReady();
  if (currentUser) {
    store.dispatch(AuthActions.setUser(currentUser));
    window.location.href = CONFIG.APP.BROWSE_PAGE;
    return;
  }
  store.dispatch(AuthActions.setLoading(false));
  hidePageLoader();
}

function initPageLoader() {
  // Page loader is rendered directly in HTML and hidden upon auth verification
}

// Render Hero Movie Poster Grid
async function initHeroMosaic() {
  const mosaicContainer = document.getElementById('heroMosaic');
  if (!mosaicContainer) return;

  try {
    const popularMovies = await TMDB.getPopular();
    const gridItems = mosaicContainer.querySelectorAll('.hero-mosaic__item');

    gridItems.forEach((item, index) => {
      const movie = popularMovies[index % popularMovies.length];
      if (!movie) return;

      const imgElement = item.querySelector('img') || document.createElement('img');
      imgElement.alt = movie.title || movie.name || '';

      const posterUrl = TMDB.posterUrl(movie.poster_path, 'w300');
      if (posterUrl) {
        imgElement.src = posterUrl;
        imgElement.onload = () => imgElement.classList.add('loaded');
        if (!item.contains(imgElement)) item.appendChild(imgElement);
      } else {
        const fallbacks = ['#1a1a2e', '#16213e', '#0f3460', '#533483', '#2b2d42'];
        item.style.background = fallbacks[index % fallbacks.length];
      }
    });
  } catch (err) {
    // Gradient background handles graceful degradation
  }
}

// Accordion Listener for FAQs
function initFAQ() {
  const faqItems = document.querySelectorAll('.faq-item');
  faqItems.forEach(item => {
    const questionElement = item.querySelector('.faq-item__question');
    questionElement?.addEventListener('click', () => {
      const isAlreadyOpen = item.classList.contains('open');
      faqItems.forEach(otherItem => otherItem.classList.remove('open'));
      if (!isAlreadyOpen) item.classList.add('open');
    });
  });
}

// Hero Section Email Submission
function initEmailForm() {
  document.querySelectorAll('.email-form').forEach(form => {
    const emailInput = form.querySelector('.email-form__input');
    const submitBtn = form.querySelector('.email-form__btn');

    submitBtn?.addEventListener('click', () => {
      const inputEmail = emailInput?.value?.trim();
      openAuthModal(inputEmail ? 'signup' : 'signin', inputEmail);
    });

    emailInput?.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') submitBtn?.click();
    });
  });
}

// Header Navigation Sign In Button
function initNavSignin() {
  document.querySelectorAll('.btn-landing-signin').forEach(button => {
    button.addEventListener('click', () => openAuthModal('signin'));
  });
}

// Auth Modal Controller State
let currentAuthMode = 'signin';

function initAuthModal() {
  const overlay = document.getElementById('authOverlay');
  const closeButton = document.getElementById('authClose');

  overlay?.addEventListener('click', (e) => {
    if (e.target === overlay) closeAuthModal();
  });

  closeButton?.addEventListener('click', closeAuthModal);

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') closeAuthModal();
  });

  document.getElementById('authForm')?.addEventListener('submit', handleAuthSubmit);
  document.getElementById('btnGoogle')?.addEventListener('click', handleGoogleSignIn);

  document.getElementById('switchToSignup')?.addEventListener('click', (e) => {
    e.preventDefault();
    openAuthModal('signup');
  });

  document.getElementById('switchToSignin')?.addEventListener('click', (e) => {
    e.preventDefault();
    openAuthModal('signin');
  });

  document.getElementById('forgotPassword')?.addEventListener('click', (e) => {
    e.preventDefault();
    openAuthModal('reset');
  });
}

function openAuthModal(mode = 'signin', prefillEmail = '') {
  currentAuthMode = mode;
  const overlay = document.getElementById('authOverlay');
  overlay?.classList.add('open');
  document.body.style.overflow = 'hidden';
  updateAuthModalUI(mode, prefillEmail);
}

function closeAuthModal() {
  const overlay = document.getElementById('authOverlay');
  overlay?.classList.remove('open');
  document.body.style.overflow = '';
  clearAuthErrors();
}

function updateAuthModalUI(mode, prefillEmail = '') {
  const titleEl = document.getElementById('authTitle');
  const nameGroup = document.getElementById('nameGroup');
  const submitBtn = document.getElementById('authSubmitBtn');
  const switchSignup = document.getElementById('authSwitchSignup');
  const switchSignin = document.getElementById('authSwitchSignin');
  const forgotRow = document.getElementById('forgotRow');
  const emailInput = document.getElementById('authEmail');
  const passGroup = document.getElementById('passGroup');
  const confirmGroup = document.getElementById('confirmGroup');

  if (prefillEmail && emailInput) emailInput.value = prefillEmail;

  if (mode === 'signin') {
    if (titleEl) titleEl.textContent = 'Sign In';
    if (nameGroup) nameGroup.style.display = 'none';
    if (confirmGroup) confirmGroup.style.display = 'none';
    if (passGroup) passGroup.style.display = '';
    if (submitBtn) submitBtn.textContent = 'Sign In';
    if (switchSignup) switchSignup.style.display = 'block';
    if (switchSignin) switchSignin.style.display = 'none';
    if (forgotRow) forgotRow.style.display = 'flex';
  } else if (mode === 'signup') {
    if (titleEl) titleEl.textContent = 'Create Account';
    if (nameGroup) nameGroup.style.display = '';
    if (confirmGroup) confirmGroup.style.display = '';
    if (passGroup) passGroup.style.display = '';
    if (submitBtn) submitBtn.textContent = 'Create Account';
    if (switchSignup) switchSignup.style.display = 'none';
    if (switchSignin) switchSignin.style.display = 'block';
    if (forgotRow) forgotRow.style.display = 'none';
  } else if (mode === 'reset') {
    if (titleEl) titleEl.textContent = 'Reset Password';
    if (nameGroup) nameGroup.style.display = 'none';
    if (confirmGroup) confirmGroup.style.display = 'none';
    if (passGroup) passGroup.style.display = 'none';
    if (submitBtn) submitBtn.textContent = 'Send Reset Email';
    if (switchSignup) switchSignup.style.display = 'none';
    if (switchSignin) switchSignin.style.display = 'block';
    if (forgotRow) forgotRow.style.display = 'none';
  }

  clearAuthErrors();
}

// Handle Email / Password Auth Form Submission
async function handleAuthSubmit(event) {
  event.preventDefault();
  clearAuthErrors();

  const email = document.getElementById('authEmail')?.value?.trim();
  const password = document.getElementById('authPassword')?.value;
  const confirmPassword = document.getElementById('authConfirm')?.value;
  const displayName = document.getElementById('authName')?.value?.trim();

  // Field validations
  if (!email) { showAuthError('email', 'Email is required.'); return; }
  if (!/\S+@\S+\.\S+/.test(email)) { showAuthError('email', 'Enter a valid email address.'); return; }

  if (currentAuthMode === 'reset') {
    await handlePasswordReset(email);
    return;
  }

  if (!password) { showAuthError('password', 'Password is required.'); return; }
  if (password.length < 6) { showAuthError('password', 'Password must be at least 6 characters.'); return; }

  if (currentAuthMode === 'signup') {
    if (!displayName) { showAuthError('name', 'Please enter your name.'); return; }
    if (!confirmPassword) { showAuthError('confirm', 'Please confirm your password.'); return; }
    if (password !== confirmPassword) { showAuthError('confirm', 'Passwords do not match.'); return; }
  }

  setAuthLoading(true);
  try {
    let credential;
    if (currentAuthMode === 'signin') {
      credential = await signInWithEmail(email, password);
    } else {
      credential = await signUpWithEmail(email, password, displayName);
    }

    store.dispatch(AuthActions.setUser(credential.user));
    showToast(`Welcome${displayName ? ', ' + displayName : ''}! 🎬`, 'success');
    setTimeout(() => { window.location.href = CONFIG.APP.BROWSE_PAGE; }, 500);
  } catch (err) {
    const errorMsg = getAuthErrorMessage(err.code);
    showAuthError('general', errorMsg);
  } finally {
    setAuthLoading(false);
  }
}

// Handle Google Provider Sign-in
async function handleGoogleSignIn() {
  setAuthLoading(true);
  try {
    const credential = await signInWithGoogle();
    store.dispatch(AuthActions.setUser(credential.user));
    showToast(`Welcome, ${credential.user.displayName || 'back'}! 🎬`, 'success');
    setTimeout(() => { window.location.href = CONFIG.APP.BROWSE_PAGE; }, 500);
  } catch (err) {
    if (err.code !== 'auth/popup-closed-by-user') {
      showAuthError('general', getAuthErrorMessage(err.code));
    }
  } finally {
    setAuthLoading(false);
  }
}

// Password Reset Action
async function handlePasswordReset(email) {
  setAuthLoading(true);
  try {
    await sendPasswordReset(email);
    showToast('Password reset email sent! Check your inbox.', 'success');
    closeAuthModal();
  } catch (err) {
    showAuthError('general', getAuthErrorMessage(err.code));
  } finally {
    setAuthLoading(false);
  }
}

// Form UI Error Handlers
function showAuthError(field, message) {
  const errorElement = document.getElementById(`error-${field}`);
  const inputElement = document.getElementById(
    field === 'general' ? 'authGeneralError' : `auth${field.charAt(0).toUpperCase() + field.slice(1)}`
  );
  if (errorElement) {
    errorElement.textContent = message;
    errorElement.classList.add('visible');
  }
  if (inputElement) inputElement.classList.add('error');

  if (field === 'general') {
    const generalElement = document.getElementById('authGeneralError');
    if (generalElement) {
      generalElement.textContent = message;
      generalElement.style.display = 'block';
    }
  }
}

function clearAuthErrors() {
  document.querySelectorAll('.form-error').forEach(element => {
    element.classList.remove('visible');
    element.textContent = '';
  });
  document.querySelectorAll('.form-input').forEach(element => element.classList.remove('error'));
  const generalElement = document.getElementById('authGeneralError');
  if (generalElement) generalElement.style.display = 'none';
}

function setAuthLoading(isLoading) {
  const submitButton = document.getElementById('authSubmitBtn');
  const googleButton = document.getElementById('btnGoogle');
  if (submitButton) {
    submitButton.disabled = isLoading;
    submitButton.innerHTML = isLoading
      ? '<span class="spinner spinner-sm"></span>'
      : (currentAuthMode === 'signup' ? 'Create Account' : currentAuthMode === 'reset' ? 'Send Reset Email' : 'Sign In');
  }
  if (googleButton) googleButton.disabled = isLoading;
}
