# Domia Solution — Project Plan

AI Concierge SaaS Platform for B&B & Vacation Properties
Client: Domia Solution (Gian Marco Setzu, Cagliari, Italy) · Agency: Digital Heroes
Budget: $6,500 (Phase 1: $3,000 · Phase 2: $3,500) · Timeline: 60 days · Support: 6 months

---

## 1. Goal (in one line)

Build one multi-tenant platform where many B&B owners each get their own booking website, take direct bookings with Stripe, sync availability with Booking.com/Airbnb, and answer guests with an AI chatbot — so they depend less on OTAs.

---

## 2. How We Build (working method)

- **No separate design phase.** UI is built directly in code, using **Booking.com and Airbnb as reference** for layouts and flows.
- **Progressive, step by step.** Each step builds the **backend first, then the frontend for the same feature**, and is tested end to end before the next step starts.
- Every step ends with something **working and demo-able**. The next step builds on top of it.
- Do not jump ahead: a step starts only when the previous step's "Done when" is met.

```
Step N:  Backend (models → API → tests)  →  Frontend (pages → connect API)  →  Test end to end  →  Step N+1
```

### UI reference (Booking.com / Airbnb)
| Our screen | Take reference from |
|---|---|
| Guest landing page | Airbnb listing page (photo grid, description, amenities, sticky booking box) |
| Availability search + room list | Booking.com room selection table |
| Date picker | Airbnb 2-month calendar picker |
| Checkout | Booking.com "Your details → Payment" steps |
| Guest "My bookings" | Airbnb Trips page |
| Owner calendar | Airbnb host calendar / Booking.com extranet calendar |
| Owner dashboard | Booking.com extranet home (today's arrivals, departures, stats) |
| AI chat widget | Airbnb messages panel |

Use one shared component set (buttons, inputs, cards, tables, modals, calendar) so all three panels look consistent. Apply Domia's brand colours once received.

---

## 3. Tech Stack

| Layer | Technology |
|---|---|
| Frontend | React.js (Vite), React Router, Tailwind CSS, react-i18next (IT/EN) |
| Backend | Node.js + Express REST API |
| Database | MongoDB (MongoDB Atlas) + Mongoose |
| Auth | JWT (access + refresh tokens), bcrypt |
| Payments | Stripe (Checkout + webhooks) |
| OTA sync | iCal (Phase 1) → Channex.io API (Phase 2) |
| AI | OpenAI API — one central platform key, usage tracked per property |
| Hosting | AWS EC2 (t3.small → t3.medium), Nginx, PM2, SSL |
| Files/images | AWS S3 (property photos) |
| Email | AWS SES (or similar) for confirmations |
| Repo | GitHub (moved to Domia's account at handover) |
| Languages | Italian + English (structure ready for more) |

---

## 4. User Roles & Permissions

| Role | Who | Can do |
|---|---|---|
| **Super Admin** | Domia team | Manage all tenants/owners, all properties, bookings, users, platform settings, analytics, AI usage per property, support tools |
| **B&B Owner** | Each property owner (tenant) | Manage only their own property: dashboard, bookings, calendar, OTA sync, guests, payments, landing page, pricing, rate push, CRM, discounts, AI FAQ rules |
| **Guest** | Traveller | Register, search availability, book & pay, chat with AI, get confirmation, modify/cancel within rules |

Rule: every Owner/Guest request is scoped by `tenantId`. An owner must never see another owner's data.

---

## 5. Architecture

### 5.1 Multi-tenancy
- **Shared database, tenant-scoped data**: every tenant-owned document has an indexed `tenantId`.
- Middleware takes `tenantId` from the JWT (owners) or from the property slug (public pages) and adds it to every query.
- Super Admin bypasses tenant scoping (actions are audit-logged).
- Public booking page URL: `domia.app/p/{slug}` (subdomains `{slug}.domia.app` optional later).

### 5.2 Flow
```
Guest → React booking page → Express API → MongoDB
                                  ├── Stripe (payments + webhooks)
                                  ├── iCal / Channex (OTA availability)
                                  ├── OpenAI (AI concierge)
                                  └── Email (confirmations)
Owner → React owner panel → Express API (JWT, tenant-scoped)
Super Admin → React super-admin panel → Express API (role = superadmin)
```

---

## 6. Folder Structure

```
domia/
├── client/                      # React app
│   ├── src/
│   │   ├── apps/
│   │   │   ├── super-admin/
│   │   │   ├── owner/
│   │   │   └── guest/
│   │   ├── components/          # shared UI components
│   │   ├── hooks/
│   │   ├── services/            # API client (axios)
│   │   ├── store/               # state (Redux Toolkit / Zustand)
│   │   ├── i18n/                # it.json, en.json
│   │   └── routes/
│   └── package.json
├── server/                      # Node + Express API
│   ├── src/
│   │   ├── config/              # env, db, stripe, openai
│   │   ├── middleware/          # auth, tenant scope, roles, errors, rate limit
│   │   ├── models/              # Mongoose schemas
│   │   ├── modules/             # auth, tenants, properties, rooms, bookings,
│   │   │                        # availability, payments, ota-sync, guests,
│   │   │                        # ai-concierge, pricing, crm, promotions, analytics
│   │   ├── jobs/                # cron: iCal pull, pricing suggestions
│   │   └── utils/
│   └── package.json
├── docs/
└── README.md
```

---

## 7. Data Models (MongoDB)

| Collection | Key fields |
|---|---|
| `tenants` | name, slug, status, createdAt |
| `users` | tenantId (null for super admin), role, name, email, passwordHash, language |
| `properties` | tenantId, name, description, amenities, address, photos[], brandColors {primary, accent}, policies |
| `rooms` | tenantId, propertyId, type, capacity, basePrice, photos, active |
| `availability` | tenantId, roomId, date, status (open/blocked/booked), price |
| `bookings` | tenantId, roomId, guestId, checkIn, checkOut, guests, total, status, source (direct/booking/airbnb), paymentId, promoCode |
| `payments` | tenantId, bookingId, stripeSessionId, amount, currency, status |
| `otaConnections` | tenantId, roomId, channel, icalImportUrl, icalExportToken, channexIds, lastSyncAt |
| `guests` | tenantId, userId, name, email, phone, preferences, notes |
| `messages` | tenantId, guestId, bookingId, sender (guest/ai/owner), text, createdAt |
| `faqRules` | tenantId, keywords, answer (it/en), active |
| `aiUsage` | tenantId, date, requests, tokensIn, tokensOut, estCost |
| `rateHistory` | tenantId, roomId, date, oldPrice, newPrice, changedBy, source (manual/ai) |
| `promotions` | tenantId, code, type (%/fixed), value, validFrom, validTo, usageLimit |
| `auditLogs` | actorId, role, action, target, createdAt |

Each step below creates only the models it needs.

---

## 8. Phase 1 — Core MVP (Days 1–30, $3,000)

### Step 0 — Project setup (Days 1–2)
**Backend**
- [x] Express app, folder structure, env config, MongoDB Atlas connection
- [x] Error handler, logger, CORS, Helmet, rate limiter
**Frontend**
- [x] Vite + React + Router + Tailwind + i18n setup (IT/EN files from day one)
- [x] Shared components: Button, Input, Card, Table, Modal, Toast, Loader
- [x] Three layouts: Super Admin, Owner, Guest
**Done when:** both apps run locally, frontend calls a `/health` endpoint successfully.

### Step 1 — Landing page, authentication, owner onboarding (Days 3–5) ✅
**Backend**
- [x] `users`, `tenants`, `subscriptionPayments` models
- [x] Register guest / register owner (creates tenant) / login / refresh (httpOnly cookie, rotation) / logout / me / update me
- [x] Forgot + reset password (link logged to server console until email in Step 6)
- [x] Middleware: `authenticate`, `requireRole`, `tenantScope`, `requireActiveSubscription`; zod validation
- [x] Plans (Starter / Professional / Premium, monthly / yearly) + **mock checkout** (test cards, declines) → activates plan
- [x] Owner dashboard API (stats placeholders + getting-started checklist)
- [x] Seed Super Admin (`npm run seed:admin`)
**Frontend**
- [x] Platform landing page (hero search, categories, stays, why-book-direct, destinations, how it works, owner CTA)
- [x] Search results page (demo data until Step 4)
- [x] Login, signup (traveller / owner), forgot & reset password
- [x] Owner onboarding: account → plan → payment → dashboard
- [x] Owner dashboard (KPIs, revenue chart, sources, arrivals, booking link), role-protected routes
**Done when:** each role can log in and only reach its own panel; an owner can sign up, pay (mock) and land on the dashboard. ✅

> **Change from original scope:** owners self-register and pick a paid plan (the Super Admin no longer has to create them).
> Mock checkout must be replaced with **Stripe Billing** (subscriptions) before launch. Plan prices are placeholders — confirm with client.

### Step 2 — Super Admin panel + owner approval (Days 6–8) ✅
- [x] Super Admin at `/super-admin`: Overview (KPIs, approval queue, MRR, sign-ups chart, plan mix, health)
- [x] **B2B owners**: list (status tabs, search, plan filter, pagination), detail, create, edit (email, password reset, status, plan), approve, reject (reason + mock refund), suspend/reactivate, delete (full cascade)
- [x] Owner flow: sign up → plan → payment → **under review** (auto-refresh) → **approved screen** (10 s countdown) → dashboard; rejected / suspended screens with reason
- [x] Properties (feature / hide), Travellers (suspend / delete), Categories (types + sub-categories + themes), Payments, Audit log
**Done when:** a new owner cannot use the panel until a Super Admin approves them. ✅

### Step 3 — Owner: property & rooms (Days 9–11) ✅
- [x] `properties`, `rooms`, `categories`, `auditLogs` models; default categories seeded on first boot
- [x] Editor: basics (type → sub-category, stars, themes, description, languages), location & contact, photos (drag & drop, reorder, cover), amenities (9 groups), rooms (beds, price, OTA price, units), policies
- [x] Plan room limits enforced; publish checklist (type, 80+ char description, address, 3+ photos, 1+ room)
- [x] Photo uploads stored on local disk (`server/uploads`) behind a storage module → swap to S3 later
**Done when:** an owner fills in a full property with rooms; another owner cannot see it. ✅

### Step 4 — Public landing page & property page (Days 12–13) ✅
- [x] Live listings on the homepage (theme chips from Categories), demo stays only while nothing is live
- [x] Search with Booking-style filters (type/sub-category, price, stars, themes, amenities, sort, pagination)
- [x] `/p/{slug}` property page (Airbnb style): photo grid + gallery, rooms, amenities, policies, location, booking card; owner preview of drafts
**Done when:** a published property appears on the homepage, in search and at `/p/{slug}`. ✅

### Step 5 — Availability & booking (Days 14–17)
**Backend**
- [ ] `availability`, `bookings`, `guests` models
- [ ] Availability search by dates + guests, price calculation
- [ ] Create booking (status: pending) with date locking to prevent double booking
- [ ] Owner availability rules (min stay, blocked dates)
**Frontend**
- [ ] Date picker + guest selector, room selection (Booking.com style)
- [ ] Guest details form
**Done when:** guest selects dates/room and a pending booking is created; same dates can't be booked twice.

### Step 6 — Stripe payments & confirmation (Days 18–20)
**Backend**
- [ ] `payments` model, Stripe Checkout session
- [ ] Stripe webhook → booking status "confirmed"
- [ ] Confirmation email with check-in details
**Frontend**
- [ ] Checkout step → Stripe → success page / failure page
**Done when:** a test card payment confirms the booking and the guest gets an email.

### Step 7 — Owner bookings & dashboard (Days 21–23)
**Backend**
- [ ] Owner bookings list/filter/detail/edit/cancel
- [ ] Dashboard stats: upcoming arrivals, revenue summary, occupancy rate, booking source
**Frontend**
- [ ] Owner dashboard (Booking.com extranet style)
- [ ] Bookings table + booking detail + payment status
**Done when:** owner sees and manages the bookings from Step 6 with correct numbers.

### Step 8 — Reservation calendar (Days 24–25)
**Backend**
- [ ] Calendar API: bookings + blocked dates per room per month
- [ ] Block/unblock dates, change price per date
**Frontend**
- [ ] Owner calendar (Airbnb host style), colour-coded: direct / Booking.com / Airbnb / blocked
**Done when:** owner blocks dates in the calendar and guests can no longer book them.

### Step 9 — iCal OTA sync (Days 26–27)
**Backend**
- [ ] `otaConnections` model
- [ ] iCal export feed per room (for Booking.com/Airbnb to read)
- [ ] iCal import (cron every 15–30 min) → creates OTA bookings/blocks
- [ ] Conflict detection + alert to owner
**Frontend**
- [ ] Owner: OTA connections page (paste iCal URLs, copy export URL, last sync time, "sync now")
**Done when:** a booking made on Airbnb shows in the Domia calendar, and a direct booking blocks the date on Airbnb.

### Step 10 — Guest account (Day 28)
**Backend**
- [ ] Guest "my bookings", modify/cancel within owner's rules
**Frontend**
- [ ] My bookings page (Airbnb Trips style), cancel/modify flow
**Done when:** guest cancels within the allowed window and owner sees it updated.

### Step 11 — Super Admin overview + Phase 1 QA (Days 29–30)
- [ ] Super Admin: all properties, all bookings, basic platform stats
- [ ] Cross-tenant security tests
- [ ] Mobile/tablet/desktop check of all screens
- [ ] Deploy to staging on AWS, demo to client → **Phase 1 approval & payment**

---

## 9. Phase 2 — AI + Smart Features + Scale (Days 31–60, $3,500)

### Step 12 — AI Concierge (Days 31–36)
**Backend**
- [ ] `faqRules`, `messages`, `aiUsage` models
- [ ] Hybrid engine: 1) match owner FAQ rules → 2) else OpenAI with property context
- [ ] AI reads availability + prices to answer booking questions, links into booking flow
- [ ] Usage tracking per property (requests, tokens, cost) + monthly cap per tenant
**Frontend**
- [ ] Chat widget on guest landing page (IT/EN)
- [ ] Owner: FAQ rules editor, messages/communication history (AI + human)
**Done when:** guest asks "is 12–14 March free?" and gets a correct answer; owner sees the chat.

