# EMPHSS School Portal

A modern, full-stack school management, digital identity, fee & finance, and AI-assisted portal built for **English Medium Public Higher Secondary School (EMPHSS), Bawli (Saaj, Thana Mandi, Rajouri, J&K)**.

**Live Portal:** [https://emphss.vercel.app](https://emphss.vercel.app)

---

## Key Features

### Student & Parent Portal
- **3-Factor Secure Student Lookup:** Passwordless verification using **Class & Roll No. (or Student ID) + Date of Birth + Mother's Name** with rate-limited protection and `HttpOnly` JWT sessions.
- **Instant Digital ID Card & Digital Fee Card:** Downloadable/printable student ID card (`EMPHSS-XXX`), month-by-month Digital Fee Card (2027–28 session), previous balance tracking, and **Admission Confirmed / Pending** status badge.
- **Online Admission & Printable A4 Form:** Multi-step digital admission registration with photo upload, plus a downloadable **A4 Printable Admission Form (JPG)** ready for mobile gallery & office submission.
- **Profile & Photo Correction Requests:** Students can submit profile updates — including **new student photo uploads** — for Admin side-by-side review and approval.
- **Student Study Corner & Weekly Quiz Leaderboard:** Interactive quizzes with an **automatic Sunday IST weekly reset** that archives and showcases the previous week's Top 3 Winners.
- **Dynamic Notice Board & Colorful Date Sheets:** Pinned school notices, auto-formatted colorful exam Date Sheets, and automatic regional & national holiday alerts.
- **Explore School Life, Record Office, Contact & Privacy Policy:** Mobile-optimized campus gallery, dedicated Record Office desk (`/record-office`), Office Helplines & Google Maps (`/contact`), and Privacy Policy (`/privacy-policy`).

### EMPHSS AI Assistant
- **Role-Aware School Assistant:** Answers general school, admission, ID card, notice, date sheet, and contact queries for students/parents, while strictly enforcing **privacy guards** (never exposing personal student/fee data or staff-only notices to public users).
- **Dedicated Teacher & Admin AI Modes:** Provides authorized operational assistance for faculty and school administration.

### Teacher Portal
- **Faculty Dashboard & Private Staff Notices:** Role-authenticated teacher portal with a dedicated **Staff-Only Notice Board** invisible to students/public.
- **Digital Award Roll & Class Directory:** Class & exam-wise marks entry (`Nursery` to `12th`), pending registration approvals, and leave request management.
- **Role-Based Monitoring Access:** Principal, Record Section, and Fee Section staff get unified access to School & Finance Monitoring.

### Admin Dashboard & Finance Hub
- **2027–28 Fee Management Workspace:** Session-wise Student Fee Setup (split into Pending vs. Completed), Admission Fee setup & collection, Multi-Month fee collection with receipts, and Previous Balance tracking.
- **School Budget & Expense Tracker:** Clean expenses-first daily budget ledger with CSV export and March 2027+ session filtering.
- **Student & Teacher Management:** Search, filter (Class, Transport, Buses, Status, Gender), direct **Admin Student Photo Upload**, side-by-side Correction Approval, and CSV export with formula-injection protection.
- **Session & Class Promotion:** Transactional year-end class promotion (`Nursery` → `12th` → `Passed Out`) with hold-back support and audit logs.
- **Settings, Date Sheet Builder & Access Control:** One-click colorful Date Sheet template builder, public/staff notice publishing, registration toggle, and teacher passcode rotation.

---

## Security & SEO Architecture

- **Authentication & Sessions:** Signed `HS256` JWTs (`jose`) in `HttpOnly`, `SameSite=Lax`, `Secure` cookies with server-side `sessionVersion` revocation.
- **Password Security:** `bcryptjs` hashing for admin & staff credentials (no plaintext exposure).
- **Serverless Rate Limiting:** PostgreSQL-backed atomic rate limiter (`RateLimit` model) protecting login, student lookup, and registration endpoints.
- **Authorization & IDOR Protection:** Server-side role checks across SSR pages and API routes, teacher profile ownership binding, and pending-only approval guards.
- **HTTP & Data Hardening:** Strict `Content-Security-Policy`, `X-Frame-Options`, `X-Content-Type-Options: nosniff`, `Referrer-Policy`, `Permissions-Policy`, and CSV formula-injection neutralization.
- **SEO & Social Sharing:** Dynamic `sitemap.xml`, `robots.txt`, OpenGraph metadata with custom preview card, and School JSON-LD structured data.

---

## Tech Stack

- **Framework:** Next.js 16 (App Router, Turbopack), React 19, TypeScript
- **Styling:** Tailwind CSS v4, Lucide Icons
- **Database & ORM:** PostgreSQL (Neon) + Prisma ORM (`@prisma/client`)
- **Security & Auth:** `jose` (JWT), `bcryptjs`
- **Deployment:** Vercel

---

## Local Development Setup

1. **Clone the repository**
   ```bash
   git clone https://github.com/NafeesAhmedBhatti/emphss-portal.git
   cd emphss-portal
   ```

2. **Install dependencies**
   ```bash
   npm install
   ```

3. **Configure environment variables**
   Copy `.env.example` to `.env` and fill in your PostgreSQL connection strings and JWT secret:
   ```bash
   cp .env.example .env
   ```

4. **Push Prisma schema & generate client**
   ```bash
   npx prisma db push
   npx prisma generate
   ```

5. **Run the development server**
   ```bash
   npm run dev
   ```

6. **Run build & security verification**
   ```bash
   npm run build
   node --test tests/security.test.mjs
   ```
