|![ref1]|<p>Digital Heroes  |  Prepared by Khushi Gupta</p><p>Project: Domia Solution — AI Concierge SaaS Platform</p>|
| :- | -: |

![ref2]

**Digital Heroes**

Prepared by Khushi Gupta

**SOFTWARE DEVELOPMENT**

**SCOPE OF WORK**

*AI Concierge SaaS Platform for B&B & Vacation Properties*

|**Client**|Domia Solution — Gian Marco Setzu|
| :- | :- |
|**Address**|Via Monfalcone 10, Cagliari, 09122, Italy|
|**Prepared by**|Digital Heroes / Khushi Gupta|
|**Date**|April 2026|
|**Total Investment**|$6,500 USD (2-Phase)|
|**Estimated Timeline**|60 Days|
|**Post-Launch Support**|6 Months Included|
|**Design Assets**|https://drive.google.com/drive/folders/1bxxsyFZ3GIIxURuQVbyfvdnrOqf37TgQ?usp=sharing|



**1. Executive Summary**

This document defines the full scope of work for the development of an AI-powered, multi-tenant SaaS concierge platform tailored specifically for small Bed & Breakfast operators and private vacation property owners (Domia Solution).

The platform's primary mission is to reduce dependency on Online Travel Agencies (OTAs) such as Booking.com and Airbnb by empowering property owners to drive and manage direct bookings — while delivering an exceptional, automated guest experience through AI-driven communication.

This is a scalable, multi-tenant SaaS product. Every B&B owner will have their own isolated account, manage their own property, and provide guests with a fully customised booking experience — all powered by a single shared platform infrastructure.

**2. Project Goals & Objectives**

- Reduce OTA dependency by enabling direct bookings with competitive pricing incentives
- Automate guest communication through an AI Concierge (FAQ automation, booking confirmations, check-in details)
- Synchronise availability with Booking.com and Airbnb via API (iCal / Channex.io channel manager integration)
- Provide each B&B owner a branded, customisable booking landing page with their own photos and colours
- Enable online payments securely through Stripe integration
- Deliver a clean, professional admin dashboard to manage bookings, guests, and communications
- Build on a scalable multi-tenant architecture — fully documented and handoff-ready

**3. Delivery Structure — 2-Phase Approach**

The project is structured into two clear phases to ensure controlled delivery, visibility, and quality assurance at each milestone.

|<p>**PHASE 1**</p><p>Core MVP Foundation</p><p>$3,000  |  30 Days</p>|<p>**PHASE 2**</p><p>AI + Smart Features + Scale</p><p>$3,500  |  30 Days</p>|
| :-: | :-: |
|<p>**Includes:**</p><p>✓  Multi-tenant SaaS architecture</p><p>✓  Backend (Node.js + MongoDB + JWT Auth)</p><p>✓  B&B Owner Dashboard (core modules)</p><p>✓  Super Admin Panel</p><p>✓  Guest booking system & landing page</p><p>✓  Stripe payment integration</p><p>✓  iCal OTA sync (Booking.com / Airbnb)</p><p>✓  Full UX/UI design system (Figma)</p><p>✓  Responsive React frontend</p>|<p>**Includes:**</p><p>✓  AI Concierge (rule-based + OpenAI hybrid)</p><p>✓  Smart Pricing Engine (AI-assisted)</p><p>✓  Channex.io channel manager integration</p><p>✓  CRM module (guest profiles, history)</p><p>✓  Marketing tools & discount campaigns</p><p>✓  Landing page customisation system</p><p>✓  Bilingual UI (Italian / English)</p><p>✓  Rate Push to OTAs</p><p>✓  Performance optimisation & scalability</p>|



**4. Detailed Feature Scope**

**4.1  UX/UI Design System**

A complete, handoff-ready design system will be delivered for all screens, providing a consistent, modern user experience across both the Admin portal and the Guest-facing booking experience. Figma source files will be included.

- Super Admin Panel — 12 pages (platform-level management)
- B&B Admin Panel — 6 pages (property-level management)
- Guest-Facing Landing Page / Booking Engine — 1 customisable template per client
- Mobile-responsive layouts across all screens
- Colour palette and branding: client-provided Domia brand assets will be applied
- Full Figma source files delivered at project completion

Brand & design reference assets provided by client are available at:

