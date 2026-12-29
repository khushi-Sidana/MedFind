/**
 * MedFind REST API Client (Netlify Functions / local runner)
 */
(function (global) {
  'use strict';

  async function request(method, path, body = undefined) {
    const headers = {};
    const options = { method, credentials: 'same-origin', headers };
    if (body !== undefined) {
      headers['Content-Type'] = 'application/json';
      options.body = JSON.stringify(body);
    }
    const resp = await fetch(path, options);
    const ct = resp.headers.get('content-type') || '';
    const data = ct.includes('application/json') ? await resp.json() : await resp.text();
    if (!resp.ok) {
      const msg = (data && typeof data === 'object' && data.error) ? data.error : `Request failed (HTTP ${resp.status})`;
      const err = new Error(msg);
      err.status = resp.status;
      throw err;
    }
    return data;
  }

  function qs(params = {}) {
    const sp = new URLSearchParams();
    Object.entries(params).forEach(([k, v]) => {
      if (v !== undefined && v !== null && v !== '') sp.set(k, String(v));
    });
    const s = sp.toString();
    return s ? `?${s}` : '';
  }

  global.MedFindAPI = {
    me: () => request('GET', '/api/auth/me'),
    signup: (payload) => request('POST', '/api/auth/signup', payload),
    login: (payload) => request('POST', '/api/auth/login', payload),
    logout: () => request('POST', '/api/auth/logout'),
    changePassword: (currentPassword, newPassword) =>
      request('POST', '/api/auth/change-password', { currentPassword, newPassword }),
    bootstrap: () => request('GET', '/api/bootstrap'),

    listMedicines: (params) => request('GET', `/api/medicines${qs(params)}`),
    getMedicine: (id, params) => request('GET', `/api/medicines/${encodeURIComponent(id)}${qs(params)}`),
    getHistory: (pharmacyId, medicineId) =>
      request('GET', `/api/listings/${encodeURIComponent(pharmacyId)}/${encodeURIComponent(medicineId)}/history`),

    listPharmacies: (params) => request('GET', `/api/pharmacies${qs(params)}`),
    getPharmacy: (id, params) => request('GET', `/api/pharmacies/${encodeURIComponent(id)}${qs(params)}`),
    getPharmacyInventory: (id, params) =>
      request('GET', `/api/pharmacies/${encodeURIComponent(id)}/inventory${qs(params)}`),
    addReview: (pharmacyId, payload) =>
      request('POST', `/api/pharmacies/${encodeURIComponent(pharmacyId)}/reviews`, payload),

    portalOverview: (params) => request('GET', `/api/portal/overview${qs(params)}`),
    updateProfile: (payload) => request('PATCH', '/api/portal/profile', payload),
    upsertListing: (medicineId, payload) =>
      request('PUT', `/api/portal/listings/${encodeURIComponent(medicineId)}`, payload),
    deleteListing: (medicineId) =>
      request('DELETE', `/api/portal/listings/${encodeURIComponent(medicineId)}`),
    createMedicine: (payload) => request('POST', '/api/portal/medicines', payload),
    importCsv: (csv) => request('POST', '/api/portal/inventory/import', { csv })
  };
})(window);