### Step 13 — CRM: guest profiles (Days 37–38)
**Backend**
- [ ] Guest profiles with history, preferences, notes, communication log
**Frontend**
- [ ] Owner: guests list, guest detail (bookings, messages, notes)
**Done when:** owner opens a guest and sees all their stays and messages.

### Step 14 — Promotions & marketing (Days 39–41)
**Backend**
- [ ] `promotions` model: discount codes, campaigns, validity, usage limits
- [ ] Apply promo code at checkout
**Frontend**
- [ ] Owner: promotions list + create/edit
- [ ] Guest: promo code field at checkout, "book direct & save" badge
**Done when:** a promo code reduces the Stripe amount correctly.

### Step 15 — Smart Pricing Engine (Days 42–46)
**Backend**
- [ ] `rateHistory` model
- [ ] Seasonality rules (peak/off-peak), demand signals (weekends, holidays, events, own occupancy)
- [ ] Suggested price per date, % adjustment, manual override
- [ ] Direct vs OTA rate gap setting
**Frontend**
- [ ] Owner: pricing page with suggestions, % slider + live preview, apply/override, rate history
**Done when:** owner applies suggested prices and they show on the landing page.

### Step 16 — Channex.io + Rate Push (Days 47–51)
**Backend**
- [ ] Channex integration: property/room mapping, real-time availability, booking import
- [ ] Rate push to Booking.com/Airbnb
- [ ] Upgraded conflict/overbooking logic; iCal kept as fallback
**Frontend**
- [ ] Owner: Channex connection setup, mapping screen, "push rates" button + status
**Done when:** a price change in Domia appears on the OTA via Channex.

