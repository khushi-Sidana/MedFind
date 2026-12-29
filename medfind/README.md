# MedFind — Medicine Availability Network (Netlify Edition)

MedFind is a full-stack **Netlify-native** web application connecting **Users** and **Pharmacies** for real-time medicine availability. It runs completely on **Netlify** using **Netlify Functions** (`netlify/functions/api.mjs`) + **Netlify Blobs** (strongly consistent persistent cloud storage) — no external database or separate backend server required.

---

## Features

- **Sign In / Sign Up First**: Opening MedFind always shows the Sign In / Sign Up screen first with two account types:
  - **As User**: Create a user account, search the 52-medicine catalogue, compare generic substitutes, locate participating pharmacies, inspect live inventories, view stock audit history, view the interactive proximity map, get OpenStreetMap directions, and post reviews.
  - **As Pharmacy**: Register a pharmacy account with store details and license number, immediately access **My Pharmacy Portal**, publish live stock from the catalogue, register brand-new medicines (auto-linked as generic alternatives), update quantities/prices/batches/expiry/notes, remove listings, bulk **CSV Export / Import**, and edit your pharmacy profile.
- **No Admin Portal, No My Alerts, No Demo Data**: Clean production-only experience with zero pre-seeded fake accounts, demo passwords, or demo switchers.
- **Security**: Per-user salted `scrypt` password hashing, HS256 JWT tokens in `HttpOnly; SameSite=Lax` cookies, revocable server-side sessions, XSS-safe rendering, formula-injection-safe CSV export, CSP & security headers, and strict role-based authorization.
- **Light & Dark Theme**: Responsive design with persisted theme toggle.

---

```
