# Bluehouse Clinic — website and backend prototype

A responsive, patient-facing website with a local Node.js + SQLite backend. It is designed to demonstrate the intended look, capacity and user journey while real clinic details remain placeholders.

## Requirements
- Node.js 22.5 or newer (Node 24 recommended). This prototype uses Node's built-in `node:sqlite` module; it is experimental in some Node 22 releases.
- No npm packages are required.

## Run locally on Windows
1. Extract this folder.
2. Open the folder in VS Code.
3. Copy `.env.example` to `.env`.
4. Change `ADMIN_KEY` in `.env` to a long, private random string (at least 20 characters).
5. Open the VS Code terminal and run `node server.js` (or `npm start`).
6. Open `http://localhost:3000` in Chrome.
7. Staff desk: `http://localhost:3000/staff`.

The SQLite database is created automatically at `data/bluehouse.sqlite` the first time the server runs.

## Included
- Refined responsive website, with large touch targets, keyboard focus, skip link, mobile navigation, text-size control, a system-aware dark-mode toggle, and reduced-motion support.
- Patient appointment-request form with server-side validation and persistent SQLite storage.
- Private feedback collection with a separate optional publication consent. Reviews are displayed only after explicit patient permission and staff approval.
- Staff desk protected by a prototype access key; staff can manage appointment requests and review feedback, approve permitted reviews, hide them or delete submissions.
- Two compressed AI-generated illustrative images (reception and consultation). They are not photographs of Bluehouse premises, staff or patients and must be labelled as illustrative.

## Prototype limitations — important
- This is a local demonstration, not a production clinical system.
- Appointment requests are saved as `Pending`; no live calendar, availability check, double-booking prevention, reminders or confirmed booking workflow is connected.
- WhatsApp, SMS and email delivery are not connected. Contact numbers and location are placeholders.
- The staff key is a simple prototype gate, not full user authentication. Before deployment, implement individual staff accounts, secure sessions, roles, audit logs, HTTPS, backups, monitoring and secret management.
- Do not enter real patient health information. The privacy notice, consent flow, retention policy, access controls and security controls must be reviewed before real use under applicable Nigerian data-protection and healthcare requirements.
- Clinic address, phone, WhatsApp, email, opening days, qualifications, services, doctor portrait and Care Card benefits are placeholders. Replace only with clinic-approved facts.
- The Care Card is a visual concept; no patient rewards ledger is implemented.
- The emergency section is informational; confirm the clinic's approved emergency wording and phone-routing before launch.

## API
- `GET /api/health`
- `POST /api/appointments`
- `POST /api/feedback`
- `GET /api/staff/appointments` (staff key required)
- `PATCH /api/staff/appointments/:id` (staff key required)
- `DELETE /api/staff/appointments/:id` (staff key required)
- `GET /api/reviews` (public; returns only approved feedback with publication consent)
- `GET /api/staff/feedback` (staff key required)
- `PATCH /api/staff/feedback/:id` with `approve`, `hide` or `delete` (staff key required)