### Step 17 — Landing page customisation (Days 52–53)
**Backend**
- [ ] Extra customisation fields (hero, gallery order, sections, incentives text)
**Frontend**
- [ ] Owner: landing page editor with live preview
**Done when:** owner changes colours/photos/text and sees the result instantly.

### Step 18 — Full bilingual pass (Day 54)
- [ ] Translate all screens, emails, error messages and AI replies (IT/EN)
- [ ] Language switcher on all panels; guest page auto-detects language
**Done when:** every screen works fully in both languages.

### Step 19 — Super Admin analytics + AI usage (Day 55)
- [ ] Platform analytics (tenants, bookings, revenue, growth)
- [ ] AI usage per property dashboard (for future billing)

### Step 20 — Performance, security, docs, handover (Days 56–60)
- [ ] DB indexes, caching, image optimisation, load test
- [ ] Security review (tenant isolation, input validation, rate limits)
- [ ] Documentation (section 11)
- [ ] Migration to Domia's accounts (section 12)
- [ ] Final demo → **Phase 2 approval & payment**

---

## 10. Screen List

**Super Admin:** Login · Dashboard · Tenants list · Tenant detail · Create/Edit tenant · Users · All properties · All bookings · AI usage · Platform analytics · Platform settings · Audit log

**B&B Owner:** Dashboard · Bookings · Calendar · Guests/CRM · Property & rooms · Landing page editor · Pricing · Promotions · OTA connections / Channex · AI FAQ rules · Messages

