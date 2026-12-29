'use strict';

const {
  AUTH_COOKIE_NAME,
  hashPassword,
  verifyPassword,
  signJwt,
  verifyJwt,
  parseCookies,
  buildAuthCookie,
  clearAuthCookie,
  csvCell,
  generateId,
  randomSecretHex
} = require('./security');

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const VALID_STATUSES = new Set(['in_stock', 'low_stock', 'out_of_stock']);

class ApiError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

function jsonResponse(data, status = 200, extraHeaders = {}) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
      'X-Content-Type-Options': 'nosniff',
      ...extraHeaders
    }
  });
}

function textResponse(body, contentType = 'text/plain; charset=utf-8', status = 200, extraHeaders = {}) {
  return new Response(body, {
    status,
    headers: {
      'Content-Type': contentType,
      'Cache-Control': 'no-store',
      'X-Content-Type-Options': 'nosniff',
      ...extraHeaders
    }
  });
}

function reqStr(value, field, { required = false, min = 0, max = 500 } = {}) {
  if (value === undefined || value === null) {
    if (required) throw new ApiError(400, `${field} is required`);
    return '';
  }
  const s = String(value).trim();
  if (required && !s) throw new ApiError(400, `${field} is required`);
  if (min > 0 && s.length < min) throw new ApiError(400, `${field} must be at least ${min} characters`);
  if (s.length > max) throw new ApiError(400, `${field} must be at most ${max} characters`);
  return s;
}

function reqEmail(value) {
  const email = reqStr(value, 'Email', { required: true, max: 254 }).toLowerCase();
  if (!EMAIL_RE.test(email)) throw new ApiError(400, 'Please enter a valid email address');
  return email;
}

function reqPassword(value, field = 'Password', min = 8) {
  if (typeof value !== 'string' || value.length < min) {
    throw new ApiError(400, `${field} must be at least ${min} characters`);
  }
  if (value.length > 128) throw new ApiError(400, `${field} must be at most 128 characters`);
  return value;
}

function reqNum(value, field, { required = false, min = -Infinity, max = Infinity, integer = false } = {}) {
  if (value === undefined || value === null || value === '') {
    if (required) throw new ApiError(400, `${field} is required`);
    return null;
  }
  const n = Number(value);
  if (!Number.isFinite(n)) throw new ApiError(400, `${field} must be a valid number`);
  if (integer && !Number.isInteger(n)) throw new ApiError(400, `${field} must be a whole number`);
  if (n < min || n > max) throw new ApiError(400, `${field} is out of valid range`);
  return n;
}

function asBool(value, fallback = false) {
  if (value === undefined || value === null) return fallback;
  if (typeof value === 'boolean') return value;
  const s = String(value).trim().toLowerCase();
  if (['1', 'true', 'yes', 'on'].includes(s)) return true;
  if (['0', 'false', 'no', 'off'].includes(s)) return false;
  return fallback;
}

function asDateOpt(value) {
  const s = reqStr(value, 'Expiry date', { max: 20 });
  if (!s) return null;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s) || Number.isNaN(Date.parse(`${s}T00:00:00Z`))) {
    throw new ApiError(400, 'Expiry date must be YYYY-MM-DD');
  }
  return s;
}

function haversineKm(lat1, lng1, lat2, lng2) {
  if (![lat1, lng1, lat2, lng2].every(n => typeof n === 'number' && Number.isFinite(n))) return null;
  const R = 6371;
  const dLat = (lat2 - lat1) * Math.PI / 180;
  const dLng = (lng2 - lng1) * Math.PI / 180;
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) * Math.sin(dLng / 2) ** 2;
  return Math.round(R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)) * 10) / 10;
}

function parseCoords(sp) {
  const latRaw = sp.get('lat');
  const lngRaw = sp.get('lng');
  if (latRaw === null || lngRaw === null || latRaw === '' || lngRaw === '') return null;
  const lat = Number(latRaw);
  const lng = Number(lngRaw);
  if (!Number.isFinite(lat) || !Number.isFinite(lng) || lat < -90 || lat > 90 || lng < -180 || lng > 180) return null;
  return { lat, lng };
}

function parseCsvLine(line) {
  const fields = [];
  let cur = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (inQuotes) {
      if (ch === '"') {
        if (line[i + 1] === '"') {
          cur += '"';
          i++;
        } else {
          inQuotes = false;
        }
      } else {
        cur += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      fields.push(cur.trim());
      cur = '';
    } else {
      cur += ch;
    }
  }
  fields.push(cur.trim());
  return fields;
}

function parseCsv(text) {
  const lines = String(text || '').replace(/^\uFEFF/, '').split(/\r?\n/).filter(l => l.trim());
  if (lines.length < 2) throw new ApiError(400, 'CSV must include a header row and at least one data row');
  const headers = parseCsvLine(lines[0]).map(h => h.toLowerCase().replace(/[^a-z0-9_]/g, ''));
  return lines.slice(1).map((line, i) => {
    const values = parseCsvLine(line);
    const row = { _row: i + 2 };
    headers.forEach((h, idx) => { row[h] = values[idx] !== undefined ? values[idx] : ''; });
    return row;
  });
}

