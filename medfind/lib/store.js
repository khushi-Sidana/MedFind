'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { LOCATIONS, CATEGORIES, MEDICINES } = require('./catalog');

const STATE_KEY = 'medfind_state_v3';

function createInitialState() {
  return {
    version: 3,
    jwtSecret: null,
    locations: structuredClone(LOCATIONS),
    categories: [...CATEGORIES],
    medicines: structuredClone(MEDICINES),
    users: [],
    sessions: [],
    pharmacies: [],
    listings: [],
    stockHistory: [],
    reviews: []
  };
}

/**
 * In-memory adapter (used by automated tests).
 */
function createMemoryAdapter() {
  let state = createInitialState();
  return {
    name: 'memory',
    async load() {
      return structuredClone(state);
    },
    async save(nextState) {
      state = structuredClone(nextState);
    }
  };
}

/**
 * Local JSON file adapter (used for local dev / preview via `npm start`).
 */
function createFileAdapter(filePath) {
  const resolved = path.resolve(filePath);
  return {
    name: 'file',
    async load() {
      try {
        if (!fs.existsSync(resolved)) {
          const initial = createInitialState();
          fs.mkdirSync(path.dirname(resolved), { recursive: true });
          fs.writeFileSync(resolved, JSON.stringify(initial, null, 2), 'utf8');
          return initial;
        }
        const raw = fs.readFileSync(resolved, 'utf8');
        const parsed = JSON.parse(raw);
        return normalizeState(parsed);
      } catch {
        return createInitialState();
      }
    },
    async save(nextState) {
      fs.mkdirSync(path.dirname(resolved), { recursive: true });
      const tmp = `${resolved}.tmp`;
      fs.writeFileSync(tmp, JSON.stringify(nextState, null, 2), 'utf8');
      fs.renameSync(tmp, resolved);
    }
  };
}

/**
 * Netlify Blobs adapter (durable, strongly consistent cloud storage on Netlify).
 */
function createNetlifyBlobsAdapter(getStoreFn, storeName = 'medfind') {
  const store = getStoreFn({ name: storeName, consistency: 'strong' });
  return {
    name: 'netlify-blobs',
    async load() {
      const data = await store.get(STATE_KEY, { type: 'json' });
      if (!data) {
        const initial = createInitialState();
        await store.setJSON(STATE_KEY, initial);
        return initial;
      }
      return normalizeState(data);
    },
    async save(nextState) {
      await store.setJSON(STATE_KEY, nextState);
    }
  };
}

function normalizeState(parsed) {
  const base = createInitialState();
  if (!parsed || typeof parsed !== 'object') return base;
  return {
    version: 3,
    jwtSecret: parsed.jwtSecret || null,
    locations: Array.isArray(parsed.locations) && parsed.locations.length ? parsed.locations : base.locations,
    categories: Array.isArray(parsed.categories) && parsed.categories.length ? parsed.categories : base.categories,
    medicines: Array.isArray(parsed.medicines) && parsed.medicines.length ? parsed.medicines : base.medicines,
    users: Array.isArray(parsed.users) ? parsed.users : [],
    sessions: Array.isArray(parsed.sessions) ? parsed.sessions : [],
    pharmacies: Array.isArray(parsed.pharmacies) ? parsed.pharmacies : [],
    listings: Array.isArray(parsed.listings) ? parsed.listings : [],
    stockHistory: Array.isArray(parsed.stockHistory) ? parsed.stockHistory : [],
    reviews: Array.isArray(parsed.reviews) ? parsed.reviews : []
  };
}

module.exports = {
  createInitialState,
  createMemoryAdapter,
  createFileAdapter,
  createNetlifyBlobsAdapter
};
