# Domia — AI Concierge SaaS

Multi-tenant booking platform for B&B owners. See [plan.md](plan.md) for the build plan.

## Requirements
- Node.js 22+
- A MongoDB Atlas cluster (free tier is fine for development)

## Setup
```bash
npm run install:all                     # installs root, server and client deps
cp server/.env.example server/.env      # then fill in MONGO_URI and JWT secrets
npm run dev                             # API on :5000, web app on :5173
```

Open http://localhost:5173 — the System status card should show API **ok** and Database **connected**.

## Structure
```
client/   React (Vite, Tailwind v4, React Router, react-i18next)
  src/apps/{super-admin,owner,guest}   one folder per panel (routes + pages)
  src/components/ui                    shared Button, Input, Card, Table, Modal, Toast, Loader
  src/components/layouts               PanelLayout (sidebar), GuestLayout
  src/i18n                             it.json, en.json
  src/services/api.js                  axios instance (/api proxied to :5000 in dev)
server/   Node + Express (ES modules)
  src/config        env, db
  src/middleware    errors, rate limit (auth / tenant scope from Step 1)
  src/modules       one folder per feature, mounted in src/routes.js
  src/models        Mongoose schemas
  src/jobs          cron jobs (iCal pull, pricing)
docs/
```

## Brand colours
Defined once in `client/src/index.css` (`@theme`) as `brand`, `brand-dark`, `brand-light`, `brand-accent`.
Replace the values when Domia's brand assets arrive.
