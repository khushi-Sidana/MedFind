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

## Deploy Completely on Netlify

> **Important:** Do **not** use manual static drag-and-drop (Netlify Drop), because drag-and-drop skips building serverless functions (`netlify/functions/api.mjs`). Deploy via **GitHub/GitLab** or the **Netlify CLI** so Netlify builds the API function and provisions Netlify Blobs automatically.

### Option A: Deploy via GitHub (Recommended)
1. Push this `medfind` folder to a new GitHub repository.
2. Go to [Netlify](https://app.netlify.com/) → **Add new site** → **Import an existing project**.
3. Select your repository. Netlify automatically reads [`netlify.toml`](./netlify.toml):
   - Publish directory: `public`
   - Functions directory: `netlify/functions`
   - Dependency installed automatically: `@netlify/blobs`
4. Click **Deploy site**. Done!
   *(Optional: add a `JWT_SECRET` environment variable under Site settings → Environment variables. If omitted, MedFind auto-generates and persists a random secret in Netlify Blobs.)*

### Option B: Deploy via Netlify CLI
```bash
npm install
npx netlify-cli login
npx netlify-cli init
npx netlify-cli deploy --prod
```

---

## Run Locally

Requires **Node.js ≥ 20** (no `npm install` needed for local preview — it falls back automatically to `./data/medfind-store.json`):

```powershell
# Windows
.\start-server.ps1
```
Or directly:
```bash
npm start
```
Then open **http://localhost:3000** and create a **Pharmacy** or **User** account.

To run the automated tests:
```bash
npm test
npm run check
```

---

## Project Structure

```
medfind/
├── netlify.toml                  # Netlify build, redirects, headers & bundler config
├── package.json                  # @netlify/blobs dependency + scripts
├── server.js                     # Zero-dep local preview server (same API handler)
├── start-server.ps1              # Windows launcher
├── netlify/
│   └── functions/
│       └── api.mjs               # Netlify Functions v2 entrypoint (Netlify Blobs)
├── lib/
│   ├── catalog.js                # Clean reference catalogue (52 medicines, categories, areas)
│   ├── security.js               # scrypt, JWT, cookies, CSV formula guard
│   ├── store.js                  # Netlify Blobs + local file + memory adapters
│   └── handler.js                # Complete API router (Web Standard Request/Response)
├── public/
│   ├── index.html                # Auth-first UI shell (User & Pharmacy only)
│   ├── favicon.svg
│   ├── css/styles.css            # Responsive light/dark styles
│   └── js/
│       ├── utils.js              # XSS escaping, formatting, debounce, toast
│       ├── api.js                # Same-origin API client
│       └── app.js                # Auth gate + User/Pharmacy views
└── tests/
    └── api.test.js               # Automated integration tests
```
