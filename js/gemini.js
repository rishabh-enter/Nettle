/**
 * Google Gemini AI Integration Service
 * Powers AI recommendations, user-specific picks, and mood-based media search.
 */

const GEMINI = {
  // Execute Gemini Generate Content API Request
  async _generate(promptText) {
    const apiKey = CONFIG.GEMINI.API_KEY;
    if (!apiKey || apiKey === 'YOUR_GEMINI_API_KEY') {
      console.warn('Gemini API key not configured. Falling back to default recommendations.');
      return null;
    }

    const endpointUrl = `${CONFIG.GEMINI.BASE_URL}${CONFIG.GEMINI.MODEL}:generateContent?key=${apiKey}`;

    try {
      const response = await fetch(endpointUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{
            parts: [{ text: promptText }]
          }],
          generationConfig: {
            temperature: 0.8,
            topK: 40,
            topP: 0.95,
            maxOutputTokens: 1024,
          },
          safetySettings: [
            { category: 'HARM_CATEGORY_HARASSMENT', threshold: 'BLOCK_NONE' },
            { category: 'HARM_CATEGORY_HATE_SPEECH', threshold: 'BLOCK_NONE' },
          ]
        })
      });

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(errorData.error?.message || `HTTP ${response.status}`);
      }

      const responseData = await response.json();
      return responseData.candidates?.[0]?.content?.parts?.[0]?.text || null;
    } catch (err) {
      console.error('Gemini API request failed:', err.message);
      return null;
    }
  },

  // Parse JSON payloads from AI response text
  _parseJSON(responseText) {
    if (!responseText) return null;
    try {
      const jsonMatch = responseText.match(/\[[\s\S]*\]|\{[\s\S]*\}/);
      if (jsonMatch) return JSON.parse(jsonMatch[0]);
    } catch {}
    return null;
  },

  // User History Based Recommendations
  async getPersonalizedPicks(watchHistory = [], myList = []) {
    const watchedTitles = [...watchHistory, ...myList]
      .map(item => item.title || item.name)
      .filter(Boolean)
      .slice(0, 10);

    if (watchedTitles.length === 0) return null;

    const prompt = `You are a Nettle recommendation engine.

Based on this user's watch history: ${watchedTitles.join(', ')}

Recommend exactly 10 movies or TV shows they would love.
Return ONLY a valid JSON array in this exact format, no other text:
[
  {"title": "Movie Name", "year": 2020, "reason": "Short reason why they'll love it", "type": "movie"},
  ...
]

Rules:
- Mix movies and TV shows
- Include popular and well-known titles
- Reason should be 5-10 words
- Return exactly 10 items`;

    const rawResponse = await this._generate(prompt);
    return this._parseJSON(rawResponse);
  },

  // Mood / Natural Language Query Recommendations
  async getMoodRecommendations(userMoodQuery) {
    const prompt = `You are a Nettle recommendation engine.

The user says: "${userMoodQuery}"

Based on their mood/request, recommend exactly 8 movies or TV shows.
Return ONLY a valid JSON array, no other text:
[
  {"title": "Movie Name", "year": 2021, "reason": "Why this fits their mood", "type": "movie"},
  ...
]

Return exactly 8 items. Include well-known titles that are easy to find.`;

    const rawResponse = await this._generate(prompt);
    return this._parseJSON(rawResponse);
  },

  // Generate Insight Note for Movie
  async getMovieInsight(movieTitle, userHistory = []) {
    const context = userHistory.length > 0
      ? `The user has watched: ${userHistory.slice(0, 5).join(', ')}.`
      : 'Based on general appeal.';

    const prompt = `${context}
Write ONE short sentence (max 12 words) explaining why a Nettle user would enjoy "${movieTitle}".
Be specific and engaging. No quotes around the response.`;

    const rawResponse = await this._generate(prompt);
    return rawResponse?.trim().replace(/^["']|["']$/g, '') || null;
  },

  // Resolve AI Suggestions via TMDB Search
  async fetchAIPicks(watchHistory, myList) {
    try {
      const picks = await this.getPersonalizedPicks(watchHistory, myList);
      if (!picks || picks.length === 0) return null;

      const resolvedItems = await Promise.allSettled(
        picks.map(async (pick) => {
          const match = await TMDB.searchByTitle(pick.title);
          if (match) {
            return { ...TMDB.normalize(match), _aiReason: pick.reason };
          }
          return null;
        })
      );

      return resolvedItems
        .filter(res => res.status === 'fulfilled' && res.value)
        .map(res => res.value)
        .slice(0, 10);
    } catch (err) {
      console.error('Failed to resolve AI Picks via TMDB:', err.message);
      return null;
    }
  },

  // Resolve Mood Search Results via TMDB
  async fetchMoodResults(moodQuery) {
    try {
      const picks = await this.getMoodRecommendations(moodQuery);
      if (!picks) return null;

      const resolvedItems = await Promise.allSettled(
        picks.map(async (pick) => {
          const match = await TMDB.searchByTitle(pick.title);
          if (match) {
            return { ...TMDB.normalize(match), _aiReason: pick.reason };
          }
          return null;
        })
      );

      return resolvedItems
        .filter(res => res.status === 'fulfilled' && res.value)
        .map(res => res.value);
    } catch (err) {
      console.error('Failed to resolve Mood Search via TMDB:', err.message);
      return null;
    }
  }
};
