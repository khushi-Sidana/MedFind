/**
 * MedFind v3.0 - Auth-First App Controller
 * Roles: User | Pharmacy (NO Admin, NO My Alerts, NO demo data)
 */
(function () {
  'use strict';

  const API = window.MedFindAPI;
  const U = window.MedFindUtils;
  const esc = U.escapeHtml;

  const DEFAULT_AREAS = [
    'Downtown / Central Market',
    'South District / Green Park',
    'West Sector / Rajouri Garden',
    'East Enclave / Mayur Vihar',
    'North Campus / Model Town'
  ];

  const state = {
    authMode: 'signin', // 'signin' | 'signup'
    authRole: 'user',   // 'user' | 'pharmacy'

    user: null,
    pharmacy: null,
    locations: [],
    categories: ['All Categories'],
    stats: null,
    location: { lat: 28.6328, lng: 77.2197, name: DEFAULT_AREAS[0], isGps: false },

    activeTab: 'search',
    controlsBound: false,
    pharmControlsBound: false,

    // Search tab
    searchQuery: '',
    searchCategory: 'All Categories',
    searchInStockOnly: false,
    searchRx: 'all',
    searchSort: 'name',
    selectedMedicineId: null,

    // Pharmacies tab
    pharmaciesList: [],
    pharmSearch: '',
    pharmFilter: 'all',
    selectedPharmacyId: null,
    invSearch: '',
    invCategory: 'All Categories',
    invStock: 'all',
    invSort: 'status',
    showMap: false,

    // Portal tab
    portalSearch: '',
    portalStock: 'all'
  };

  // --- Theme ---
  function applyTheme(theme) {
    document.documentElement.dataset.theme = theme;
    localStorage.setItem('medfind_theme', theme);
    const icon = theme === 'dark' ? '☀️' : '🌙';
    const b1 = document.getElementById('themeToggleBtn');
    const b2 = document.getElementById('authThemeToggleBtn');
    if (b1) b1.textContent = icon;
    if (b2) b2.textContent = icon;
  }

  function initTheme() {
    applyTheme(localStorage.getItem('medfind_theme') || 'light');
    const toggle = () => applyTheme(document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark');
    document.getElementById('themeToggleBtn').addEventListener('click', toggle);
    document.getElementById('authThemeToggleBtn').addEventListener('click', toggle);
  }

  // --- Modal ---
  function openModal(title, bodyHtml, { onMount } = {}) {
    document.getElementById('appModalTitle').textContent = title;
    const body = document.getElementById('appModalBody');
    body.innerHTML = bodyHtml;
    document.getElementById('appModal').classList.add('active');
    body.querySelectorAll('.close-modal-btn').forEach(btn => btn.addEventListener('click', closeModal));
    if (onMount) onMount(body);
  }

  function closeModal() {
    document.getElementById('appModal').classList.remove('active');
  }

  function initModal() {
    document.getElementById('appModalCloseBtn').addEventListener('click', closeModal);
    document.getElementById('appModal').addEventListener('click', e => {
      if (e.target.id === 'appModal') closeModal();
    });
    document.addEventListener('keydown', e => {
      if (e.key === 'Escape') closeModal();
    });
  }

  // =========================================================================
  // AUTH SCREEN (First thing visible on opening)
  // =========================================================================
  function showAuthScreen(errorMsg = '') {
    document.getElementById('bootLoader').hidden = true;
    document.getElementById('appShell').hidden = true;
    document.getElementById('authScreen').hidden = false;
    renderAuthForm(errorMsg);
  }

  function setAuthError(msg) {
    const box = document.getElementById('authErrorBox');
    if (!msg) {
      box.hidden = true;
      box.textContent = '';
    } else {
      box.hidden = false;
      box.textContent = msg;
    }
  }

  function renderAuthForm(errorMsg = '') {
    document.querySelectorAll('.auth-mode-tab').forEach(btn => {
      const active = btn.dataset.authMode === state.authMode;
      btn.classList.toggle('active', active);
      btn.setAttribute('aria-selected', String(active));
    });
    document.querySelectorAll('.auth-role-card').forEach(card => {
      const active = card.dataset.authRole === state.authRole;
      card.classList.toggle('active', active);
      card.setAttribute('aria-checked', String(active));
    });

    document.getElementById('authRoleLabel').textContent = state.authMode === 'signin' ? 'Sign in as:' : 'Sign up as:';
    setAuthError(errorMsg);

    const form = document.getElementById('authForm');
    const areaOptions = (state.locations.length ? state.locations.map(l => l.name) : DEFAULT_AREAS)
      .map(name => `<option value="${esc(name)}">${esc(name)}</option>`)
      .join('');

    if (state.authMode === 'signin') {
      form.innerHTML = `
        <div class="form-group">
          <label class="form-label" for="authEmail">Email Address</label>
          <input type="email" id="authEmail" class="form-control" required autocomplete="email" placeholder="you@example.com" />
        </div>
        <div class="form-group">
          <label class="form-label" for="authPassword">Password</label>
          <input type="password" id="authPassword" class="form-control" required autocomplete="current-password" placeholder="Enter your password" />
        </div>
        <button type="submit" class="btn-primary auth-submit-btn" id="authSubmitBtn">
          Sign In as ${state.authRole === 'pharmacy' ? 'Pharmacy' : 'User'}
        </button>
        <div class="auth-switch-hint">
          New to MedFind? <button type="button" class="auth-switch-link" id="authSwitchModeLink">Create an account</button>
        </div>
      `;
    } else if (state.authRole === 'user') {
      form.innerHTML = `
        <div class="form-group">
          <label class="form-label" for="authFullName">Full Name *</label>
          <input type="text" id="authFullName" class="form-control" required minlength="2" placeholder="Enter your full name" />
        </div>
        <div class="form-group">
          <label class="form-label" for="authEmail">Email Address *</label>
          <input type="email" id="authEmail" class="form-control" required autocomplete="email" placeholder="you@example.com" />
        </div>
        <div class="form-group">
          <label class="form-label" for="authPassword">Password (min 8 characters) *</label>
          <input type="password" id="authPassword" class="form-control" required minlength="8" autocomplete="new-password" placeholder="Create a strong password" />
        </div>
        <button type="submit" class="btn-primary auth-submit-btn" id="authSubmitBtn">
          Create User Account
        </button>
        <div class="auth-switch-hint">
          Already have an account? <button type="button" class="auth-switch-link" id="authSwitchModeLink">Sign in</button>
        </div>
      `;
    } else {
      form.innerHTML = `
        <div class="form-group">
          <label class="form-label" for="authPharmName">Pharmacy Name *</label>
          <input type="text" id="authPharmName" class="form-control" required minlength="2" placeholder="e.g. HealthFirst Pharmacy" />
        </div>
        <div class="form-row-2">
          <div class="form-group">
            <label class="form-label" for="authPharmacist">Pharmacist Name *</label>
            <input type="text" id="authPharmacist" class="form-control" required minlength="2" placeholder="e.g. Dr. R. Sharma" />
          </div>
          <div class="form-group">
            <label class="form-label" for="authLicense">Drug License No *</label>
            <input type="text" id="authLicense" class="form-control" required minlength="3" placeholder="e.g. DL-PH-2026-001" />
          </div>
        </div>
        <div class="form-row-2">
          <div class="form-group">
            <label class="form-label" for="authEmail">Email Address *</label>
            <input type="email" id="authEmail" class="form-control" required autocomplete="email" placeholder="store@example.com" />
          </div>
          <div class="form-group">
            <label class="form-label" for="authPhone">Phone Number *</label>
            <input type="text" id="authPhone" class="form-control" required minlength="7" placeholder="+91 98000 00000" />
          </div>
        </div>
        <div class="form-group">
          <label class="form-label" for="authPassword">Password (min 8 characters) *</label>
          <input type="password" id="authPassword" class="form-control" required minlength="8" autocomplete="new-password" placeholder="Create a strong password" />
        </div>
        <div class="form-group">
          <label class="form-label" for="authAddress">Street Address *</label>
          <input type="text" id="authAddress" class="form-control" required minlength="5" placeholder="Shop 4, Main Market Road" />
        </div>
        <div class="form-row-2">
          <div class="form-group">
            <label class="form-label" for="authArea">Area / District *</label>
            <select id="authArea" class="form-control">${areaOptions}</select>
          </div>
          <div class="form-group">
            <label class="form-label" for="authHours">Operating Hours</label>
            <input type="text" id="authHours" class="form-control" value="9:00 AM - 10:00 PM" />
          </div>
        </div>
        <div style="display:flex;gap:1rem;margin-bottom:0.85rem;flex-wrap:wrap">
          <label class="toggle-check"><input type="checkbox" id="auth24x7" /> Open 24/7</label>
          <label class="toggle-check"><input type="checkbox" id="authDelivery" checked /> Home Delivery</label>
        </div>
        <button type="submit" class="btn-primary auth-submit-btn" id="authSubmitBtn">
          Register Pharmacy Account
        </button>
        <div class="auth-switch-hint">
          Already registered? <button type="button" class="auth-switch-link" id="authSwitchModeLink">Sign in</button>
        </div>
      `;
    }

    document.getElementById('authSwitchModeLink').addEventListener('click', () => {
      state.authMode = state.authMode === 'signin' ? 'signup' : 'signin';
      renderAuthForm();
    });
  }

  function initAuthEvents() {
    document.querySelectorAll('.auth-mode-tab').forEach(btn => {
      btn.addEventListener('click', () => {
        state.authMode = btn.dataset.authMode;
        renderAuthForm();
      });
    });

    document.querySelectorAll('.auth-role-card').forEach(card => {
      card.addEventListener('click', () => {
        state.authRole = card.dataset.authRole;
        renderAuthForm();
      });
    });

    document.getElementById('authForm').addEventListener('submit', async e => {
      e.preventDefault();
      setAuthError('');
      const submitBtn = document.getElementById('authSubmitBtn');
      const originalText = submitBtn.textContent;
      submitBtn.disabled = true;
      submitBtn.textContent = 'Please wait...';

      try {
        let res;
        if (state.authMode === 'signin') {
          res = await API.login({
            role: state.authRole,
            email: document.getElementById('authEmail').value.trim(),
            password: document.getElementById('authPassword').value
          });
        } else if (state.authRole === 'user') {
          res = await API.signup({
            role: 'user',
            name: document.getElementById('authFullName').value.trim(),
            email: document.getElementById('authEmail').value.trim(),
            password: document.getElementById('authPassword').value
          });
        } else {
          res = await API.signup({
            role: 'pharmacy',
            pharmacyName: document.getElementById('authPharmName').value.trim(),
            pharmacistName: document.getElementById('authPharmacist').value.trim(),
            licenseNo: document.getElementById('authLicense').value.trim(),
            email: document.getElementById('authEmail').value.trim(),
            phone: document.getElementById('authPhone').value.trim(),
            password: document.getElementById('authPassword').value,
            address: document.getElementById('authAddress').value.trim(),
            area: document.getElementById('authArea').value,
            hours: document.getElementById('authHours').value.trim(),
            is24x7: document.getElementById('auth24x7').checked,
            homeDelivery: document.getElementById('authDelivery').checked
          });
        }

        enterApp(res);
        U.showToast(
          state.authMode === 'signin'
            ? `Welcome back, ${res.user.name}!`
            : `Account created! Welcome to MedFind, ${res.user.name}.`,
          'success'
        );
      } catch (err) {
        setAuthError(err.message);
      } finally {
        submitBtn.disabled = false;
        submitBtn.textContent = originalText;
      }
    });
  }

  // =========================================================================
  // AUTHENTICATED APP SHELL
  // =========================================================================
  function enterApp(sessionData) {
    state.user = sessionData.user;
    state.pharmacy = sessionData.pharmacy || null;
    state.locations = sessionData.locations || [];
    state.categories = sessionData.categories || ['All Categories'];
    state.stats = sessionData.stats || null;

    document.getElementById('bootLoader').hidden = true;
    document.getElementById('authScreen').hidden = true;
    document.getElementById('appShell').hidden = false;

    const isPharmacy = state.user.role === 'pharmacy';
    document.getElementById('userRoleBadge').textContent = isPharmacy ? 'Pharmacy' : 'User';
    document.getElementById('headerUserName').textContent = isPharmacy && state.pharmacy ? state.pharmacy.name : state.user.name;
    document.getElementById('navPortalTab').hidden = !isPharmacy;
    updateStatsUI(state.stats);

    bindAppControlsOnce();
    populateLocationAndCategoryControls();

    // Pharmacy lands on their Portal; User lands on Find Medicine
    switchTab(isPharmacy ? 'portal' : 'search');
  }

  function updateStatsUI(stats) {
    if (!stats) return;
    document.getElementById('navPharmacyCount').textContent = String(stats.totalPharmacies);
    const summary = document.getElementById('networkSummaryText');
    if (summary) {
      summary.textContent = stats.totalPharmacies > 0
        ? `${stats.totalMedicines} medicines • ${stats.totalListings} listings across ${stats.totalPharmacies} participating pharmacies (${stats.inStockListingsCount} in stock)`
        : `${stats.totalMedicines} medicines in the catalogue — waiting for pharmacies to publish live stock`;
    }
  }

  async function refreshStats() {
    try {
      const b = await API.bootstrap();
      state.stats = b.stats;
      state.categories = b.categories || state.categories;
      updateStatsUI(b.stats);
    } catch {
      // ignore
    }
  }

  function populateLocationAndCategoryControls() {
    const locSelect = document.getElementById('locationSelect');
    locSelect.innerHTML = state.locations
      .map(l => `<option value="${esc(l.id)}">${esc(l.name)}</option>`)
      .join('');
    if (state.locations.length && !state.location.isGps) {
      state.location = { lat: state.locations[0].lat, lng: state.locations[0].lng, name: state.locations[0].name, isGps: false };
    }

    const chips = document.getElementById('categoryChips');
    chips.innerHTML = state.categories
      .map(cat => `<button type="button" class="filter-chip ${cat === state.searchCategory ? 'active' : ''}" data-category="${esc(cat)}">${esc(cat)}</button>`)
      .join('');
  }

  function bindAppControlsOnce() {
    if (state.controlsBound) return;
    state.controlsBound = true;

    document.getElementById('brandHomeLink').addEventListener('click', e => {
      e.preventDefault();
      state.selectedMedicineId = null;
      switchTab(state.user?.role === 'pharmacy' ? 'portal' : 'search');
    });

    document.querySelectorAll('.nav-tab').forEach(tab => {
      tab.addEventListener('click', () => switchTab(tab.dataset.tab));
    });

    document.getElementById('logoutBtn').addEventListener('click', async () => {
      try {
        await API.logout();
      } catch {
        // ignore
      }
      state.user = null;
      state.pharmacy = null;
      state.selectedMedicineId = null;
      state.selectedPharmacyId = null;
      state.authMode = 'signin';
      showAuthScreen();
      U.showToast('Signed out successfully');
    });

    document.getElementById('headerChangePwBtn').addEventListener('click', openChangePasswordModal);

    // Location & GPS
    document.getElementById('locationSelect').addEventListener('change', e => {
      const loc = state.locations.find(l => l.id === e.target.value);
      if (!loc) return;
      state.location = { lat: loc.lat, lng: loc.lng, name: loc.name, isGps: false };
      document.getElementById('gpsBtn').textContent = 'Use GPS';
      U.showToast(`Location set to ${loc.name}`);
      if (state.activeTab === 'search' && state.selectedMedicineId) renderSearchView();
      if (state.activeTab === 'pharmacies') loadPharmaciesList();
    });

    document.getElementById('gpsBtn').addEventListener('click', () => {
      const btn = document.getElementById('gpsBtn');
      if (!navigator.geolocation) {
        U.showToast('Geolocation is not supported in this browser.', 'error');
        return;
      }
      btn.textContent = 'Locating...';
      navigator.geolocation.getCurrentPosition(
        pos => {
          state.location = { lat: pos.coords.latitude, lng: pos.coords.longitude, name: 'My GPS Location', isGps: true };
          btn.textContent = 'GPS Active';
          U.showToast('Using your GPS coordinates for distances!', 'success');
          if (state.activeTab === 'search' && state.selectedMedicineId) renderSearchView();
          if (state.activeTab === 'pharmacies') loadPharmaciesList();
        },
        () => {
          btn.textContent = 'Use GPS';
          U.showToast('Location permission unavailable. Using selected area.');
        },
        { timeout: 8000 }
      );
    });

    // Search controls
    const searchInput = document.getElementById('mainSearchInput');
    const clearBtn = document.getElementById('searchClearBtn');
    const debounced = U.debounce(() => renderSearchView(), 180);

    document.getElementById('categoryChips').addEventListener('click', e => {
      const chip = e.target.closest('.filter-chip');
      if (!chip) return;
      state.searchCategory = chip.dataset.category;
      state.selectedMedicineId = null;
      document.querySelectorAll('#categoryChips .filter-chip').forEach(c => {
        c.classList.toggle('active', c.dataset.category === state.searchCategory);
      });
      renderSearchView();
    });

    searchInput.addEventListener('input', () => {
      state.searchQuery = searchInput.value;
      state.selectedMedicineId = null;
      clearBtn.hidden = !state.searchQuery.trim();
      debounced();
    });

    clearBtn.addEventListener('click', () => {
      searchInput.value = '';
      state.searchQuery = '';
      state.selectedMedicineId = null;
      clearBtn.hidden = true;
      renderSearchView();
      searchInput.focus();
    });

    document.getElementById('stockFilterToggle').addEventListener('change', e => {
      state.searchInStockOnly = e.target.checked;
      renderSearchView();
    });

    document.getElementById('rxFilterSelect').addEventListener('change', e => {
      state.searchRx = e.target.value;
      state.selectedMedicineId = null;
      renderSearchView();
    });

    document.getElementById('medSortSelect').addEventListener('change', e => {
      state.searchSort = e.target.value;
      state.selectedMedicineId = null;
      renderSearchView();
    });

    document.querySelectorAll('.suggest-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        searchInput.value = btn.dataset.search;
        state.searchQuery = btn.dataset.search;
        state.selectedMedicineId = null;
        clearBtn.hidden = false;
        renderSearchView();
      });
    });
  }

  function switchTab(tabName) {
    state.activeTab = tabName;
    document.querySelectorAll('.nav-tab').forEach(btn => {
      btn.classList.toggle('active', btn.dataset.tab === tabName);
    });
    document.querySelectorAll('.tab-panel').forEach(panel => {
      panel.classList.toggle('active', panel.id === `tab-${tabName}`);
    });
    if (tabName === 'search') renderSearchView();
    else if (tabName === 'pharmacies') renderPharmaciesTab();
    else if (tabName === 'portal') renderPortalView();
  }

  // =========================================================================
  // TAB: FIND MEDICINE
  // =========================================================================
  async function renderSearchView() {
    const container = document.getElementById('searchResultsContainer');
    if (state.selectedMedicineId) {
      await renderMedicineDetail(state.selectedMedicineId, container);
      return;
    }

    try {
      const data = await API.listMedicines({
        q: state.searchQuery.trim(),
        category: state.searchCategory,
        inStockOnly: state.searchInStockOnly ? 'true' : 'false',
        rx: state.searchRx,
        sort: state.searchSort
      });

      if (data.items.length === 0) {
        container.innerHTML = `
          <div class="empty-state">
            <div class="empty-icon">🔍</div>
            <h3 class="empty-title">No medicines found</h3>
            <p class="empty-text">${state.searchInStockOnly ? 'No pharmacies have published matching in-stock items yet. Try unchecking "In-Stock Only".' : 'Try searching by active generic salt or clearing filters.'}</p>
            <button type="button" class="btn-primary" id="resetMedFiltersBtn">Reset Filters</button>
          </div>
        `;
        document.getElementById('resetMedFiltersBtn').addEventListener('click', () => {
          state.searchQuery = '';
          state.searchCategory = 'All Categories';
          state.searchInStockOnly = false;
          state.searchRx = 'all';
          document.getElementById('mainSearchInput').value = '';
          document.getElementById('searchClearBtn').hidden = true;
          document.getElementById('stockFilterToggle').checked = false;
          document.getElementById('rxFilterSelect').value = 'all';
          document.querySelectorAll('#categoryChips .filter-chip').forEach(c => c.classList.toggle('active', c.dataset.category === 'All Categories'));
          renderSearchView();
        });
        return;
      }

      container.innerHTML = `
        <div class="section-subheading">
          <span>Showing <strong>${data.total}</strong> medicines</span>
          <span class="timestamp-text">${data.pharmaciesCount} participating pharmac${data.pharmaciesCount === 1 ? 'y' : 'ies'}</span>
        </div>
        <div class="listings-grid">
          ${data.items.map(med => `
            <article class="pharmacy-card clickable" data-med-id="${esc(med.id)}">
              <div>
                <div class="card-top-row">
                  <div>
                    <h3 class="card-pharm-name" style="color:var(--primary)">${esc(med.brandName)}</h3>
                    <div class="timestamp-text">${esc(med.genericName)} • ${esc(med.strength)}</div>
                  </div>
                  <span class="badge ${med.rxRequired ? 'badge-rx' : 'badge-otc'}">${med.rxRequired ? 'Rx' : 'OTC'}</span>
                </div>
                <p style="font-size:0.82rem;color:var(--text-soft);margin:0.48rem 0 0.72rem">${esc(med.description)}</p>
                <div class="card-info-pills">
                  <span class="info-tag badge-category">${esc(med.category)}</span>
                  <span class="info-tag badge-form">${esc(med.dosageForm)}</span>
                  ${med.bestPrice !== null ? `<span class="info-tag info-tag-price">From ${esc(U.formatInr(med.bestPrice))}</span>` : ''}
                </div>
              </div>
              <div class="card-footer">
                <div>
                  ${med.inStockCount > 0
                    ? `<span class="stock-pill in_stock">In stock at ${med.inStockCount}</span>`
                    : (med.lowStockCount > 0
                      ? `<span class="stock-pill low_stock">Low stock at ${med.lowStockCount}</span>`
                      : `<span class="stock-pill out_of_stock">Not listed yet</span>`)}
                </div>
                <button type="button" class="btn-outline-sm">Check Stores →</button>
              </div>
            </article>
          `).join('')}
        </div>
      `;

      container.querySelectorAll('[data-med-id]').forEach(el => {
        el.addEventListener('click', () => {
          state.selectedMedicineId = el.dataset.medId;
          renderSearchView();
          window.scrollTo({ top: 0, behavior: 'smooth' });
        });
      });
    } catch (err) {
      if (err.status === 401) return showAuthScreen('Your session expired. Please sign in again.');
      container.innerHTML = `<div class="empty-state">${esc(err.message)}</div>`;
    }
  }

  async function renderMedicineDetail(medId, container) {
    try {
      const data = await API.getMedicine(medId, {
        lat: state.location.lat,
        lng: state.location.lng,
        inStockOnly: state.searchInStockOnly ? 'true' : 'false'
      });
      const { medicine: med, listings, alternatives } = data;

      container.innerHTML = `
        <div style="margin-bottom:0.85rem">
          <button type="button" class="btn-ghost-sm" id="backToCatalogBtn">← Back to All Medicines</button>
        </div>

        <div class="medicine-detail-banner">
          <div class="medicine-meta-top">
            <div>
              <h2 class="med-brand-title">${esc(med.brandName)}</h2>
              <div class="med-generic-subtitle">Generic Formula: <strong>${esc(med.genericName)}</strong> (${esc(med.strength)})</div>
            </div>
            <div class="med-badges">
              <span class="badge ${med.rxRequired ? 'badge-rx' : 'badge-otc'}">${med.rxRequired ? 'Rx Required' : 'OTC'}</span>
              <span class="badge badge-category">${esc(med.category)}</span>
              <span class="badge badge-form">${esc(med.dosageForm)}</span>
            </div>
          </div>

          <p class="medicine-desc">${esc(med.description)} <em>Manufacturer: ${esc(med.manufacturer)}</em></p>

          ${alternatives.length > 0 ? `
            <div class="alternatives-container">
              <div class="alternatives-header">✨ Generic Substitutes &amp; Equivalent Brands (Same Active Molecule):</div>
              <div class="alternatives-chips-list">
                ${alternatives.map(alt => `
                  <button type="button" class="alt-chip" data-alt-id="${esc(alt.medicine.id)}">
                    <strong>${esc(alt.medicine.brandName)}</strong>
                    <span class="timestamp-text">(${esc(alt.medicine.strength)})</span>
                    ${alt.bestPrice !== null ? `<span class="timestamp-text">${esc(U.formatInr(alt.bestPrice))}</span>` : ''}
                    <span class="alt-stock-indicator ${alt.inStockCount > 0 ? 'alt-stock-in' : 'alt-stock-none'}">
                      ${alt.inStockCount > 0 ? `${alt.inStockCount} in stock` : 'Not stocked'}
                    </span>
                  </button>
                `).join('')}
              </div>
            </div>
          ` : ''}
        </div>

        <div class="section-subheading">
          <span>Pharmacy Availability (${listings.length} store${listings.length === 1 ? '' : 's'})</span>
          <span class="timestamp-text">Sorted by stock status, distance from ${esc(state.location.name)}, then price</span>
        </div>

        ${listings.length === 0 ? `
          <div class="empty-state">
            <div class="empty-icon">🏪</div>
            <h3 class="empty-title">No pharmacies currently list ${esc(med.brandName)}</h3>
            <p class="empty-text">${state.user?.role === 'pharmacy' ? 'Publish this medicine from your Pharmacy Portal so users can find it.' : 'Check one of the equivalent brands above or check back once participating pharmacies update stock.'}</p>
          </div>
        ` : `
          <div class="listings-grid">
            ${listings.map(l => {
              const p = l.pharmacy;
              const fw = U.getFreshnessWarning(l.updatedAt);
              return `
                <article class="pharmacy-card">
                  <div>
                    <div class="card-top-row">
                      <div>
                        <h4 class="card-pharm-name">${esc(p.name)}</h4>
                        <div class="card-address-block">📍 ${esc(p.address)}</div>
                      </div>
                      <span class="stock-pill ${esc(l.status)}">${esc(U.statusLabel(l.status))}</span>
                    </div>
                    <div class="stock-qty-text">
                      ${l.status === 'in_stock' ? `📦 ${l.quantity} units available` : (l.status === 'low_stock' ? `⚠️ Only ${l.quantity} units left` : '❌ 0 units available')}
                    </div>
                    <div class="card-info-pills">
                      ${l.distance != null ? `<span class="info-tag info-tag-distance">🚗 ${l.distance} km away</span>` : ''}
                      <span class="info-tag info-tag-price">${esc(U.formatInr(l.price))}</span>
                      <span class="info-tag">🕒 ${esc(p.hours)}</span>
                      <a class="info-tag" href="tel:${esc(p.phone)}">📞 ${esc(p.phone)}</a>
                      <a class="info-tag" href="${esc(U.directionsUrl(p.lat, p.lng, p.address))}" target="_blank" rel="noopener">🗺️ Directions</a>
                    </div>
                    ${l.batchNo || l.expiryDate ? `<div class="timestamp-text" style="margin-bottom:0.4rem">${l.batchNo ? `Batch: ${esc(l.batchNo)}` : ''}${l.batchNo && l.expiryDate ? ' • ' : ''}${l.expiryDate ? `Exp: ${esc(l.expiryDate)}` : ''}</div>` : ''}
                    ${fw ? `<div class="freshness-warning ${fw.severe ? 'severe' : ''}">⚠️ ${esc(fw.text)}</div>` : ''}
                    ${l.notes ? `<div class="note-box">💬 ${esc(l.notes)}</div>` : ''}
                  </div>
                  <div class="card-footer">
                    <span class="timestamp-text">Updated ${esc(U.formatRelativeTime(l.updatedAt))}</span>
                    <div class="card-action-btns">
                      <button type="button" class="btn-outline-sm history-btn" data-pharm-id="${esc(p.id)}" data-med-id="${esc(med.id)}">Stock History</button>
                      <button type="button" class="btn-primary-sm view-pharm-btn" data-pharm-id="${esc(p.id)}">Inspect Store →</button>
                    </div>
                  </div>
                </article>
              `;
            }).join('')}
          </div>
        `}
      `;

      document.getElementById('backToCatalogBtn').addEventListener('click', () => {
        state.selectedMedicineId = null;
        renderSearchView();
      });
      container.querySelectorAll('.alt-chip').forEach(btn => {
        btn.addEventListener('click', () => {
          state.selectedMedicineId = btn.dataset.altId;
          renderSearchView();
        });
      });
      container.querySelectorAll('.history-btn').forEach(btn => {
        btn.addEventListener('click', () => openHistoryModal(btn.dataset.pharmId, btn.dataset.medId));
      });
      container.querySelectorAll('.view-pharm-btn').forEach(btn => {
        btn.addEventListener('click', () => {
          state.selectedPharmacyId = btn.dataset.pharmId;
          switchTab('pharmacies');
        });
      });
    } catch (err) {
      container.innerHTML = `<div class="empty-state">${esc(err.message)}</div>`;
    }
  }

  async function openHistoryModal(pharmacyId, medicineId) {
    try {
      const data = await API.getHistory(pharmacyId, medicineId);
      openModal('📈 Stock Update Audit History', `
        <div style="margin-bottom:1rem">
          <div style="font-weight:800;color:var(--text-strong)">${esc(data.medicine.brandName)} at ${esc(data.pharmacy.name)}</div>
          ${data.listing ? `<div style="margin-top:0.3rem"><span class="stock-pill ${esc(data.listing.status)}">${esc(U.statusLabel(data.listing.status))} • ${data.listing.quantity} units • ${esc(U.formatInr(data.listing.price))}</span></div>` : ''}
        </div>
        ${data.history.length === 0 ? '<p class="timestamp-text">No history entries yet.</p>' : `
          <ul class="history-timeline">
            ${data.history.map(h => `
              <li class="history-item">
                <div class="history-dot"></div>
                <div class="history-time">${esc(new Date(h.timestamp).toLocaleString())} (${esc(U.formatRelativeTime(h.timestamp))})</div>
                <div class="history-desc">${esc(h.action)}</div>
                <div class="history-meta">Qty: ${h.quantity} • ${esc(U.statusLabel(h.status))} • ${esc(U.formatInr(h.price))}</div>
              </li>
            `).join('')}
          </ul>
        `}
      `);
    } catch (err) {
      U.showToast(err.message, 'error');
    }
  }

  // =========================================================================
  // TAB: PHARMACIES DIRECTORY
  // =========================================================================
  function initPharmControlsOnce() {
    if (state.pharmControlsBound) return;
    state.pharmControlsBound = true;
    const debounced = U.debounce(() => loadPharmaciesList(), 180);
    document.getElementById('pharmacySearchInput').addEventListener('input', e => {
      state.pharmSearch = e.target.value;
      debounced();
    });
    document.getElementById('pharmacyFilterSelect').addEventListener('change', e => {
      state.pharmFilter = e.target.value;
      loadPharmaciesList();
    });
    document.getElementById('toggleMapBtn').addEventListener('click', () => {
      state.showMap = !state.showMap;
      document.getElementById('pharmacyMapWrapper').hidden = !state.showMap;
      if (state.showMap) renderProximityMap();
    });
  }

  async function renderPharmaciesTab() {
    initPharmControlsOnce();
    await loadPharmaciesList();
  }

  async function loadPharmaciesList() {
    const listEl = document.getElementById('pharmaciesListContainer');
    const paneEl = document.getElementById('pharmacyInventoryPane');
    try {
      const data = await API.listPharmacies({
        q: state.pharmSearch.trim(),
        filter: state.pharmFilter,
        lat: state.location.lat,
        lng: state.location.lng
      });
      state.pharmaciesList = data.items;

      if (data.items.length === 0) {
        listEl.innerHTML = `<div class="empty-state" style="padding:1.4rem">No pharmacies found.</div>`;
        paneEl.dataset.pharmacyId = '';
        paneEl.innerHTML = `
          <div class="empty-state">
            <div class="empty-icon">🏥</div>
            <h3 class="empty-title">No Participating Pharmacies Yet</h3>
            <p class="empty-text">${state.pharmSearch ? 'No pharmacy matched your search criteria.' : 'Pharmacies that sign up via "As Pharmacy" appear here automatically along with their live inventory.'}</p>
          </div>
        `;
        if (state.showMap) renderProximityMap();
        return;
      }

      if (!state.selectedPharmacyId || !data.items.some(p => p.id === state.selectedPharmacyId)) {
        state.selectedPharmacyId = data.items[0].id;
      }

      listEl.innerHTML = data.items.map(p => `
        <div class="pharmacy-list-item ${p.id === state.selectedPharmacyId ? 'active' : ''}" data-pharm-id="${esc(p.id)}">
          <div class="pli-title">${esc(p.name)}</div>
          <div class="pli-address">📍 ${esc(p.address)}</div>
          <div class="pli-tags">
            ${p.distance != null ? `<span class="info-tag info-tag-distance">🚗 ${p.distance} km</span>` : ''}
            <span class="info-tag">${esc(p.hours)}</span>
            <span class="info-tag badge-category">💊 ${p.inStockCount} in stock</span>
          </div>
        </div>
      `).join('');

      listEl.querySelectorAll('.pharmacy-list-item').forEach(el => {
        el.addEventListener('click', () => {
          state.selectedPharmacyId = el.dataset.pharmId;
          listEl.querySelectorAll('.pharmacy-list-item').forEach(i => i.classList.toggle('active', i.dataset.pharmId === state.selectedPharmacyId));
          loadSelectedPharmacyPane();
          if (state.showMap) renderProximityMap();
        });
      });

      if (state.showMap) renderProximityMap();
      await loadSelectedPharmacyPane();
    } catch (err) {
      if (err.status === 401) return showAuthScreen('Your session expired. Please sign in again.');
      listEl.innerHTML = `<div class="empty-state">${esc(err.message)}</div>`;
    }
  }

  function renderProximityMap() {
    const wrap = document.getElementById('pharmacyMapWrapper');
    if (!wrap || !state.showMap) return;
    const pts = state.pharmaciesList.filter(p => Number.isFinite(p.lat) && Number.isFinite(p.lng));
    const uLat = state.location.lat;
    const uLng = state.location.lng;
    const minLat = Math.min(uLat, ...pts.map(p => p.lat)) - 0.015;
    const maxLat = Math.max(uLat, ...pts.map(p => p.lat)) + 0.015;
    const minLng = Math.min(uLng, ...pts.map(p => p.lng)) - 0.015;
    const maxLng = Math.max(uLng, ...pts.map(p => p.lng)) + 0.015;
    const W = 800, H = 280, pad = 28;
    const toX = lng => pad + ((lng - minLng) / Math.max(0.001, maxLng - minLng)) * (W - pad * 2);
    const toY = lat => H - pad - ((lat - minLat) / Math.max(0.001, maxLat - minLat)) * (H - pad * 2);
    const ux = toX(uLng), uy = toY(uLat);

    wrap.innerHTML = `
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:0.45rem;flex-wrap:wrap;gap:0.4rem">
        <strong style="font-size:0.84rem">📍 Proximity Map relative to ${esc(state.location.name)}</strong>
        <span class="timestamp-text">Click a pin to inspect that pharmacy</span>
      </div>
      <svg class="proximity-map-svg" viewBox="0 0 ${W} ${H}" role="img" aria-label="Pharmacy proximity map">
        <defs><pattern id="grid" width="40" height="40" patternUnits="userSpaceOnUse"><path d="M 40 0 L 0 0 0 40" fill="none" stroke="currentColor" stroke-opacity="0.08" stroke-width="1"/></pattern></defs>
        <rect width="${W}" height="${H}" fill="url(#grid)" />
        <circle cx="${ux}" cy="${uy}" r="48" fill="#0284c7" fill-opacity="0.08" stroke="#0284c7" stroke-opacity="0.28" stroke-dasharray="4 4"/>
        ${pts.map(p => {
          const px = toX(p.lng), py = toY(p.lat), sel = p.id === state.selectedPharmacyId;
          return `<g class="map-pin" data-pharm-id="${esc(p.id)}" style="cursor:pointer">
            <circle cx="${px}" cy="${py}" r="${sel ? 9 : 6.5}" fill="${sel ? '#0284c7' : '#16a34a'}" stroke="#fff" stroke-width="2"/>
            <text x="${px + 10}" y="${py + 4}" font-size="11" font-weight="${sel ? '800' : '600'}" fill="currentColor">${esc(p.name.slice(0, 22))}</text>
          </g>`;
        }).join('')}
        <g><circle cx="${ux}" cy="${uy}" r="8" fill="#ef4444" stroke="#fff" stroke-width="2.5"/><text x="${ux + 11}" y="${uy + 4}" font-size="11" font-weight="800" fill="#ef4444">You</text></g>
      </svg>
    `;
    wrap.querySelectorAll('.map-pin').forEach(pin => {
      pin.addEventListener('click', () => {
        state.selectedPharmacyId = pin.dataset.pharmId;
        document.querySelectorAll('.pharmacy-list-item').forEach(i => i.classList.toggle('active', i.dataset.pharmId === state.selectedPharmacyId));
        renderProximityMap();
        loadSelectedPharmacyPane();
      });
    });
  }

  async function loadSelectedPharmacyPane() {
    const pane = document.getElementById('pharmacyInventoryPane');
    if (!state.selectedPharmacyId) return;
    try {
      const [invData, detailData] = await Promise.all([
        API.getPharmacyInventory(state.selectedPharmacyId, {
          lat: state.location.lat,
          lng: state.location.lng,
          q: state.invSearch,
          category: state.invCategory,
          stock: state.invStock,
          sort: state.invSort
        }),
        API.getPharmacy(state.selectedPharmacyId)
      ]);
      const p = invData.pharmacy;
      const s = invData.summary;

      if (pane.dataset.pharmacyId !== p.id) {
        pane.dataset.pharmacyId = p.id;
        pane.innerHTML = `
          <div class="pip-header" id="pipHeaderSlot"></div>
          <div class="inventory-controls">
            <input type="text" class="inv-search-input" id="pharmacyInvSearchInput" placeholder="Search medicine brand or active salt..." value="${esc(state.invSearch)}" />
            <select class="pharmacy-filter-select" id="pharmacyInvCategorySelect">
              ${state.categories.map(c => `<option value="${esc(c)}" ${c === state.invCategory ? 'selected' : ''}>${esc(c)}</option>`).join('')}
            </select>
            <select class="pharmacy-filter-select" id="pharmacyInvStockSelect">
              <option value="all" ${state.invStock === 'all' ? 'selected' : ''}>All Statuses</option>
              <option value="in_stock" ${state.invStock === 'in_stock' ? 'selected' : ''}>In Stock</option>
              <option value="low_stock" ${state.invStock === 'low_stock' ? 'selected' : ''}>Low Stock</option>
              <option value="out_of_stock" ${state.invStock === 'out_of_stock' ? 'selected' : ''}>Out of Stock</option>
            </select>
            <select class="pharmacy-filter-select" id="pharmacyInvSortSelect">
              <option value="status" ${state.invSort === 'status' ? 'selected' : ''}>Sort: Stock</option>
              <option value="name" ${state.invSort === 'name' ? 'selected' : ''}>Sort: Name</option>
              <option value="price_asc" ${state.invSort === 'price_asc' ? 'selected' : ''}>Sort: Price</option>
              <option value="updated" ${state.invSort === 'updated' ? 'selected' : ''}>Sort: Freshest</option>
            </select>
          </div>
          <div id="pipTableSlot"></div>
          <div class="reviews-section" id="pipReviewsSlot"></div>
        `;
        const debounced = U.debounce(() => refreshInvRows(), 180);
        document.getElementById('pharmacyInvSearchInput').addEventListener('input', e => { state.invSearch = e.target.value; debounced(); });
        document.getElementById('pharmacyInvCategorySelect').addEventListener('change', e => { state.invCategory = e.target.value; refreshInvRows(); });
        document.getElementById('pharmacyInvStockSelect').addEventListener('change', e => { state.invStock = e.target.value; refreshInvRows(); });
        document.getElementById('pharmacyInvSortSelect').addEventListener('change', e => { state.invSort = e.target.value; refreshInvRows(); });
      }

      document.getElementById('pipHeaderSlot').innerHTML = `
        <div class="pip-title-row">
          <div>
            <h2 class="pip-name">${esc(p.name)}</h2>
            <div class="timestamp-text" style="margin-top:0.2rem">📍 ${esc(p.address)}${p.distance != null ? ` • <strong>${p.distance} km away</strong>` : ''}</div>
          </div>
          <a class="btn-outline-sm" href="${esc(U.directionsUrl(p.lat, p.lng, p.address))}" target="_blank" rel="noopener">🗺️ Directions</a>
        </div>
        <div class="pip-details-grid">
          <div class="pip-detail-item"><strong>Phone:</strong> <a href="tel:${esc(p.phone)}">${esc(p.phone)}</a></div>
          <div class="pip-detail-item"><strong>Hours:</strong> ${esc(p.hours)}</div>
          <div class="pip-detail-item"><strong>Pharmacist:</strong> ${esc(p.pharmacistName)}</div>
          <div class="pip-detail-item"><strong>License:</strong> <code>${esc(p.licenseNo)}</code></div>
          <div class="pip-detail-item"><strong>Delivery:</strong> ${p.homeDelivery ? 'Home delivery available' : 'In-store pickup only'}</div>
          <div class="pip-detail-item"><strong>Rating:</strong> ${p.rating > 0 ? `${esc(U.formatStars(p.rating))} ${p.rating}/5 (${p.reviewsCount})` : 'No reviews yet'}</div>
        </div>
        <div class="kpi-row">
          <div class="kpi-card"><span class="kpi-label">Listed</span><span class="kpi-value">${s.total}</span></div>
          <div class="kpi-card"><span class="kpi-label" style="color:var(--success-fg)">In Stock</span><span class="kpi-value" style="color:var(--success-fg)">${s.inStock}</span></div>
          <div class="kpi-card"><span class="kpi-label" style="color:var(--warning-fg)">Low Stock</span><span class="kpi-value" style="color:var(--warning-fg)">${s.lowStock}</span></div>
          <div class="kpi-card"><span class="kpi-label" style="color:var(--danger-fg)">Out</span><span class="kpi-value" style="color:var(--danger-fg)">${s.outOfStock}</span></div>
        </div>
      `;

      renderInvRows(invData.items, p.name);
      renderReviews(p, detailData.reviews || []);
    } catch (err) {
      pane.innerHTML = `<div class="empty-state">${esc(err.message)}</div>`;
    }
  }

  async function refreshInvRows() {
    if (!state.selectedPharmacyId) return;
    try {
      const invData = await API.getPharmacyInventory(state.selectedPharmacyId, {
        q: state.invSearch,
        category: state.invCategory,
        stock: state.invStock,
        sort: state.invSort
      });
      renderInvRows(invData.items, invData.pharmacy.name);
    } catch (err) {
      U.showToast(err.message, 'error');
    }
  }

  function renderInvRows(items, pharmName) {
    const slot = document.getElementById('pipTableSlot');
    if (!slot) return;
    if (items.length === 0) {
      slot.innerHTML = `<div class="empty-state" style="padding:1.6rem"><p>No medicines listed matching current filters at ${esc(pharmName)}.</p></div>`;
      return;
    }
    slot.innerHTML = `
      <div class="inv-table-wrapper">
        <table class="inv-table">
          <thead><tr><th>Medicine</th><th>Category</th><th>Status</th><th>Qty</th><th>Price</th><th>Updated</th><th>Action</th></tr></thead>
          <tbody>
            ${items.map(item => {
              const m = item.medicine;
              const fw = U.getFreshnessWarning(item.updatedAt);
              return `
                <tr>
                  <td>
                    <strong>${esc(m.brandName)}</strong>
                    <div class="timestamp-text">${esc(m.genericName)} • ${esc(m.strength)}</div>
                    <span class="badge ${m.rxRequired ? 'badge-rx' : 'badge-otc'}" style="margin-top:0.2rem">${m.rxRequired ? 'Rx' : 'OTC'}</span>
                  </td>
                  <td><span class="info-tag badge-category">${esc(m.category)}</span></td>
                  <td><span class="stock-pill ${esc(item.status)}">${esc(U.statusLabel(item.status))}</span></td>
                  <td><strong>${item.quantity}</strong></td>
                  <td><strong>${esc(U.formatInr(item.price))}</strong></td>
                  <td><div class="timestamp-text">${esc(U.formatRelativeTime(item.updatedAt))}</div>${fw ? `<span class="badge badge-warn">${fw.severe ? '>72h' : '>24h'}</span>` : ''}</td>
                  <td><button type="button" class="btn-outline-sm cmp-btn" data-med-id="${esc(m.id)}">Compare</button></td>
                </tr>
              `;
            }).join('')}
          </tbody>
        </table>
      </div>
    `;
    slot.querySelectorAll('.cmp-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        state.selectedMedicineId = btn.dataset.medId;
        switchTab('search');
      });
    });
  }

  function renderReviews(pharmacy, reviews) {
    const slot = document.getElementById('pipReviewsSlot');
    if (!slot) return;
    slot.innerHTML = `
      <div class="section-subheading">
        <span>Reviews (${reviews.length})</span>
        ${state.user?.role === 'user' ? '<button type="button" class="btn-outline-sm" id="addReviewBtn">✍️ Write Review</button>' : ''}
      </div>
      ${reviews.length === 0 ? '<p class="timestamp-text">No reviews yet.</p>' : reviews.map(r => `
        <div class="review-card">
          <div class="review-head"><strong>${esc(r.reviewerName)}</strong><span style="color:#f59e0b">${esc(U.formatStars(r.rating))}</span></div>
          <div style="font-size:0.84rem;color:var(--text-soft)">${esc(r.comment)}</div>
          <div class="timestamp-text" style="margin-top:0.2rem">${esc(U.formatRelativeTime(r.createdAt))}</div>
        </div>
      `).join('')}
    `;
    const btn = document.getElementById('addReviewBtn');
    if (btn) {
      btn.addEventListener('click', () => {
        openModal(`Review ${pharmacy.name}`, `
          <form id="revForm">
            <div class="form-group">
              <label class="form-label">Rating</label>
              <select id="revRating" class="form-control">
                <option value="5">5 - Excellent</option>
                <option value="4">4 - Good</option>
                <option value="3">3 - Okay</option>
                <option value="2">2 - Poor</option>
                <option value="1">1 - Very Poor</option>
              </select>
            </div>
            <div class="form-group">
              <label class="form-label">Comment</label>
              <textarea id="revComment" class="form-control" rows="3" placeholder="Share your experience..."></textarea>
            </div>
            <div class="modal-footer-bar">
              <button type="button" class="btn-secondary close-modal-btn">Cancel</button>
              <button type="submit" class="btn-primary">Submit Review</button>
            </div>
          </form>
        `, {
          onMount: body => {
            body.querySelector('#revForm').addEventListener('submit', async e => {
              e.preventDefault();
              try {
                await API.addReview(pharmacy.id, {
                  rating: Number(body.querySelector('#revRating').value),
                  comment: body.querySelector('#revComment').value
                });
                closeModal();
                U.showToast('Review submitted!', 'success');
                loadSelectedPharmacyPane();
              } catch (err) {
                U.showToast(err.message, 'error');
              }
            });
          }
        });
      });
    }
  }

  // =========================================================================
  // TAB: MY PHARMACY PORTAL (Role: pharmacy)
  // =========================================================================
  async function renderPortalView() {
    const container = document.getElementById('tab-portal');
    if (!state.user || state.user.role !== 'pharmacy') return;

    try {
      const data = await API.portalOverview({ q: state.portalSearch, stock: state.portalStock });
      const p = data.pharmacy;
      const s = data.summary;
      state.pharmacy = p;
      document.getElementById('headerUserName').textContent = p.name;

      container.innerHTML = `
        <div class="portal-card">
          <div class="pip-title-row">
            <div>
              <div class="kpi-label" style="color:var(--primary)">My Pharmacy Portal</div>
              <h2 class="pip-name">${esc(p.name)}</h2>
              <div class="timestamp-text">${esc(p.email)} • ${esc(p.pharmacistName)} • ${esc(p.hours)} • License: <code>${esc(p.licenseNo)}</code></div>
            </div>
            <div style="display:flex;gap:0.45rem;flex-wrap:wrap">
              <button type="button" class="btn-primary" id="addExistingMedBtn">+ Stock Medicine</button>
              <button type="button" class="btn-secondary" id="addNewMedBtn">+ New Medicine</button>
              <a class="btn-outline-sm" href="/api/portal/inventory/export">⬇ CSV Export</a>
              <button type="button" class="btn-outline-sm" id="importCsvBtn">⬆ CSV Import</button>
              <button type="button" class="btn-outline-sm" id="editProfileBtn">⚙️ Edit Profile</button>
            </div>
          </div>

          <div class="kpi-row">
            <div class="kpi-card"><span class="kpi-label">Listed</span><span class="kpi-value">${s.total}</span></div>
            <div class="kpi-card"><span class="kpi-label" style="color:var(--success-fg)">In Stock</span><span class="kpi-value" style="color:var(--success-fg)">${s.inStock}</span></div>
            <div class="kpi-card"><span class="kpi-label" style="color:var(--warning-fg)">Low Stock</span><span class="kpi-value" style="color:var(--warning-fg)">${s.lowStock}</span></div>
            <div class="kpi-card"><span class="kpi-label" style="color:var(--danger-fg)">Out</span><span class="kpi-value" style="color:var(--danger-fg)">${s.outOfStock}</span></div>
          </div>
        </div>

        <div class="section-subheading">
          <span>Your Inventory (${data.inventory.length} items)</span>
          <div style="display:flex;gap:0.5rem;flex-wrap:wrap">
            <input type="text" id="portalSearchInput" class="inv-search-input" style="max-width:250px" placeholder="Search your inventory..." value="${esc(state.portalSearch)}" />
            <select id="portalStockFilter" class="pharmacy-filter-select">
              <option value="all" ${state.portalStock === 'all' ? 'selected' : ''}>All Statuses</option>
              <option value="in_stock" ${state.portalStock === 'in_stock' ? 'selected' : ''}>In Stock</option>
              <option value="low_stock" ${state.portalStock === 'low_stock' ? 'selected' : ''}>Low Stock</option>
              <option value="out_of_stock" ${state.portalStock === 'out_of_stock' ? 'selected' : ''}>Out of Stock</option>
            </select>
          </div>
        </div>

        <div id="portalTableSlot">
          ${renderPortalTable(data.inventory)}
        </div>
      `;

      document.getElementById('addExistingMedBtn').addEventListener('click', () => openAddExistingModal(data.unstockedMedicines));
      document.getElementById('addNewMedBtn').addEventListener('click', openNewMedicineModal);
      document.getElementById('importCsvBtn').addEventListener('click', openCsvImportModal);
      document.getElementById('editProfileBtn').addEventListener('click', () => openEditProfileModal(p));

      const debounced = U.debounce(async () => {
        const refreshed = await API.portalOverview({ q: state.portalSearch, stock: state.portalStock });
        const slot = document.getElementById('portalTableSlot');
        if (slot) {
          slot.innerHTML = renderPortalTable(refreshed.inventory);
          bindPortalRowActions(refreshed.inventory);
        }
      }, 180);

      document.getElementById('portalSearchInput').addEventListener('input', e => { state.portalSearch = e.target.value; debounced(); });
      document.getElementById('portalStockFilter').addEventListener('change', e => { state.portalStock = e.target.value; renderPortalView(); });
      bindPortalRowActions(data.inventory);
    } catch (err) {
      if (err.status === 401) return showAuthScreen('Your session expired. Please sign in again.');
      container.innerHTML = `<div class="empty-state">${esc(err.message)}</div>`;
    }
  }

  function renderPortalTable(items) {
    if (items.length === 0) {
      return `
        <div class="empty-state">
          <div class="empty-icon">📦</div>
          <h3 class="empty-title">No Medicines Listed Yet</h3>
          <p class="empty-text">Click <strong>+ Stock Medicine</strong> to publish medicines from the catalogue, or <strong>+ New Medicine</strong> to register a new formulation.</p>
        </div>
      `;
    }
    return `
      <div class="inv-table-wrapper">
        <table class="inv-table">
          <thead><tr><th>Medicine</th><th>Status</th><th>Qty</th><th>Price</th><th>Batch / Expiry</th><th>Updated</th><th>Actions</th></tr></thead>
          <tbody>
            ${items.map(i => `
              <tr>
                <td><strong>${esc(i.medicine.brandName)}</strong><div class="timestamp-text">${esc(i.medicine.genericName)} • ${esc(i.medicine.strength)}</div></td>
                <td><span class="stock-pill ${esc(i.status)}">${esc(U.statusLabel(i.status))}</span></td>
                <td><strong>${i.quantity}</strong></td>
                <td>${esc(U.formatInr(i.price))}</td>
                <td><div class="timestamp-text">${esc(i.batchNo || '—')}</div><div class="timestamp-text">${esc(i.expiryDate || '')}</div></td>
                <td><span class="timestamp-text">${esc(U.formatRelativeTime(i.updatedAt))}</span></td>
                <td>
                  <div style="display:flex;gap:0.35rem">
                    <button type="button" class="btn-primary-sm edit-stock-btn" data-med-id="${esc(i.medicineId)}">Update</button>
                    <button type="button" class="btn-danger-sm del-stock-btn" data-med-id="${esc(i.medicineId)}" data-med-name="${esc(i.medicine.brandName)}">Remove</button>
                  </div>
                </td>
              </tr>
            `).join('')}
          </tbody>
        </table>
      </div>
    `;
  }

  function bindPortalRowActions(items) {
    document.querySelectorAll('.edit-stock-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        const item = items.find(i => i.medicineId === btn.dataset.medId);
        if (item) openStockModal(item.medicine, item);
      });
    });
    document.querySelectorAll('.del-stock-btn').forEach(btn => {
      btn.addEventListener('click', async () => {
        if (!confirm(`Remove ${btn.dataset.medName} from your inventory?`)) return;
        try {
          await API.deleteListing(btn.dataset.medId);
          U.showToast('Listing removed', 'success');
          refreshStats();
          renderPortalView();
        } catch (err) {
          U.showToast(err.message, 'error');
        }
      });
    });
  }

  function openAddExistingModal(unstocked) {
    if (!unstocked.length) {
      U.showToast('You already list every medicine in the catalogue.');
      return;
    }
    openModal('Stock Medicine from Catalogue', `
      <form id="pickMedForm">
        <div class="form-group">
          <label class="form-label">Select Medicine (${unstocked.length} available)</label>
          <select id="pickMedSelect" class="form-control">
            ${unstocked.map(m => `<option value="${esc(m.id)}">${esc(m.brandName)} — ${esc(m.genericName)} (${esc(m.strength)})</option>`).join('')}
          </select>
        </div>
        <div class="modal-footer-bar">
          <button type="button" class="btn-secondary close-modal-btn">Cancel</button>
          <button type="submit" class="btn-primary">Next: Enter Stock Details →</button>
        </div>
      </form>
    `, {
      onMount: body => {
        body.querySelector('#pickMedForm').addEventListener('submit', e => {
          e.preventDefault();
          const med = unstocked.find(m => m.id === body.querySelector('#pickMedSelect').value);
          if (med) openStockModal(med, null);
        });
      }
    });
  }

  function openStockModal(medicine, existing = null) {
    const l = existing || { status: 'in_stock', quantity: 25, price: 50, batchNo: '', expiryDate: '', notes: '' };
    openModal(`Update Stock: ${medicine.brandName}`, `
      <form id="stockForm">
        <div class="timestamp-text" style="margin-bottom:0.85rem">${esc(medicine.genericName)} (${esc(medicine.strength)})</div>
        <div class="form-row-2">
          <div class="form-group">
            <label class="form-label">Status *</label>
            <select id="stStatus" class="form-control">
              <option value="in_stock" ${l.status === 'in_stock' ? 'selected' : ''}>In Stock</option>
              <option value="low_stock" ${l.status === 'low_stock' ? 'selected' : ''}>Low Stock</option>
              <option value="out_of_stock" ${l.status === 'out_of_stock' ? 'selected' : ''}>Out of Stock</option>
            </select>
          </div>
          <div class="form-group">
            <label class="form-label">Quantity *</label>
            <input type="number" id="stQty" class="form-control" min="0" value="${l.quantity}" required />
          </div>
        </div>
        <div class="form-row-2">
          <div class="form-group">
            <label class="form-label">Price (₹) *</label>
            <input type="number" id="stPrice" class="form-control" min="0.5" step="0.5" value="${l.price}" required />
          </div>
          <div class="form-group">
            <label class="form-label">Batch No</label>
            <input type="text" id="stBatch" class="form-control" value="${esc(l.batchNo || '')}" />
          </div>
        </div>
        <div class="form-row-2">
          <div class="form-group">
            <label class="form-label">Expiry Date</label>
            <input type="date" id="stExpiry" class="form-control" value="${esc(l.expiryDate || '')}" />
          </div>
          <div class="form-group">
            <label class="form-label">Note to Users</label>
            <input type="text" id="stNotes" class="form-control" value="${esc(l.notes || '')}" placeholder="e.g. Fresh batch available" />
          </div>
        </div>
        <div class="modal-footer-bar">
          <button type="button" class="btn-secondary close-modal-btn">Cancel</button>
          <button type="submit" class="btn-primary">Publish Stock</button>
        </div>
      </form>
    `, {
      onMount: body => {
        body.querySelector('#stockForm').addEventListener('submit', async e => {
          e.preventDefault();
          try {
            await API.upsertListing(medicine.id, {
              status: body.querySelector('#stStatus').value,
              quantity: Number(body.querySelector('#stQty').value),
              price: Number(body.querySelector('#stPrice').value),
              batchNo: body.querySelector('#stBatch').value.trim(),
              expiryDate: body.querySelector('#stExpiry').value,
              notes: body.querySelector('#stNotes').value.trim()
            });
            closeModal();
            U.showToast(`Published stock for ${medicine.brandName}!`, 'success');
            refreshStats();
            renderPortalView();
          } catch (err) {
            U.showToast(err.message, 'error');
          }
        });
      }
    });
  }

  function openNewMedicineModal() {
    const cats = state.categories.filter(c => c !== 'All Categories');
    openModal('Register New Medicine', `
      <form id="newMedForm">
        <div class="form-group"><label class="form-label">Brand Name *</label><input type="text" id="nmBrand" class="form-control" required /></div>
        <div class="form-group"><label class="form-label">Generic / Active Salt *</label><input type="text" id="nmGeneric" class="form-control" required /></div>
        <div class="form-row-2">
          <div class="form-group"><label class="form-label">Strength *</label><input type="text" id="nmStrength" class="form-control" required placeholder="e.g. 500 mg" /></div>
          <div class="form-group"><label class="form-label">Category</label><select id="nmCat" class="form-control">${cats.map(c => `<option value="${esc(c)}">${esc(c)}</option>`).join('')}</select></div>
        </div>
        <div class="form-row-2">
          <div class="form-group">
            <label class="form-label">Dosage Form</label>
            <select id="nmForm" class="form-control">
              <option>Tablet</option><option>Capsule</option><option>Syrup / Liquid</option><option>Inhaler</option><option>Ointment / Gel</option><option>Drops</option>
            </select>
          </div>
          <div class="form-group">
            <label class="form-label">Prescription</label>
            <select id="nmRx" class="form-control"><option value="0">OTC</option><option value="1">Rx Required</option></select>
          </div>
        </div>
        <div class="form-group"><label class="form-label">Manufacturer</label><input type="text" id="nmMfr" class="form-control" /></div>
        <div class="form-group"><label class="form-label">Description</label><textarea id="nmDesc" class="form-control" rows="2"></textarea></div>
        <div class="form-row-2">
          <div class="form-group"><label class="form-label">Initial Quantity *</label><input type="number" id="nmQty" class="form-control" min="0" value="20" required /></div>
          <div class="form-group"><label class="form-label">Price (₹) *</label><input type="number" id="nmPrice" class="form-control" min="0.5" step="0.5" value="50" required /></div>
        </div>
        <div class="modal-footer-bar">
          <button type="button" class="btn-secondary close-modal-btn">Cancel</button>
          <button type="submit" class="btn-primary">Add &amp; Publish</button>
        </div>
      </form>
    `, {
      onMount: body => {
        body.querySelector('#newMedForm').addEventListener('submit', async e => {
          e.preventDefault();
          try {
            await API.createMedicine({
              brandName: body.querySelector('#nmBrand').value,
              genericName: body.querySelector('#nmGeneric').value,
              strength: body.querySelector('#nmStrength').value,
              category: body.querySelector('#nmCat').value,
              dosageForm: body.querySelector('#nmForm').value,
              rxRequired: body.querySelector('#nmRx').value === '1',
              manufacturer: body.querySelector('#nmMfr').value,
              description: body.querySelector('#nmDesc').value,
              initialQuantity: Number(body.querySelector('#nmQty').value),
              initialPrice: Number(body.querySelector('#nmPrice').value)
            });
            closeModal();
            U.showToast('New medicine registered and published!', 'success');
            refreshStats();
            renderPortalView();
          } catch (err) {
            U.showToast(err.message, 'error');
          }
        });
      }
    });
  }

  function openCsvImportModal() {
    openModal('⬆ Import Inventory via CSV', `
      <form id="csvForm">
        <p class="timestamp-text" style="margin-bottom:0.75rem">Columns: <code>medicine_id,status,quantity,price,batch_no,expiry_date,notes</code></p>
        <div class="form-group"><label class="form-label">CSV File (optional)</label><input type="file" id="csvFile" accept=".csv,text/csv" class="form-control" /></div>
        <div class="form-group"><label class="form-label">CSV Content *</label><textarea id="csvText" class="form-control" rows="6" required placeholder="medicine_id,status,quantity,price,batch_no,expiry_date,notes&#10;med-1,in_stock,80,24,B101,2028-06-30,Fresh stock"></textarea></div>
        <div class="modal-footer-bar">
          <button type="button" class="btn-secondary close-modal-btn">Cancel</button>
          <button type="submit" class="btn-primary">Import Rows</button>
        </div>
      </form>
    `, {
      onMount: body => {
        body.querySelector('#csvFile').addEventListener('change', async e => {
          const f = e.target.files?.[0];
          if (f) body.querySelector('#csvText').value = await f.text();
        });
        body.querySelector('#csvForm').addEventListener('submit', async e => {
          e.preventDefault();
          try {
            const res = await API.importCsv(body.querySelector('#csvText').value);
            closeModal();
            U.showToast(`Imported ${res.updated}/${res.totalRows} rows (${res.errors.length} errors).`, res.errors.length ? 'info' : 'success');
            refreshStats();
            renderPortalView();
          } catch (err) {
            U.showToast(err.message, 'error');
          }
        });
      }
    });
  }

  function openEditProfileModal(p) {
    openModal('Edit Pharmacy Profile', `
      <form id="profForm">
        <div class="form-group"><label class="form-label">Pharmacy Name *</label><input type="text" id="pfName" class="form-control" required value="${esc(p.name)}" /></div>
        <div class="form-group"><label class="form-label">Pharmacist Name *</label><input type="text" id="pfPharm" class="form-control" required value="${esc(p.pharmacistName)}" /></div>
        <div class="form-group"><label class="form-label">Phone *</label><input type="text" id="pfPhone" class="form-control" required value="${esc(p.phone)}" /></div>
        <div class="form-group"><label class="form-label">Address *</label><input type="text" id="pfAddr" class="form-control" required value="${esc(p.address)}" /></div>
        <div class="form-group"><label class="form-label">Hours</label><input type="text" id="pfHours" class="form-control" value="${esc(p.hours)}" /></div>
        <div style="display:flex;gap:1rem;margin-bottom:0.85rem">
          <label class="toggle-check"><input type="checkbox" id="pf24" ${p.is24x7 ? 'checked' : ''} /> Open 24/7</label>
          <label class="toggle-check"><input type="checkbox" id="pfDel" ${p.homeDelivery ? 'checked' : ''} /> Home Delivery</label>
        </div>
        <div class="modal-footer-bar">
          <button type="button" class="btn-secondary close-modal-btn">Cancel</button>
          <button type="submit" class="btn-primary">Save Changes</button>
        </div>
      </form>
    `, {
      onMount: body => {
        body.querySelector('#profForm').addEventListener('submit', async e => {
          e.preventDefault();
          try {
            await API.updateProfile({
              name: body.querySelector('#pfName').value,
              pharmacistName: body.querySelector('#pfPharm').value,
              phone: body.querySelector('#pfPhone').value,
              address: body.querySelector('#pfAddr').value,
              hours: body.querySelector('#pfHours').value,
              is24x7: body.querySelector('#pf24').checked,
              homeDelivery: body.querySelector('#pfDel').checked
            });
            closeModal();
            U.showToast('Pharmacy profile updated!', 'success');
            renderPortalView();
          } catch (err) {
            U.showToast(err.message, 'error');
          }
        });
      }
    });
  }

  function openChangePasswordModal() {
    openModal('Change Password', `
      <form id="pwForm">
        <div class="form-group"><label class="form-label">Current Password *</label><input type="password" id="cpOld" class="form-control" required /></div>
        <div class="form-group"><label class="form-label">New Password (min 8 chars) *</label><input type="password" id="cpNew" class="form-control" minlength="8" required /></div>
        <div class="modal-footer-bar">
          <button type="button" class="btn-secondary close-modal-btn">Cancel</button>
          <button type="submit" class="btn-primary">Update Password</button>
        </div>
      </form>
    `, {
      onMount: body => {
        body.querySelector('#pwForm').addEventListener('submit', async e => {
          e.preventDefault();
          try {
            await API.changePassword(body.querySelector('#cpOld').value, body.querySelector('#cpNew').value);
            closeModal();
            U.showToast('Password updated!', 'success');
          } catch (err) {
            U.showToast(err.message, 'error');
          }
        });
      }
    });
  }

  // =========================================================================
  // BOOT
  // =========================================================================
  async function init() {
    initTheme();
    initModal();
    initAuthEvents();

    try {
      const session = await API.me();
      if (session && session.authenticated && session.user) {
        enterApp(session);
      } else {
        showAuthScreen();
      }
    } catch {
      showAuthScreen();
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