**Guest:** Landing page / booking engine · Room selection · Checkout · Confirmation · Login/Register · My bookings · AI chat widget

---

## 11. Documentation to Deliver
- [ ] System architecture overview
- [ ] Database structure & schema
- [ ] Setup & deployment instructions
- [ ] API documentation (Swagger/OpenAPI)
- [ ] Full dependency list
- [ ] Clean, commented, modular code

---

## 12. Handover Checklist
- [ ] Move GitHub repo to Domia's GitHub/GitLab with full admin access
- [ ] AWS (EC2, S3, SES) under Domia's Italian account
- [ ] MongoDB Atlas under Domia's account
- [ ] Stripe, OpenAI, Channex, domain/SSL under Domia's name
- [ ] Hand over all credentials + API keys
- [ ] Database backups
- [ ] Remove all Digital Heroes access
- [ ] Start 6-month support period

---

## 13. Out of Scope (do NOT build)
- Custom AI model training
- Native iOS/Android apps
- Advanced analytics/reporting
- Multiple properties under one owner account
- Multi-currency / complex taxes
- Accounting integrations (Xero, QuickBooks)

---

## 14. Open Questions for Client
1. **Brand assets** — Drive link returns 404; please re-share (logo + brand colours).
2. **Repo access** — Scope Section 5 says GitHub admin access "at all times", Section 6.2 says transfer at the end. Which one?
3. **Accounts** — Create AWS/Atlas/Stripe under Domia's account from day 1, or ours then migrate?
4. **Stripe** — One platform account, or Stripe Connect so each owner is paid directly?
5. **Domain** — Main domain name? Subdomains per property?
6. **Smart pricing data** — Paid demand-data source allowed, or own booking data + holidays/events only?
7. **Channex fee** — Paid by Domia or by each owner?
8. **Cancellation/refund rules** — Default policy for Stripe refunds?
9. **AI limits** — Max AI messages/cost per property per month?
10. **Default language** — Italian first, English second?