[Google Drive — Domia Brand Assets & Colour References](https://drive.google.com/drive/folders/1bxxsyFZ3GIIxURuQVbyfvdnrOqf37TgQ?usp=sharing)

**4.2  Multi-Tenant SaaS Architecture**

The platform is built as a true multi-tenant SaaS, meaning:

- Unlimited B&B owner accounts — each account is completely isolated with their own data, guests and bookings
- A single shared platform infrastructure managed and scaled centrally
- Each property owner customises their own guest-facing landing page (photos and brand colours) without affecting others
- Admin UI and booking engine remain consistent across all tenants for easy support and maintenance
- Fully scalable — whether you have 10 clients or 1,000 clients, the architecture supports growth without re-engineering

**4.3  Super Admin Panel**

- Manage all B&B owner accounts across the platform
- Platform-level controls and configuration
- View and manage all properties, bookings, and users
- System-wide analytics and usage overview
- Manage AI usage tracking per property (for future billing capabilities)
- Access to all tenant data and support tools

**4.4  B&B Owner / Operator Admin Panel**

**Dashboard**

- Overview of bookings, guest messages, revenue summaries and platform statistics

**Booking Management**

- View, edit and manage all reservations (direct + OTA-synced)
- Booking source tracking — monitor whether bookings originate from OTAs or direct channels

**Reservation Calendar**

- Visual calendar for room availability and booking dates
- Colour-coded OTA vs direct booking display

**OTA Synchronisation**

- Two-way sync with Booking.com and Airbnb via iCal (Phase 1) and Channex.io channel manager API (Phase 2)
- Direct booking setup — configure and activate a direct booking page for guests

**Guest Management**

- Access guest profiles, booking history and stated preferences
- Communication history — view full guest communication history

**Payment Management**

- Stripe integration for receiving and tracking direct booking payments
- Secure checkout and transaction tracking within the dashboard

**Basic PMS Functions**

- Track reservations, basic financial summaries and occupancy rates

**Landing Page Customisation**

- Upload property photos (hero image, gallery)
- Set primary brand colour and accent colour
- Configure property name, description and amenities
- Set room types, pricing and availability rules
- Activate direct booking incentives and promotional codes

**Rate Push Management**

- Publish updated rates directly to Booking.com and Airbnb from a single dashboard

**4.5  CRM & Marketing Tools**

- Guest profiles and booking history
- Communication tracking and history logs
- Create promotional campaigns and discount codes to incentivise direct bookings
- Basic marketing tools — designed to be simple and easy to use for non-technical operators



**4.6  Guest / Customer Features**

- User Registration — create and manage a guest profile
- Direct Room Booking — search availability and book directly through the property landing page
- AI-Powered FAQ — instant automated answers to common questions
- Booking Confirmation — automatic confirmation with check-in details delivered digitally
- Booking Management — modify or cancel bookings within admin-defined rules

**4.7  AI Concierge (Hybrid System)**

The AI Concierge is built as a rule-based + OpenAI hybrid, ensuring reliability while providing intelligent responses.

- FAQ automation — instant responses to common guest questions
- Availability-based responses — AI can access availability data to answer booking-related queries
- Booking guidance — step-by-step direction for guests completing a booking
- Guest interaction handling — professional, contextual responses to open-ended questions
- AI Chat Management — admin defines and manages FAQ templates and interaction rules
- Communication History — full log of all AI and human interactions viewable by the operator

**OpenAI Integration Approach:**

- Platform-level centralized API integration (not per-client keys)
- Usage tracking per property for future billing capabilities
- Operator retains control over AI content limits and cost exposure
- Scalable: costs grow only with actual usage

**4.8  Smart Pricing Engine**

A standout feature that gives B&B owners a real competitive edge. The Smart Pricing Engine analyses multiple data points to suggest optimal nightly rates.

- Seasonality Analysis — automatically adjusts suggested rates based on peak/off-peak seasons for the property's location
- Local Demand Signals — pulls occupancy trend data to flag high-demand dates (events, holidays, weekends)
- Percentage Calculator — simple +/- percentage slider to manually increase or decrease the base rate with live preview
- OTA Rate Push — publish updated rates to Booking.com and Airbnb directly via API from the admin dashboard
- Rate History Log — track all rate changes with timestamps for performance review
- Direct vs OTA Rate Gap — set a lower rate for direct bookings vs OTA listings to incentivise guests to book direct
- Manual Override Controls — operators can override AI suggestions at any time

**4.9  OTA Synchronisation**

- Phase 1: iCal sync — quick to implement, no additional cost, suitable for MVP testing
- Phase 2: Channex.io channel manager integration — real-time sync, reduced overbooking risk, white-label API
- Two-way availability sync across Booking.com and Airbnb
- Conflict handling and overbooking prevention logic

**4.10  Bilingual Support (Italian / English)**

- Full UI supports Italian and English language switching
- Structure is ready for additional languages in future phases



**5. Technical Architecture**

|**Layer**|**Technology**|
| :- | :- |
|**Frontend**|React.js (responsive, component-based UI)|
|**Backend**|Node.js + Express REST API|
|**Database**|MongoDB (flexible schema for multi-tenant SaaS)|
|**AI Integration**|OpenAI API — platform-level, centralized|
|**Calendar Sync**|iCal (Phase 1) → Channex.io API (Phase 2)|
|**Payment Gateway**|Stripe (checkout, payment tracking)|
|**Hosting**|AWS EC2 (scalable on-demand infrastructure) — under client's Italian accounts|
|**Authentication**|JWT-based secure multi-tenant access|
|**Repository**|GitHub — full admin access granted to client at all times|
|**Bilingual**|Italian / English UI (expandable)|

*All services (hosting, cloud, database, APIs, domains) will be managed by Digital Heroes during development and fully transferred to Domia Solution (Italy) upon project completion. Digital Heroes retains no ownership or access post-handover.*



**6. Intellectual Property, Ownership & Delivery Terms**

**6.1  Intellectual Property & Ownership**

- All source code, documentation, assets, and materials developed within this project are the exclusive property of Domia Solution
- Digital Heroes agrees to transfer all intellectual property rights (worldwide and without time limitation) upon delivery
- The codebase will not include any unauthorised third-party proprietary components

**6.2  Source Code Access**

- Development will be carried out on Digital Heroes’ internal GitHub repository during the build phase to ensure speed, structure, and quality control. Upon project completion, the full repository will be transferred to a GitHub/GitLab account owned by Domia Solution with complete admin access.
- Regular progress updates, demos, and previews will be shared throughout development to maintain full client visibility at every stage.
- No part of the system will be withheld — complete code, documentation, and all credentials are transferred to the client upon final project delivery.

**6.3  Infrastructure & Accounts**

- All services (AWS, database, APIs, domains) will be initially set up and managed by Digital Heroes during the development phase for operational efficiency.
- Upon project completion, all infrastructure accounts, hosting, database access, API keys, and credentials will be fully transferred to Domia Solution’s ownership — Digital Heroes retains no access post-handover.
- All infrastructure will be migrated to Domia Solution’s own accounts (Italy-registered entity) as part of the final delivery package.

**6.4  Documentation**

Complete technical documentation will be delivered, including:

- System architecture overview
- Database structure and schema
- Setup and deployment instructions
- API documentation
- Full dependency list

**6.5  Code Quality**

- Code will be clean, well-structured and properly commented
- Follows standard best practices and widely adopted frameworks
- Modular architecture designed for easy scaling and team handoff

**6.6  Progress & Delivery**

- Development follows phased milestones with continuous delivery through the repository
- No part of the system will be withheld until final payment
- Regular progress updates and demos throughout development

**6.7  Final Delivery Package**

At project completion, the client will receive:

- Full source code
- Complete technical documentation
- All access credentials
- Database backups
- Deployment instructions



**7. Estimated Monthly Infrastructure & Running Costs**

The following are estimated third-party costs for running the platform post-launch. These are indicative and may vary based on usage.

|**Service**|**Est. Cost / Month**|**Notes**|
| :- | :- | :- |
|AWS EC2 Hosting|**~$20–50**|Scales with traffic; t3.small to t3.medium|
|MongoDB Atlas|**~$0–57**|Free tier for MVP; M10 shared for scale|
|OpenAI API|**~$5–30**|Pay-as-you-go; scales with AI usage per property|
|Channex.io (Phase 2)|**~€20–100 / property**|White-label channel manager; per-property pricing|
|Stripe|**~1.4% + €0.25 / txn**|No monthly fee; per-transaction only|
|Domain / SSL|**~$15–20 / year**|One-time annual renewal|
|GitHub|**Free / $4 per user**|Free for public; Teams plan for private repos|
|Digital Heroes Maintenance|**TBD**|Optional extended support after 6-month inclusion|

*Note: All infrastructure accounts will be created under Domia Solution's name in Italy. All API keys and credentials are owned exclusively by the client.*



**8. Payment Schedule**

|**Milestone**|**Amount**|**When Released**|
| :- | :- | :- |
|**Phase 1 — MVP Foundation**|**$3,000**|Upon client approval of Phase 1 delivery (held in Fiverr escrow)|
|**Phase 2 — AI + Scale + Full Launch**|**$3,500**|Upon client approval of final complete delivery (held in Fiverr escrow)|
|**TOTAL**|**$6,500**|60-day total delivery | 6 months post-launch support included|

*All payments are processed securely through Fiverr escrow. Funds are released only upon client approval of each phase delivery.*

**9. Out of Scope for MVP**

The following items are not included in the current MVP scope and will be considered for future phases:

- Advanced AI model training or custom AI model development
- Mobile applications (iOS / Android native apps)
- Deep analytics and advanced reporting dashboards
- Multi-property management under a single tenant account
- Complex multi-currency or multi-tax configurations
- Third-party accounting software integrations (e.g., Xero, QuickBooks)

**10. Agreement & Sign-Off**

|<p>**Client — Domia Solution**</p><p>Gian Marco Setzu</p><p>Via Monfalcone 10, Cagliari, 09122, Italy</p><p>Signature: \_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_</p><p>Date: \_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_</p>|<p>**Agency — Digital Heroes**</p><p>Khushi Gupta</p><p>Fiverr Top Rated Seller</p><p>Signature: \_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_</p><p>Date: \_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_\_</p>|
| :- | :- |

CONFIDENTIAL — Prepared for Domia Solution by Digital Heroes  |  digitalheroes.co.in

[ref1]: Aspose.Words.18556cbb-2f1c-41b8-be69-16f68e3504dd.001.png
[ref2]: Aspose.Words.18556cbb-2f1c-41b8-be69-16f68e3504dd.002.png
