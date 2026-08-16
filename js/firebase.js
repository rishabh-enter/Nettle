/**
 * Firebase Authentication Controller
 * Wraps Firebase v10 SDK compat services for auth initialization & operations.
 */

let firebaseApp = null;
let firebaseAuth = null;

// Initialize Firebase App instance
function initFirebase() {
  try {
    if (!firebase?.apps?.length) {
      firebaseApp = firebase.initializeApp(CONFIG.FIREBASE);
    } else {
      firebaseApp = firebase.app();
    }
    firebaseAuth = firebase.auth();
    return true;
  } catch (err) {
    console.error('Firebase initialization error:', err.message);
    return false;
  }
}

// Global Auth State Observer Listener
function onAuthStateChanged(callbackFn) {
  if (!firebaseAuth) {
    callbackFn(null);
    return;
  }
  return firebaseAuth.onAuthStateChanged(callbackFn);
}

// Sign In via Email & Password
async function signInWithEmail(email, password) {
  if (!firebaseAuth) {
    throw new Error('Firebase instance not initialized. Verify API keys in config.js');
  }
  return await firebaseAuth.signInWithEmailAndPassword(email, password);
}

// Create Account via Email & Password
async function signUpWithEmail(email, password, displayName) {
  if (!firebaseAuth) {
    throw new Error('Firebase instance not initialized. Verify API keys in config.js');
  }
  const userCredential = await firebaseAuth.createUserWithEmailAndPassword(email, password);
  if (displayName && userCredential.user) {
    await userCredential.user.updateProfile({ displayName });
  }
  return userCredential;
}

// OAuth Google Sign In
async function signInWithGoogle() {
  if (!firebaseAuth) {
    throw new Error('Firebase instance not initialized. Verify API keys in config.js');
  }
  const googleProvider = new firebase.auth.GoogleAuthProvider();
  googleProvider.setCustomParameters({ prompt: 'select_account' });
  return await firebaseAuth.signInWithPopup(googleProvider);
}

// User Sign Out
async function signOut() {
  if (!firebaseAuth) return;
  await firebaseAuth.signOut();
}

// Dispatch Password Reset Link
async function sendPasswordReset(email) {
  if (!firebaseAuth) {
    throw new Error('Firebase instance not initialized');
  }
  await firebaseAuth.sendPasswordResetEmail(email);
}

// Map Firebase Error Codes to User-Friendly Messaging
function getAuthErrorMessage(errorCode) {
  const errorMap = {
    'auth/invalid-email': "Please enter a valid email address.",
    'auth/user-not-found': "We couldn't find an account matching that email address.",
    'auth/wrong-password': "Incorrect password entered. Please double-check and try again.",
    'auth/email-already-in-use': "An account registered with this email already exists.",
    'auth/weak-password': "Your password should be at least 6 characters in length.",
    'auth/too-many-requests': "Too many login attempts. Please wait a moment before trying again.",
    'auth/network-request-failed': "Network connection lost. Please check your internet and try again.",
    'auth/popup-closed-by-user': "Sign-in popup window was closed before completion.",
    'auth/cancelled-popup-request': "Sign-in request was cancelled.",
    'auth/operation-not-allowed': "This authentication method is disabled in your Firebase console.",
    'auth/api-key-not-valid': "Invalid Firebase API key in config.js.",
    'auth/invalid-api-key': "Invalid Firebase API key in config.js.",
    'auth/configuration-not-found': "Firebase project configuration missing in config.js.",
  };
  return errorMap[errorCode] || `Authentication error: ${errorCode}`;
}

// Promise resolver waiting for initial auth resolution
function waitForAuthReady() {
  return new Promise((resolve) => {
    if (!firebaseAuth) {
      resolve(null);
      return;
    }
    const unsubscribe = firebaseAuth.onAuthStateChanged((user) => {
      unsubscribe();
      resolve(user);
    });
  });
}

// Auto-run init on module execution
initFirebase();