---

## 15. Key Risks
| Risk | Mitigation |
|---|---|
| iCal delay → double bookings | Frequent pulls, date locking, Channex in Phase 2 |
| 60 days is tight | Strict step order, demo after each step, change requests billed separately |
| OpenAI cost growth | Rules first, token limits, per-tenant caps |
| Tenant data leaks | Central tenant middleware + cross-tenant tests |
| Brand assets arrive late | Build with neutral colours, apply brand via theme variables later |

---

### Change log — scope decisions

- **2026-12-09 — Multi-property per owner (added at the developer's request).**
  The Scope of Work v2 §9 lists "Multi-property management under a single tenant account" as *out of scope for the MVP*;
  it was built anyway and should be confirmed with the client (it may be billable / affects plan pricing).
  - One owner (tenant) → many properties; each property has its own type, rooms, photos, policies and page `/p/:slug`.
  - Plan limits (placeholder, `server/src/config/plans.js`): Starter 2 properties · Professional 5 · Premium unlimited.
    The room limit now counts units across all of an owner's properties.
  - Owner UI: `/owner/properties` (table) → `/owner/properties/new` (7-step wizard) → `/owner/properties/:id` (tabbed editor).
  - API: `/api/owner/properties` (list/create) and `/api/owner/properties/:id/...` (edit, photos, rooms, publish, delete, complete-setup).
  - Data migration `2026-12-multi-property` runs once on boot (`server/src/config/migrations.js`).
