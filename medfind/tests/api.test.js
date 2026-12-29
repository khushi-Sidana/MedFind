'use strict';

const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const { createMemoryAdapter } = require('../lib/store');
const { createApiHandler } = require('../lib/handler');

function createTestClient() {
  const adapter = createMemoryAdapter();
  const handler = createApiHandler(adapter, { cookieSecure: false });

  async function call(method, path, { body, token } = {}) {
    const headers = {};
    if (token) headers.Authorization = `Bearer ${token}`;
    if (body !== undefined) headers['Content-Type'] = 'application/json';
    const request = new Request(`https://medfind.test${path}`, {
      method,
      headers,
      body: body !== undefined ? JSON.stringify(body) : undefined
    });
    const res = await handler(request);
    const ct = res.headers.get('content-type') || '';
    const data = ct.includes('application/json') ? await res.json() : await res.text();
    return { status: res.status, headers: res.headers, data };
  }
  return { call };
}

describe('MedFind v3.0 Netlify-Native API Tests', () => {
  it('starts completely clean with zero demo accounts, zero admin, and zero alerts routes', async () => {
    const { call } = createTestClient();

    const health = await call('GET', '/api/health');
    assert.equal(health.status, 200);
    assert.equal(health.data.stats.totalPharmacies, 0);
    assert.equal(health.data.stats.totalListings, 0);
    assert.equal(health.data.stats.totalMedicines, 52);

    // Protected endpoints reject unauthenticated access
    const medsUnauth = await call('GET', '/api/medicines');
    assert.equal(medsUnauth.status, 401);

    const pharmUnauth = await call('GET', '/api/pharmacies');
    assert.equal(pharmUnauth.status, 401);

    // Admin and Alerts routes do not exist
    const adminRes = await call('GET', '/api/admin/overview');
    assert.equal(adminRes.status, 401);
    const alertsRes = await call('GET', '/api/alerts');
    assert.equal(alertsRes.status, 401);
  });

  it('supports User & Pharmacy signup/signin with strict role separation and full stock workflow', async () => {
    const { call } = createTestClient();

    // 1. Sign up as Pharmacy (immediately active — no admin needed!)
    const pharmSignup = await call('POST', '/api/auth/signup', {
      body: {
        role: 'pharmacy',
        pharmacyName: 'CarePlus Pharmacy',
        pharmacistName: 'Dr. Kavita',
        licenseNo: 'DL-2026-8801',
        email: 'store@careplus.example',
        phone: '+91 98111 00001',
        password: 'PharmacyPassword123!',
        address: '10 Main Street, Downtown',
        area: 'Downtown / Central Market',
        is24x7: true,
        homeDelivery: true
      }
    });
    assert.equal(pharmSignup.status, 201);
    assert.equal(pharmSignup.data.user.role, 'pharmacy');
    assert.equal(pharmSignup.data.pharmacy.name, 'CarePlus Pharmacy');
    const pharmToken = pharmSignup.data.token;
    const pharmId = pharmSignup.data.pharmacy.id;

    // 2. Trying to sign in as User with Pharmacy account returns 403 role mismatch
    const wrongRole = await call('POST', '/api/auth/login', {
      body: { role: 'user', email: 'store@careplus.example', password: 'PharmacyPassword123!' }
    });
    assert.equal(wrongRole.status, 403);

    // 3. Sign up as User
    const userSignup = await call('POST', '/api/auth/signup', {
      body: {
        role: 'user',
        name: 'Aarav Mehta',
        email: 'aarav@example.com',
        password: 'UserPassword123!'
      }
    });
    assert.equal(userSignup.status, 201);
    assert.equal(userSignup.data.user.role, 'user');
    const userToken = userSignup.data.token;

    // 4. Removed routes return 404 even when authenticated
    assert.equal((await call('GET', '/api/admin/overview', { token: userToken })).status, 404);
    assert.equal((await call('GET', '/api/alerts', { token: userToken })).status, 404);

    // 5. User cannot access pharmacy portal
    assert.equal((await call('GET', '/api/portal/overview', { token: userToken })).status, 403);

    // 6. Pharmacy immediately publishes stock (no admin verification gate)
    const stock = await call('PUT', '/api/portal/listings/med-1', {
      token: pharmToken,
      body: { status: 'in_stock', quantity: 50, price: 24, batchNo: 'B500', expiryDate: '2028-09-30', notes: 'Fresh batch' }
    });
    assert.equal(stock.status, 200);
    assert.equal(stock.data.listing.quantity, 50);

    // 7. Pharmacy registers a brand-new medicine (auto-links generic alternatives)
    const newMed = await call('POST', '/api/portal/medicines', {
      token: pharmToken,
      body: {
        brandName: 'FevaSafe 500',
        genericName: 'Paracetamol',
        strength: '500 mg',
        category: 'Pain & Fever',
        dosageForm: 'Tablet',
        rxRequired: false,
        initialQuantity: 40,
        initialPrice: 18
      }
    });
    assert.equal(newMed.status, 201);

    // 8. User searches medicine & sees live stock + alternatives + Haversine distance
    const medDetail = await call('GET', '/api/medicines/med-1?lat=28.6328&lng=77.2197', { token: userToken });
    assert.equal(medDetail.status, 200);
    assert.equal(medDetail.data.listings.length, 1);
    assert.equal(medDetail.data.listings[0].pharmacy.name, 'CarePlus Pharmacy');
    assert.equal(typeof medDetail.data.listings[0].distance, 'number');
    assert.ok(medDetail.data.alternatives.some(a => a.medicine.brandName === 'FevaSafe 500'));

    // 9. User browses pharmacy inventory & writes a review
    const inv = await call('GET', `/api/pharmacies/${pharmId}/inventory?q=Crocin`, { token: userToken });
    assert.equal(inv.status, 200);
    assert.equal(inv.data.items.length, 1);

    const rev = await call('POST', `/api/pharmacies/${pharmId}/reviews`, {
      token: userToken,
      body: { rating: 5, comment: 'Accurate stock!' }
    });
    assert.equal(rev.status, 201);
    assert.equal(rev.data.review.reviewerName, 'Aarav Mehta');

    // 10. CSV import & export with formula-injection protection
    const csvImport = await call('POST', '/api/portal/inventory/import', {
      token: pharmToken,
      body: { csv: 'medicine_id,status,quantity,price,notes\nmed-2,low_stock,5,32,=HYPERLINK("evil")' }
    });
    assert.equal(csvImport.status, 200);
    assert.equal(csvImport.data.updated, 1);

    const csvExport = await call('GET', '/api/portal/inventory/export', { token: pharmToken });
    assert.equal(csvExport.status, 200);
    assert.match(csvExport.data, /'=HYPERLINK/);

    // 11. Stock history recorded
    const hist = await call('GET', `/api/listings/${pharmId}/med-1/history`, { token: userToken });
    assert.equal(hist.status, 200);
    assert.equal(hist.data.history.length, 1);

    // 12. Logout revokes session
    assert.equal((await call('POST', '/api/auth/logout', { token: userToken })).status, 200);
    assert.equal((await call('GET', '/api/medicines', { token: userToken })).status, 401);
  });
});
