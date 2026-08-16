# Nettle

A Netflix clone I built to practice frontend work without leaning on a framework — no React, no build tools, just HTML/CSS/JS, Redux for state, Firebase for auth, and live data from TMDB. I also threw in Gemini for AI recommendations because I wanted to see if I could make the "recommended for you" row actually mean something instead of just showing random popular titles.

It's not affiliated with Netflix obviously, just inspired by the look and feel. No actual movies are hosted or streamed — clicking play gives you the official trailer from YouTube (via TMDB), not the full film.

## Table of Contents

- [What it does](#what-it-does)
- [Stack](#stack)
- [File layout](#file-layout)
- [Running it locally](#running-it-locally)
- [How the AI recommendations work](#how-the-ai-recommendations-work)
- [Things that are missing / half-baked](#things-that-are-missing--half-baked)
- [Why I built it this way](#why-i-built-it-this-way)
- [Credits](#credits)

## What it does

**Landing & auth**
- Landing page with the hero image grid and the FAQ dropdown thing Netflix has
- Sign up / log in with email+password or Google, all through Firebase
- Password reset flow, with actual readable error messages instead of Firebase's raw error codes

**Browsing**
- Home page with rows of movies/shows pulled live from TMDB (trending, top rated, popular, TV, etc.)
- Search that hits TMDB's multi-search endpoint
- Add stuff to "My List" — saves to localStorage so it persists between visits
- A "Continue Watching" row built from your actual watch history
- Click a movie and get a modal with the overview, rating, genres

**Watch page**
- Plays the trailer on a YouTube embed, falls back to a details view if no trailer exists
- "More Like This" row underneath, pulled from TMDB's similar-titles endpoint

**AI recommendations (Gemini)**
- If you've watched a few things, it asks Gemini for recommendations based on your history, then looks each suggestion up on TMDB so it's not just made-up titles — it's real posters and real data
- Mood search — type something like "something like Inception but funnier" and it tries to find matches
- One-line "why you'd like this" blurb generated per title

**Fallback behavior**
- If the TMDB or Gemini keys aren't set, it doesn't just break — it falls back to a small hardcoded demo list so you can still click around and see the UI working

## Stack

| Part | What I used |
|---|---|
| Markup | Plain HTML5 |
| Styling | Hand-written CSS, no framework |
| Logic | Vanilla JS, no build step |
| State | Redux (loaded from a CDN) |
| Auth | Firebase Authentication (email/password + Google) |
| Movie data | TMDB API |
| AI | Gemini 1.5 Flash |

No npm, no bundler — you can literally just open the HTML file in a browser.

## File layout

```
index.html       -> landing page / sign in
browse.html       -> the main home page after login
watch.html         -> plays the trailer
config.js           -> API keys live here

css/
  global.css        -> variables, resets, base stuff
  auth.css           -> landing + login modal
  components.css      -> shared bits (cards, navbar)
  browse.css            -> home page layout
  player.css             -> watch page

js/
  store.js       -> redux store + reducers
  actions.js       -> action creators
  utils.js           -> random helpers (toast messages, localStorage wrapper)
  firebase.js           -> auth logic
  tmdb.js                -> movie data fetching + the fallback demo dataset
  gemini.js                -> AI recommendation logic
  auth.js                    -> landing page / login modal behavior
  browse.js                    -> home page logic
  player.js                       -> watch page logic
```

## Running it locally

**1. Clone it**
```bash
git clone https://github.com/<your-username>/nettle-netflix-clone.git
cd nettle-netflix-clone
```

**2. Get your API keys**

| Service | Where to get it | Free tier? |
|---|---|---|
| Firebase | firebase.google.com → create project → enable Email/Password + Google sign-in | Yes |
| TMDB | themoviedb.org/settings/api | Yes |
| Gemini | Google AI Studio (aistudio.google.com/apikey) | Yes |

**3. Drop them into `config.js`**
```js
const CONFIG = {
  FIREBASE: { ... },
  TMDB: { API_KEY: "..." },
  GEMINI: { API_KEY: "..." },
};
```

**4. Open it**

Either open `index.html` directly, or run a quick local server if you hit CORS issues:
```bash
python3 -m http.server 8000
```

> **Note to self (and you, if you're cloning this):** don't push real API keys to a public repo. Firebase's web config isn't really a secret since it's locked down by security rules on their end, but the TMDB and especially the Gemini key are basically free-to-use if someone finds them in your commit history. I should've gitignored `config.js` from the start — probably going to swap this for a `config.example.js` + real `config.js`-in-gitignore setup at some point.

## How the AI recommendations work

1. `browse.js` checks if you have watch history or a saved list.
2. If you do, `gemini.js` builds a prompt out of your watched titles and asks Gemini for 10 recommendations back as JSON.
3. Each title Gemini suggests gets looked up on TMDB, so what actually renders is real poster art and real data — Gemini just decides *what* to suggest, TMDB fills in the details.
4. Same flow for mood search, just with your typed query instead of watch history.

## Things that are missing / half-baked

- No actual video streaming, only trailers — this was never meant to host content
- Watch history and My List live in localStorage, not tied to your Firebase account, so if you switch browsers you lose it. Firebase here is just for login, not data storage
- No subscription/plan selection screen
- Would like to eventually move the saved list stuff into Firestore so it actually syncs per-account
- Profile switching (like Netflix's multi-profile thing) isn't there

