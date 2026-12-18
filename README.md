# Imaan Masjid (`imaanmasjid.org`)

Official website and content management system for **Imaan Masjid** in Melissa, Texas ([imaanmasjid.org](https://imaanmasjid.org)).

This project provides prayer times, Hilāl lunar calendar tools, a community bulletin, photo gallery, excuse letters, Ramadan timetable, campaign progress, Ways to Give, and lobby/kiosk displays — with an embedded Sanity Studio CMS.

---

## Features

### Public site

- **Homepage:** Campaign progress, compact prayer schedule (next prayer + active-row highlight), tonight’s Hilāl card, programs & services, scrollable bulletin preview (all flyers on desktop; top 2 on narrow screens), For Your Scales giving section, and community gallery.
- **Prayer Times & Iqamah:** Daily schedule via [`adhan`](https://github.com/batoulapps/adhan-js) (Karachi / twilight variants), automated Iqamah rules, prayer windows, and Sanity CMS overrides (`/prayer-times`).
- **Hilāl Calendar:** Umm al-Qura Hijri month grid, moon phase / age, and 29th-night sighting prospect language powered by [`astronomy-engine`](https://github.com/cosinekitty/astronomy) (`/calendar`).
- **Ramadan Timetable:** Meeqat-embedded Suhoor / Iftar calendar for Melissa with local intro copy (`/ramadan`). Widget titles come from Meeqat; page keeps its own heading and explanation.
- **Bulletin Board:** Sanity-backed flyers with category filters, lightbox zoom, and admin **display priority** sorting (`/bulletin`; `/flyers` redirects here). Homepage preview fills the right column on large screens and links to the full board.
- **Photo Gallery:** Curated Sanity CDN gallery with lightbox and archive (`/gallery`).
- **Excuse Letters:** Printable Jumu’ah, Ramadan, and Eid letters for school/work (`/excuse-letters`).
- **Ways to Give:** Donorbox (card/ACH), **Zeffy Operations** vs **Zeffy Property**, Zelle accounts, LaunchGood / GoFundMe / Facebook, and Amazon affiliate — on the homepage, footer, and modal (`Ways to Give`).
- **Navigation:** Desktop top nav and mobile drawer include **Home**; mobile bottom bar mirrors primary destinations. Client navigations scroll to the top of the page (hash links still jump to their section).
- **Embedded Sanity Studio:** Editorial CMS at `/admin`.

### Lobby displays

- **Kiosk (`/kiosk`):** Full-screen lobby layout — prayer board, flyer stage, Ways to Give (QR grid with Zeffy Ops / Property / Donorbox, Zelle, fundraiser strip), clock, Hilāl, and automatic sunrise/sunset day/night theme cycle. Reloads at midnight and noon America/Chicago. Append `?hideControls=true` to hide flyer navigation buttons for passive TV displays (and optionally `?theme=day` or `?theme=night` to preview a theme).

---

## Tech Stack

- **Framework:** [Next.js](https://nextjs.org/) (App Router)
- **CMS:** [Sanity](https://www.sanity.io/) (embedded at `/admin`)
- **Styling:** [Tailwind CSS v4](https://tailwindcss.com/)
- **Calculations (local):**
  - [`adhan`](https://github.com/batoulapps/adhan-js) — prayer times
  - [`astronomy-engine`](https://github.com/cosinekitty/astronomy) — lunar / Hilāl helpers under `src/lib/lunar/`
- **Ramadan calendar embed:** [Meeqat](https://mussperiments-meeqat.web.app) iframe (`src/components/MeeqatRamadanEmbed.tsx`)
- **Language:** TypeScript
- **Runtime:** Node.js `>= 24.0.0`

Prayer and Hilāl math currently run **in-browser on this site** (not via a Meeqat API). A future Meeqat API may become a shared source of truth; keep local calc until that API is stable, especially for kiosk/offline use.

---

## Project Structure

```text
masjid-imaan/
├── app/
│   ├── (default)/        # Homepage (campaign, prayer, Hilāl, bulletin preview, programs, gallery)
│   ├── admin/            # Embedded Sanity Studio
│   ├── bulletin/         # Full community bulletin
│   ├── calendar/         # Hilāl calendar
│   ├── display/          # Smartboard / locked lobby display
│   ├── excuse-letters/   # Excuse letter generator
│   ├── flyers/           # Redirects to /bulletin
│   ├── gallery/          # Photo gallery & archive
│   ├── kiosk/            # Full-screen kiosk lobby UI
│   ├── prayer-times/     # Full prayer schedule
│   ├── privacy/          # Privacy policy
│   ├── ramadan/          # Ramadan timetable (Meeqat embed)
│   └── terms/            # Terms of service
├── components/           # Site chrome (header, footer, mobile-menu, site-frame, features)
├── schemas/              # Sanity schemas (campaign, flyer, galleryImage, prayerSettings, …)
├── scripts/              # seed-sanity.mjs, upload-gallery.mjs
└── src/
    ├── components/       # PrayerTimes, HilalCalendar, FlyerBoard, KioskDisplay, DonationModal, …
    └── lib/              # Sanity client, iqamah rules, melissa coords, lunar helpers
```

---

## Getting Started

### Prerequisites

- [Node.js](https://nodejs.org/) `>= 24.0.0`
- [npm](https://www.npmjs.com/) (or pnpm / yarn)

### Environment Setup

Create a `.env` or `.env.local` in the project root:

```bash
PUBLIC_SANITY_PROJECT_ID=zy8zabah
PUBLIC_SANITY_DATASET=production
```

| Variable                   | Used by                                  | Notes                                        |
| -------------------------- | ---------------------------------------- | -------------------------------------------- |
| `PUBLIC_SANITY_PROJECT_ID` | App (Sanity client)                      | Defaults to `zy8zabah` if unset              |
| `PUBLIC_SANITY_DATASET`    | App (Sanity client)                      | Defaults to `production` if unset            |
| `SANITY_WRITE_TOKEN`       | `npm run seed`, `npm run upload:gallery` | Editor token required for write scripts      |
| `SANITY_API_WRITE_TOKEN`   | `npm run upload:gallery`                 | Alternate name accepted by the upload script |

Public reads use the Sanity CDN. Donation URLs (Donorbox, Zeffy Ops/Property, LaunchGood, etc.) are configured in `src/lib/sanity.ts`, not env vars.

### Installation

```bash
npm install
```

### Running the Development Server

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000). Useful routes while developing:

| Route       | Purpose                                                |
| ----------- | ------------------------------------------------------ |
| `/`         | Homepage                                               |
| `/kiosk`    | Lobby kiosk (`?hideControls=true` hides flyer buttons) |
| `/ramadan`  | Ramadan timetable                                      |
| `/bulletin` | Full flyer board                                       |
| `/admin`    | Sanity Studio                                          |

### Sanity Studio

Inside the Next app: [http://localhost:3000/admin](http://localhost:3000/admin)

Standalone:

```bash
npm run studio
```

### Available Scripts

| Script                   | Command                           | Purpose                                   |
| ------------------------ | --------------------------------- | ----------------------------------------- |
| `npm run dev`            | `next dev`                        | Next.js development server                |
| `npm run build`          | `next build`                      | Production build                          |
| `npm run start`          | `next start`                      | Production server                         |
| `npm run studio`         | `sanity dev --port 3333`          | Standalone Sanity Studio                  |
| `npm run seed`           | `node scripts/seed-sanity.mjs`    | Seed Sanity (needs write token)           |
| `npm run upload:gallery` | `node scripts/upload-gallery.mjs` | Upload gallery images (needs write token) |
| `npm run lint`           | `next lint`                       | ESLint                                    |

---

## Sister Repository

This project is the flagship local house of worship site under the 501(c)(3) foundation **International Mission For Aid And Assistance Network Inc (IMAAN)**:

- **Parent Organization Website:** [`react-masjid-website`](../react-masjid-website) ([al-imaan.org](https://al-imaan.org))