function normalizeApiPath(rawPathname) {
  // Handle both `/api/...` (local/redirect) and `/.netlify/functions/api/...`
  let p = rawPathname;
  if (p.startsWith('/.netlify/functions/api')) {
    p = p.slice('/.netlify/functions/api'.length);
    if (!p.startsWith('/')) p = `/${p}`;
    if (!p.startsWith('/api/')) p = `/api${p}`;
  }
  if (p.length > 1 && p.endsWith('/')) p = p.slice(0, -1);
  return p;
}

function sanitizeUser(user) {
  return {
    id: user.id,
    role: user.role,
    name: user.name,
    email: user.email,
    pharmacyId: user.pharmacyId || null,
    createdAt: user.createdAt
  };
}

function createApiHandler(adapter, options = {}) {
  const ttlHours = Math.max(1, Number(options.sessionTtlHours || process.env.SESSION_TTL_HOURS || 24));
  const cookieSecure = options.cookieSecure !== undefined
    ? Boolean(options.cookieSecure)
    : Boolean(process.env.URL && process.env.URL.startsWith('https://'));

  async function ensureSecret(state) {
    if (process.env.JWT_SECRET && process.env.JWT_SECRET.length >= 16) {
      return process.env.JWT_SECRET;
    }
    if (!state.jwtSecret) {
      state.jwtSecret = randomSecretHex(48);
      await adapter.save(state);
    }
    return state.jwtSecret;
  }

  function cleanupExpiredSessions(state) {
    const now = Date.now();
    state.sessions = state.sessions.filter(s => !s.revokedAt && Date.parse(s.expiresAt) > now);
  }

  async function getAuth(request, state, secret) {
    let token = null;
    const authHeader = request.headers.get('authorization');
    if (authHeader && authHeader.startsWith('Bearer ')) {
      token = authHeader.slice(7).trim();
    }
    if (!token) {
      const cookies = parseCookies(request.headers.get('cookie') || '');
      token = cookies[AUTH_COOKIE_NAME] || null;
    }
    if (!token) return null;
    const payload = verifyJwt(token, secret);
    if (!payload || !payload.jti || !payload.sub) return null;
    const sess = state.sessions.find(s => s.id === payload.jti && s.userId === payload.sub && !s.revokedAt);
    if (!sess || Date.parse(sess.expiresAt) <= Date.now()) return null;
    const user = state.users.find(u => u.id === payload.sub);
    if (!user) return null;
    return { sessionId: sess.id, user };
  }

  async function readJsonBody(request) {
    const text = await request.text();
    if (!text.trim()) return {};
    if (text.length > 2 * 1024 * 1024) throw new ApiError(413, 'Payload too large');
    try {
      const parsed = JSON.parse(text);
      if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
        throw new ApiError(400, 'Request body must be a JSON object');
      }
      return parsed;
    } catch (err) {
      if (err instanceof ApiError) throw err;
      throw new ApiError(400, 'Invalid JSON payload');
    }
  }

  function createSession(state, secret, user) {
    cleanupExpiredSessions(state);
    const ttlSeconds = ttlHours * 3600;
    const sessionId = generateId('sess');
    const expiresAt = new Date(Date.now() + ttlSeconds * 1000).toISOString();
    state.sessions.push({ id: sessionId, userId: user.id, expiresAt, revokedAt: null, createdAt: new Date().toISOString() });
    const { token } = signJwt({ sub: user.id, role: user.role, email: user.email, pharmacyId: user.pharmacyId || null, jti: sessionId }, secret, ttlSeconds);
    return { token, cookie: buildAuthCookie(token, ttlSeconds, cookieSecure), expiresAt };
  }

  function getStats(state) {
    return {
      totalPharmacies: state.pharmacies.length,
      totalMedicines: state.medicines.length,
      totalListings: state.listings.length,
      inStockListingsCount: state.listings.filter(l => l.status === 'in_stock').length,
      lowStockListingsCount: state.listings.filter(l => l.status === 'low_stock').length,
      outOfStockListingsCount: state.listings.filter(l => l.status === 'out_of_stock').length
    };
  }

  function getAlternatives(state, med) {
    const norm = med.genericName.trim().toLowerCase();
    const ids = new Set(med.alternatives || []);
    for (const m of state.medicines) {
      if (m.id !== med.id && m.genericName.trim().toLowerCase() === norm) ids.add(m.id);
    }
    return [...ids]
      .map(id => state.medicines.find(m => m.id === id))
      .filter(Boolean)
      .map(alt => {
        const listings = state.listings.filter(l => l.medicineId === alt.id);
        const avail = listings.filter(l => l.status !== 'out_of_stock');
        return {
          medicine: alt,
          inStockCount: listings.filter(l => l.status === 'in_stock').length,
          lowStockCount: listings.filter(l => l.status === 'low_stock').length,
          bestPrice: avail.length ? Math.min(...avail.map(l => l.price)) : null
        };
      })
      .sort((a, b) => a.medicine.brandName.localeCompare(b.medicine.brandName));
  }

  function filterPharmacyInventory(state, pharmacyId, { q = '', category = 'All Categories', stock = 'all', sort = 'status' } = {}) {
    const query = q.trim().toLowerCase();
    const priority = { in_stock: 1, low_stock: 2, out_of_stock: 3 };
    return state.listings
      .filter(l => l.pharmacyId === pharmacyId)
      .map(l => {
        const medicine = state.medicines.find(m => m.id === l.medicineId);
        return medicine ? { ...l, medicine } : null;
      })
      .filter(item => {
        if (!item) return false;
        if (category && category !== 'All Categories' && item.medicine.category !== category) return false;
        if (['in_stock', 'low_stock', 'out_of_stock'].includes(stock) && item.status !== stock) return false;
        if (query) {
          const hay = `${item.medicine.brandName} ${item.medicine.genericName} ${item.medicine.category} ${item.medicine.manufacturer} ${item.medicine.description}`.toLowerCase();
          return hay.includes(query);
        }
        return true;
      })
      .sort((a, b) => {
        if (sort === 'price_asc') return a.price - b.price || a.medicine.brandName.localeCompare(b.medicine.brandName);
        if (sort === 'price_desc') return b.price - a.price || a.medicine.brandName.localeCompare(b.medicine.brandName);
        if (sort === 'name') return a.medicine.brandName.localeCompare(b.medicine.brandName);
        if (sort === 'updated') return String(b.updatedAt).localeCompare(String(a.updatedAt));
        return (priority[a.status] || 9) - (priority[b.status] || 9) || a.medicine.brandName.localeCompare(b.medicine.brandName);
      });
  }

  function upsertStock(state, pharmacy, user, medicineId, { status, quantity, price, batchNo, expiryDate, notes }) {
    const med = state.medicines.find(m => m.id === medicineId);
    if (!med) throw new ApiError(404, 'Medicine not found');
    const now = new Date().toISOString();
    const finalQty = status === 'out_of_stock' ? 0 : Math.max(0, Math.round(quantity));
    let listing = state.listings.find(l => l.pharmacyId === pharmacy.id && l.medicineId === medicineId);
    const prevStatus = listing ? listing.status : null;
    const prevQty = listing ? listing.quantity : null;

    if (!listing) {
      listing = {
        id: generateId('list'),
        pharmacyId: pharmacy.id,
        medicineId,
        status,
        quantity: finalQty,
        price,
        batchNo: batchNo || `B${Math.floor(Math.random() * 90000 + 10000)}`,
        expiryDate: expiryDate || null,
        notes: notes || '',
        updatedAt: now,
        updatedBy: user.email
      };
      state.listings.push(listing);
    } else {
      listing.status = status;
      listing.quantity = finalQty;
      listing.price = price;
      if (batchNo !== undefined) listing.batchNo = batchNo;
      if (expiryDate !== undefined) listing.expiryDate = expiryDate;
      if (notes !== undefined) listing.notes = notes;
      listing.updatedAt = now;
      listing.updatedBy = user.email;
    }

    const action = prevStatus
      ? (prevStatus !== status ? `Status changed from ${prevStatus} to ${status}` : `Quantity updated (${prevQty} → ${finalQty})`)
      : 'Listing published';

    state.stockHistory.unshift({
      id: generateId('hist'),
      listingId: listing.id,
      pharmacyId: pharmacy.id,
      medicineId,
      previousStatus: prevStatus,
      status,
      previousQuantity: prevQty,
      quantity: finalQty,
      price,
      action,
      actorEmail: user.email,
      timestamp: now
    });
    // Cap history per project so blob stays compact & fast
    if (state.stockHistory.length > 5000) state.stockHistory.length = 5000;

    return { listing, medicine: med };
  }

  return async function handle(request) {
    try {
      const url = new URL(request.url);
      const method = (request.method || 'GET').toUpperCase();
      const pathname = normalizeApiPath(url.pathname);
      const sp = url.searchParams;

      if (method === 'OPTIONS') {
        return new Response(null, { status: 204 });
      }

      const state = await adapter.load();
      const secret = await ensureSecret(state);

      // --- PUBLIC HEALTH ---
      if (pathname === '/api/health' && method === 'GET') {
        return jsonResponse({
          ok: true,
          app: 'MedFind',
          version: '3.0.0',
          storage: adapter.name,
          stats: getStats(state)
        });
      }

      // --- AUTH SESSION CHECK ---
      if (pathname === '/api/auth/me' && method === 'GET') {
        const auth = await getAuth(request, state, secret);
        if (!auth) {
          return jsonResponse({ authenticated: false, user: null, pharmacy: null });
        }
        const pharmacy = auth.user.pharmacyId
          ? (state.pharmacies.find(p => p.id === auth.user.pharmacyId) || null)
          : null;
        return jsonResponse({
          authenticated: true,
          user: sanitizeUser(auth.user),
          pharmacy,
          locations: state.locations,
          categories: state.categories,
          stats: getStats(state)
        });
      }

      // --- SIGN UP (As User or As Pharmacy) ---
      if (pathname === '/api/auth/signup' && method === 'POST') {
        const body = await readJsonBody(request);
        const role = reqStr(body.role, 'Role', { required: true }).toLowerCase();
        if (role !== 'user' && role !== 'pharmacy') {
          throw new ApiError(400, 'Please choose to sign up as User or Pharmacy');
        }
        const email = reqEmail(body.email);
        const password = reqPassword(body.password, 'Password', 8);

        if (state.users.some(u => u.email === email)) {
          throw new ApiError(409, 'An account with this email already exists');
        }

        const now = new Date().toISOString();
        const passwordHash = hashPassword(password);
        let user;
        let pharmacy = null;

        if (role === 'user') {
          const name = reqStr(body.name, 'Full name', { required: true, min: 2, max: 100 });
          user = {
            id: generateId('user'),
            role: 'user',
            name,
            email,
            passwordHash,
            pharmacyId: null,
            createdAt: now
          };
          state.users.push(user);
        } else {
          const pharmacyName = reqStr(body.pharmacyName || body.name, 'Pharmacy name', { required: true, min: 2, max: 140 });
          const pharmacistName = reqStr(body.pharmacistName, 'Pharmacist name', { required: true, min: 2, max: 120 });
          const phone = reqStr(body.phone, 'Phone number', { required: true, min: 7, max: 30 });
          const address = reqStr(body.address, 'Street address', { required: true, min: 5, max: 240 });
          const area = reqStr(body.area || state.locations[0].name, 'Area', { required: true, max: 120 });
          const licenseNo = reqStr(body.licenseNo, 'Drug license number', { required: true, min: 3, max: 80 });
          const is24x7 = asBool(body.is24x7, false);
          const homeDelivery = asBool(body.homeDelivery, true);
          const hours = is24x7 ? 'Open 24/7' : (reqStr(body.hours || '9:00 AM - 10:00 PM', 'Operating hours', { max: 80 }) || '9:00 AM - 10:00 PM');

          let lat = reqNum(body.lat, 'Latitude', { min: -90, max: 90 });
          let lng = reqNum(body.lng, 'Longitude', { min: -180, max: 180 });
          if (lat === null || lng === null) {
            const loc = state.locations.find(l => l.name === area) || state.locations[0];
            lat = Math.round((loc.lat + (Math.random() - 0.5) * 0.014) * 10000) / 10000;
            lng = Math.round((loc.lng + (Math.random() - 0.5) * 0.014) * 10000) / 10000;
          }

          pharmacy = {
            id: generateId('pharm'),
            name: pharmacyName,
            email,
            phone,
            address,
            area,
            lat,
            lng,
            hours,
            is24x7,
            licenseNo,
            homeDelivery,
            pharmacistName,
            rating: 0,
            reviewsCount: 0,
            registeredAt: now,
            updatedAt: now
          };
          user = {
            id: generateId('user'),
            role: 'pharmacy',
            name: pharmacistName,
            email,
            passwordHash,
            pharmacyId: pharmacy.id,
            createdAt: now
          };
          state.pharmacies.push(pharmacy);
          state.users.push(user);
        }

        const { token, cookie, expiresAt } = createSession(state, secret, user);
        await adapter.save(state);

        return jsonResponse(
          {
            token,
            expiresAt,
            user: sanitizeUser(user),
            pharmacy,
            locations: state.locations,
            categories: state.categories,
            stats: getStats(state)
          },
          201,
          { 'Set-Cookie': cookie }
        );
      }

      // --- SIGN IN (As User or As Pharmacy) ---
      if (pathname === '/api/auth/login' && method === 'POST') {
        const body = await readJsonBody(request);
        const email = reqEmail(body.email);
        const password = reqPassword(body.password, 'Password', 1);
        const expectedRole = body.role ? reqStr(body.role, 'Role').toLowerCase() : null;

        const user = state.users.find(u => u.email === email);
        if (!user || !verifyPassword(password, user.passwordHash)) {
          throw new ApiError(401, 'Invalid email or password');
        }
        if (expectedRole && user.role !== expectedRole) {
          const label = user.role === 'pharmacy' ? 'Pharmacy' : 'User';
          throw new ApiError(403, `This account is registered as a ${label}. Please select "As ${label}" to sign in.`);
        }

        const { token, cookie, expiresAt } = createSession(state, secret, user);
        await adapter.save(state);

        const pharmacy = user.pharmacyId
          ? (state.pharmacies.find(p => p.id === user.pharmacyId) || null)
          : null;

        return jsonResponse(
          {
            token,
            expiresAt,
            user: sanitizeUser(user),
            pharmacy,
            locations: state.locations,
            categories: state.categories,
            stats: getStats(state)
          },
          200,
          { 'Set-Cookie': cookie }
        );
      }

      // --- LOGOUT ---
      if (pathname === '/api/auth/logout' && method === 'POST') {
        const auth = await getAuth(request, state, secret);
        if (auth) {
          const sess = state.sessions.find(s => s.id === auth.sessionId);
          if (sess) sess.revokedAt = new Date().toISOString();
          await adapter.save(state);
        }
        return jsonResponse({ ok: true }, 200, { 'Set-Cookie': clearAuthCookie(cookieSecure) });
      }

      // --- REQUIRE AUTHENTICATION FOR ALL REMAINING /api/* ROUTES ---
      const auth = await getAuth(request, state, secret);
      if (!auth) throw new ApiError(401, 'Please sign in to access MedFind');

      // --- CHANGE PASSWORD ---
      if (pathname === '/api/auth/change-password' && method === 'POST') {
        const body = await readJsonBody(request);
        const currentPassword = reqPassword(body.currentPassword, 'Current password', 1);
        const newPassword = reqPassword(body.newPassword, 'New password', 8);
        if (!verifyPassword(currentPassword, auth.user.passwordHash)) {
          throw new ApiError(401, 'Current password is incorrect');
        }
        auth.user.passwordHash = hashPassword(newPassword);
        await adapter.save(state);
        return jsonResponse({ ok: true, message: 'Password updated successfully' });
      }

      // --- PUBLIC (AUTHENTICATED) LOCATIONS / BOOTSTRAP ---
      if (pathname === '/api/bootstrap' && method === 'GET') {
        const pharmacy = auth.user.pharmacyId
          ? (state.pharmacies.find(p => p.id === auth.user.pharmacyId) || null)
          : null;
        return jsonResponse({
          user: sanitizeUser(auth.user),
          pharmacy,
          locations: state.locations,
          categories: state.categories,
          stats: getStats(state)
        });
      }

      // --- MEDICINES ---
      if (pathname === '/api/medicines' && method === 'GET') {
        const q = (sp.get('q') || '').trim().toLowerCase();
        const category = sp.get('category') || 'All Categories';
        const inStockOnly = asBool(sp.get('inStockOnly'), false);
        const rx = sp.get('rx') || 'all';
        const sort = sp.get('sort') || 'name';

        let items = state.medicines
          .filter(m => {
            if (category && category !== 'All Categories' && m.category !== category) return false;
            if (rx === 'rx' && !m.rxRequired) return false;
            if (rx === 'otc' && m.rxRequired) return false;
            if (q) {
              const hay = `${m.brandName} ${m.genericName} ${m.strength} ${m.manufacturer} ${m.description} ${m.category}`.toLowerCase();
              return hay.includes(q);
            }
            return true;
          })
          .map(m => {
            const listings = state.listings.filter(l => l.medicineId === m.id);
            const avail = listings.filter(l => l.status !== 'out_of_stock');
            const updatedTimes = listings.map(l => l.updatedAt).filter(Boolean).sort();
            return {
              ...m,
              totalListings: listings.length,
              inStockCount: listings.filter(l => l.status === 'in_stock').length,
              lowStockCount: listings.filter(l => l.status === 'low_stock').length,
              outOfStockCount: listings.filter(l => l.status === 'out_of_stock').length,
              bestPrice: avail.length ? Math.min(...avail.map(l => l.price)) : (listings.length ? Math.min(...listings.map(l => l.price)) : null),
              lastUpdatedAt: updatedTimes.length ? updatedTimes[updatedTimes.length - 1] : null
            };
          });

        if (inStockOnly) {
          items = items.filter(m => m.inStockCount > 0 || m.lowStockCount > 0);
        }

        if (sort === 'availability') {
          items.sort((a, b) => (b.inStockCount - a.inStockCount) || (b.lowStockCount - a.lowStockCount) || a.brandName.localeCompare(b.brandName));
        } else if (sort === 'price_asc') {
          items.sort((a, b) => (a.bestPrice ?? 1e9) - (b.bestPrice ?? 1e9));
        } else if (sort === 'updated') {
          items.sort((a, b) => String(b.lastUpdatedAt || '').localeCompare(String(a.lastUpdatedAt || '')));
        } else {
          items.sort((a, b) => a.brandName.localeCompare(b.brandName));
        }

        return jsonResponse({
          items,
          total: items.length,
          pharmaciesCount: state.pharmacies.length
        });
      }

      const medMatch = pathname.match(/^\/api\/medicines\/([^/]+)$/);
      if (medMatch && method === 'GET') {
        const medId = decodeURIComponent(medMatch[1]);
        const med = state.medicines.find(m => m.id === medId);
        if (!med) throw new ApiError(404, 'Medicine not found');
        const coords = parseCoords(sp);
        const inStockOnly = asBool(sp.get('inStockOnly'), false);
        const priority = { in_stock: 1, low_stock: 2, out_of_stock: 3 };

        let listings = state.listings
          .filter(l => l.medicineId === medId)
          .map(l => {
            const pharmacy = state.pharmacies.find(p => p.id === l.pharmacyId);
            if (!pharmacy) return null;
            return {
              ...l,
              pharmacy,
              distance: coords ? haversineKm(coords.lat, coords.lng, pharmacy.lat, pharmacy.lng) : null
            };
          })
          .filter(Boolean)
          .sort((a, b) => {
            const pd = (priority[a.status] || 9) - (priority[b.status] || 9);
            if (pd !== 0) return pd;
            if (a.distance != null && b.distance != null && a.distance !== b.distance) return a.distance - b.distance;
            return a.price - b.price;
          });

        if (inStockOnly) listings = listings.filter(l => l.status !== 'out_of_stock');

        return jsonResponse({
          medicine: med,
          listings,
          alternatives: getAlternatives(state, med)
        });
      }

      const histMatch = pathname.match(/^\/api\/listings\/([^/]+)\/([^/]+)\/history$/);
      if (histMatch && method === 'GET') {
        const pharmacyId = decodeURIComponent(histMatch[1]);
        const medicineId = decodeURIComponent(histMatch[2]);
        const pharmacy = state.pharmacies.find(p => p.id === pharmacyId);
        const medicine = state.medicines.find(m => m.id === medicineId);
        if (!pharmacy || !medicine) throw new ApiError(404, 'Listing not found');
        const listing = state.listings.find(l => l.pharmacyId === pharmacyId && l.medicineId === medicineId) || null;
        const history = state.stockHistory
          .filter(h => h.pharmacyId === pharmacyId && h.medicineId === medicineId)
          .slice(0, 80);
        return jsonResponse({ pharmacy, medicine, listing, history });
      }

      // --- PHARMACIES DIRECTORY ---
      if (pathname === '/api/pharmacies' && method === 'GET') {
        const q = (sp.get('q') || '').trim().toLowerCase();
        const filter = sp.get('filter') || 'all';
        const coords = parseCoords(sp);

        const items = state.pharmacies
          .filter(p => {
            if (filter === '24x7' && !p.is24x7) return false;
            if (filter === 'delivery' && !p.homeDelivery) return false;
            if (q) {
              const hay = `${p.name} ${p.area} ${p.address} ${p.pharmacistName}`.toLowerCase();
              return hay.includes(q);
            }
            return true;
          })
          .map(p => {
            const pListings = state.listings.filter(l => l.pharmacyId === p.id);
            return {
              ...p,
              distance: coords ? haversineKm(coords.lat, coords.lng, p.lat, p.lng) : null,
              totalListings: pListings.length,
              inStockCount: pListings.filter(l => l.status === 'in_stock').length,
              lowStockCount: pListings.filter(l => l.status === 'low_stock').length,
              outOfStockCount: pListings.filter(l => l.status === 'out_of_stock').length
            };
          })
          .sort((a, b) => {
            if (a.distance != null && b.distance != null && a.distance !== b.distance) return a.distance - b.distance;
            return a.name.localeCompare(b.name);
          });

        return jsonResponse({ items, total: items.length });
      }

      const pharmInvMatch = pathname.match(/^\/api\/pharmacies\/([^/]+)\/inventory$/);
      if (pharmInvMatch && method === 'GET') {
        const pharmacyId = decodeURIComponent(pharmInvMatch[1]);
        const pharmacy = state.pharmacies.find(p => p.id === pharmacyId);
        if (!pharmacy) throw new ApiError(404, 'Pharmacy not found');
        const coords = parseCoords(sp);
        const items = filterPharmacyInventory(state, pharmacyId, {
          q: sp.get('q') || '',
          category: sp.get('category') || 'All Categories',
          stock: sp.get('stock') || 'all',
          sort: sp.get('sort') || 'status'
        });
        const all = state.listings.filter(l => l.pharmacyId === pharmacyId);
        return jsonResponse({
          pharmacy: {
            ...pharmacy,
            distance: coords ? haversineKm(coords.lat, coords.lng, pharmacy.lat, pharmacy.lng) : null
          },
          summary: {
            total: all.length,
            inStock: all.filter(l => l.status === 'in_stock').length,
            lowStock: all.filter(l => l.status === 'low_stock').length,
            outOfStock: all.filter(l => l.status === 'out_of_stock').length
          },
          items
        });
      }

      const pharmRevMatch = pathname.match(/^\/api\/pharmacies\/([^/]+)\/reviews$/);
      if (pharmRevMatch && method === 'POST') {
        const pharmacyId = decodeURIComponent(pharmRevMatch[1]);
        const pharmacy = state.pharmacies.find(p => p.id === pharmacyId);
        if (!pharmacy) throw new ApiError(404, 'Pharmacy not found');
        const body = await readJsonBody(request);
        const rating = reqNum(body.rating, 'Rating', { required: true, min: 1, max: 5, integer: true });
        const comment = reqStr(body.comment || '', 'Comment', { max: 500 });
        const review = {
          id: generateId('rev'),
          pharmacyId,
          userId: auth.user.id,
          reviewerName: auth.user.name,
          rating,
          comment,
          createdAt: new Date().toISOString()
        };
        state.reviews.unshift(review);
        const pharmReviews = state.reviews.filter(r => r.pharmacyId === pharmacyId);
        const avg = pharmReviews.reduce((acc, r) => acc + r.rating, 0) / pharmReviews.length;
        pharmacy.rating = Math.round(avg * 10) / 10;
        pharmacy.reviewsCount = pharmReviews.length;
        pharmacy.updatedAt = review.createdAt;
        await adapter.save(state);
        return jsonResponse({ review, pharmacy }, 201);
      }

      const pharmDetailMatch = pathname.match(/^\/api\/pharmacies\/([^/]+)$/);
      if (pharmDetailMatch && method === 'GET') {
        const pharmacyId = decodeURIComponent(pharmDetailMatch[1]);
        const pharmacy = state.pharmacies.find(p => p.id === pharmacyId);
        if (!pharmacy) throw new ApiError(404, 'Pharmacy not found');
        const coords = parseCoords(sp);
        const reviews = state.reviews.filter(r => r.pharmacyId === pharmacyId).slice(0, 50);
        return jsonResponse({
          pharmacy: {
            ...pharmacy,
            distance: coords ? haversineKm(coords.lat, coords.lng, pharmacy.lat, pharmacy.lng) : null
          },
          reviews
        });
      }

      // --- PHARMACY PORTAL (Role: pharmacy ONLY) ---
      if (pathname.startsWith('/api/portal/')) {
        if (auth.user.role !== 'pharmacy' || !auth.user.pharmacyId) {
          throw new ApiError(403, 'Pharmacy account required');
        }
        const pharmacy = state.pharmacies.find(p => p.id === auth.user.pharmacyId);
        if (!pharmacy) throw new ApiError(404, 'Associated pharmacy profile not found');

        if (pathname === '/api/portal/overview' && method === 'GET') {
          const inventory = filterPharmacyInventory(state, pharmacy.id, {
            q: sp.get('q') || '',
            category: sp.get('category') || 'All Categories',
            stock: sp.get('stock') || 'all',
            sort: sp.get('sort') || 'status'
          });
          const all = state.listings.filter(l => l.pharmacyId === pharmacy.id);
          const stockedIds = new Set(all.map(l => l.medicineId));
          const unstockedMedicines = state.medicines
            .filter(m => !stockedIds.has(m.id))
            .sort((a, b) => a.brandName.localeCompare(b.brandName));
          return jsonResponse({
            pharmacy,
            summary: {
              total: all.length,
              inStock: all.filter(l => l.status === 'in_stock').length,
              lowStock: all.filter(l => l.status === 'low_stock').length,
              outOfStock: all.filter(l => l.status === 'out_of_stock').length
            },
            inventory,
            unstockedMedicines
          });
        }

        if (pathname === '/api/portal/profile' && method === 'PATCH') {
          const body = await readJsonBody(request);
          if (body.name !== undefined) pharmacy.name = reqStr(body.name, 'Pharmacy name', { required: true, min: 2, max: 140 });
          if (body.phone !== undefined) pharmacy.phone = reqStr(body.phone, 'Phone', { required: true, min: 7, max: 30 });
          if (body.address !== undefined) pharmacy.address = reqStr(body.address, 'Address', { required: true, min: 5, max: 240 });
          if (body.pharmacistName !== undefined) {
            pharmacy.pharmacistName = reqStr(body.pharmacistName, 'Pharmacist name', { required: true, min: 2, max: 120 });
            auth.user.name = pharmacy.pharmacistName;
          }
          if (body.is24x7 !== undefined) pharmacy.is24x7 = asBool(body.is24x7);
          if (body.homeDelivery !== undefined) pharmacy.homeDelivery = asBool(body.homeDelivery);
          pharmacy.hours = pharmacy.is24x7
            ? 'Open 24/7'
            : (body.hours !== undefined ? reqStr(body.hours, 'Hours', { required: true, max: 80 }) : pharmacy.hours);
          pharmacy.updatedAt = new Date().toISOString();
          await adapter.save(state);
          return jsonResponse({ pharmacy });
        }

        const listingMatch = pathname.match(/^\/api\/portal\/listings\/([^/]+)$/);
        if (listingMatch && method === 'PUT') {
          const medicineId = decodeURIComponent(listingMatch[1]);
          const body = await readJsonBody(request);
          const status = reqStr(body.status, 'Status', { required: true });
          if (!VALID_STATUSES.has(status)) throw new ApiError(400, 'Invalid stock status');
          const quantity = reqNum(body.quantity ?? 0, 'Quantity', { required: true, min: 0, max: 1000000, integer: true });
          const price = reqNum(body.price, 'Price', { required: true, min: 0.5, max: 1000000 });
          const batchNo = body.batchNo !== undefined ? reqStr(body.batchNo, 'Batch number', { max: 40 }) : undefined;
          const expiryDate = body.expiryDate !== undefined ? asDateOpt(body.expiryDate) : undefined;
          const notes = body.notes !== undefined ? reqStr(body.notes, 'Notes', { max: 300 }) : undefined;

          const result = upsertStock(state, pharmacy, auth.user, medicineId, { status, quantity, price, batchNo, expiryDate, notes });
          await adapter.save(state);
          return jsonResponse(result);
        }

        if (listingMatch && method === 'DELETE') {
          const medicineId = decodeURIComponent(listingMatch[1]);
          const idx = state.listings.findIndex(l => l.pharmacyId === pharmacy.id && l.medicineId === medicineId);
          if (idx === -1) throw new ApiError(404, 'Listing not found');
          const [removed] = state.listings.splice(idx, 1);
          await adapter.save(state);
          return jsonResponse({ ok: true, id: removed.id });
        }

        if (pathname === '/api/portal/medicines' && method === 'POST') {
          const body = await readJsonBody(request);
          const brandName = reqStr(body.brandName, 'Brand name', { required: true, min: 2, max: 120 });
          const genericName = reqStr(body.genericName, 'Generic name', { required: true, min: 2, max: 180 });
          const strength = reqStr(body.strength, 'Strength', { required: true, min: 1, max: 80 });
          const category = reqStr(body.category || 'Pain & Fever', 'Category', { required: true, max: 80 });
          const dosageForm = reqStr(body.dosageForm || 'Tablet', 'Dosage form', { required: true, max: 60 });
          const rxRequired = asBool(body.rxRequired, false);
          const manufacturer = reqStr(body.manufacturer || 'Generic Formulations', 'Manufacturer', { max: 140 }) || 'Generic Formulations';
          const description = reqStr(body.description || 'Added by participating pharmacy.', 'Description', { max: 500 });

          const medId = generateId('med');
          const norm = genericName.toLowerCase();
          const altIds = state.medicines
            .filter(m => m.genericName.trim().toLowerCase() === norm)
            .map(m => m.id);
          const newMed = {
            id: medId,
            brandName,
            genericName,
            strength,
            category,
            dosageForm,
            rxRequired,
            manufacturer,
            description,
            alternatives: altIds
          };
          for (const existing of state.medicines) {
            if (existing.genericName.trim().toLowerCase() === norm) {
              existing.alternatives = existing.alternatives || [];
              if (!existing.alternatives.includes(medId)) existing.alternatives.push(medId);
            }
          }
          if (!state.categories.includes(category)) state.categories.push(category);
          state.medicines.push(newMed);

          const initialStatus = VALID_STATUSES.has(body.initialStatus) ? body.initialStatus : 'in_stock';
          const initialQuantity = reqNum(body.initialQuantity ?? 20, 'Initial quantity', { min: 0, max: 100000, integer: true });
          const initialPrice = reqNum(body.initialPrice ?? 50, 'Initial price', { min: 0.5, max: 100000 });
          const { listing } = upsertStock(state, pharmacy, auth.user, medId, {
            status: initialStatus,
            quantity: initialQuantity,
            price: initialPrice,
            notes: 'Initial stock published'
          });
          await adapter.save(state);
          return jsonResponse({ medicine: newMed, listing }, 201);
        }

        if (pathname === '/api/portal/inventory/export' && method === 'GET') {
          const items = filterPharmacyInventory(state, pharmacy.id, { sort: 'name' });
          const header = ['medicine_id', 'brand_name', 'generic_name', 'strength', 'category', 'status', 'quantity', 'price', 'batch_no', 'expiry_date', 'notes'];
          const lines = [header.join(',')];
          for (const item of items) {
            lines.push([
              item.medicineId,
              item.medicine.brandName,
              item.medicine.genericName,
              item.medicine.strength,
              item.medicine.category,
              item.status,
              item.quantity,
              item.price,
              item.batchNo || '',
              item.expiryDate || '',
              item.notes || ''
            ].map(csvCell).join(','));
          }
          return textResponse(lines.join('\r\n'), 'text/csv; charset=utf-8', 200, {
            'Content-Disposition': `attachment; filename="medfind-inventory-${pharmacy.id}.csv"`
          });
        }

        if (pathname === '/api/portal/inventory/import' && method === 'POST') {
          const body = await readJsonBody(request);
          const csvText = reqStr(body.csv, 'CSV content', { required: true, min: 5, max: 1000000 });
          const rows = parseCsv(csvText);
          let updated = 0;
          const errors = [];

          for (const row of rows) {
            try {
              let medId = row.medicine_id || row.medicineid || '';
              if (!medId && row.brand_name) {
                const match = state.medicines.find(m => m.brandName.toLowerCase() === row.brand_name.toLowerCase());
                if (match) medId = match.id;
              }
              if (!medId) throw new Error('Missing or unrecognized medicine_id / brand_name');
              const status = row.status || 'in_stock';
              if (!VALID_STATUSES.has(status)) throw new Error(`Invalid status "${status}"`);
              const quantity = reqNum(row.quantity ?? 0, 'Quantity', { required: true, min: 0, max: 1000000, integer: true });
              const price = reqNum(row.price, 'Price', { required: true, min: 0.5, max: 1000000 });
              const batchNo = row.batch_no || row.batchno || undefined;
              const expiryDate = row.expiry_date || row.expirydate ? asDateOpt(row.expiry_date || row.expirydate) : undefined;
              const notes = row.notes !== undefined ? String(row.notes).slice(0, 300) : undefined;
              upsertStock(state, pharmacy, auth.user, medId, { status, quantity, price, batchNo, expiryDate, notes });
              updated++;
            } catch (err) {
              errors.push({ row: row._row, message: err.message });
            }
          }
          await adapter.save(state);
          return jsonResponse({ totalRows: rows.length, updated, errors });
        }
      }

      throw new ApiError(404, `Endpoint not found: ${method} ${pathname}`);
    } catch (err) {
      if (err instanceof ApiError) {
        return jsonResponse({ error: err.message }, err.status);
      }
      console.error('MedFind API error:', err);
      return jsonResponse({ error: 'Internal server error' }, 500);
    }
  };
}

module.exports = { createApiHandler };
