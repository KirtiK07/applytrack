# 📋 ApplyTrack — Job Application Tracker (MERN)

ApplyTrack is a full-stack MERN application that helps students and job seekers keep track of every job or internship they apply to, from **wishlist → applied → interview → offer / rejected**, in one place.

## The problem

During a job hunt it's common to apply to dozens of roles across LinkedIn, company sites, referrals and email. The details end up scattered across browser tabs, spreadsheets and inboxes, so it's easy to forget follow-ups, lose job links, or lose track of which stage each application is in. ApplyTrack gives each user a private, searchable list of their applications with a live summary of how their pipeline looks.

## Features

- **Accounts**: register, log in and log out with JWT authentication. Passwords are hashed with bcrypt, and the session persists across page reloads.
- **Full CRUD on applications**: company, role, status, location, salary/stipend, job URL, date applied and notes.
- **Pipeline summary**: live counts per status. Clicking a card filters the list.
- **Quick status updates**: change an application's status straight from the table.
- **Search, filter, sort and paginate**: search by company, role or location (debounced), filter by status, sort by newest, oldest or company A–Z, and page through results.
- **Validation in two layers**: instant client-side checks for UX, plus authoritative server-side validation with zod. Field-level server errors are shown next to the matching inputs.
- **Data isolation**: users can only see and change their own applications. Another user's ID returns 404, so the API doesn't reveal which IDs exist.
- **Consistent error handling**: every API error returns `{ message, details? }` with the correct HTTP status (400, 401, 404, 409 or 500).
- **Responsive UI**: works on desktop and mobile.

## Tech stack

| Layer | Technology |
|---|---|
| Frontend | React 19, React Router 7, Vite, plain CSS |
| Backend | Node.js, Express 5 |
| Database | MongoDB with Mongoose 9 |
| Auth | JSON Web Tokens (`jsonwebtoken`), `bcryptjs` |
| Validation | zod |
| Security / logging | helmet, cors, morgan |
| Testing | Node's built-in test runner (`node:test`), supertest, mongodb-memory-server |

## Architecture

```
┌──────────────── React (Vite) ────────────────┐        ┌──────────── Express API ────────────┐       ┌─────────┐
│ pages/  Login · Register · Dashboard         │  JSON  │ routes → requireAuth → validate (zod)│       │         │
│ components/ ApplicationForm · Table · Modal  │ ─────► │        → controllers → Mongoose     │ ────► │ MongoDB │
│ context/AuthContext (user + token)           │  /api  │ errorHandler → { message, details } │       │         │
│ api/client.js (fetch wrapper + ApiError)     │ ◄───── │                                      │       └─────────┘
└──────────────────────────────────────────────┘        └──────────────────────────────────────┘
```

```
.
├── client/                     # React frontend
│   ├── src/
│   │   ├── api/client.js       # fetch wrapper: base URL, auth header, error normalisation
│   │   ├── context/AuthContext.jsx
│   │   ├── components/         # ApplicationForm, ApplicationTable, StatsBar, Modal, Navbar, ...
│   │   ├── pages/              # Login, Register, Dashboard
│   │   ├── constants.js        # status list shared by the UI
│   │   └── hooks.js            # useDebounce
│   └── vite.config.js          # dev proxy /api → http://localhost:5000
└── server/                     # Express API
    ├── src/
    │   ├── config/             # env loading, MongoDB connection
    │   ├── models/             # User, Application (Mongoose schemas)
    │   ├── validators/         # zod request schemas
    │   ├── middleware/         # requireAuth, validate, errorHandler
    │   ├── controllers/        # request handlers (business logic)
    │   ├── routes/             # URL → middleware → controller wiring
    │   ├── utils/ApiError.js
    │   ├── app.js              # builds the Express app (imported by tests)
    │   └── server.js           # connects to DB and starts listening
    └── tests/                  # API integration tests
```

**Request flow:** a request to `/api/applications` first passes `requireAuth`, which verifies the JWT and loads `req.user`. Next, the `validate` middleware parses and sanitises the body or query with zod. The controller then queries MongoDB, always scoped to `user: req.user._id`. Any thrown error ends up in `errorHandler`, which formats the JSON response. Express 5 forwards rejected promises from async handlers automatically, so controllers don't need `try/catch`.

`app.js` and `server.js` are separate files so the tests can import the app without opening a port or connecting to a real database.

### Data model

**User**: `name`, `email` (unique, lowercase), `password` (bcrypt hash with `select: false`, so it's never returned), plus timestamps.

**Application**: `user` (ref → User), `company`, `role`, `status` (`wishlist | applied | interview | offer | rejected`), `location`, `jobUrl`, `salary`, `appliedDate`, `notes`, plus timestamps. It has a compound index on `{ user, status }` for the main list and filter query.

### REST API

All `/api/applications` routes require `Authorization: Bearer <token>`.

| Method | Endpoint | Description |
|---|---|---|
| GET | `/api/health` | Health check |
| POST | `/api/auth/register` | Create an account → `{ token, user }` |
| POST | `/api/auth/login` | Log in → `{ token, user }` |
| GET | `/api/auth/me` | Current user |
| GET | `/api/applications?status=&search=&sort=newest\|oldest\|company&page=&limit=` | List → `{ items, pagination }` |
| GET | `/api/applications/stats` | `{ total, byStatus: { wishlist, applied, ... } }` |
| POST | `/api/applications` | Create |
| GET | `/api/applications/:id` | Get one |
| PATCH | `/api/applications/:id` | Partial update |
| DELETE | `/api/applications/:id` | Delete (204) |

Example validation error:

```json
{
  "message": "Validation failed",
  "details": [
    { "field": "company", "message": "Company is required" },
    { "field": "jobUrl", "message": "Enter a valid URL (including https://)" }
  ]
}
```

## Setup & installation

**Prerequisites:** Node.js 20 or later, and a MongoDB instance: either a local `mongod` or a free MongoDB Atlas cluster.

```bash
git clone https://github.com/KirtiK07/applytrack.git applytrack
cd applytrack

# Backend
cd server
npm install
cp .env.example .env          # then edit MONGODB_URI and JWT_SECRET

# Frontend
cd ../client
npm install
```

`server/.env`:

| Variable | Example | Purpose |
|---|---|---|
| `PORT` | `5000` | API port |
| `MONGODB_URI` | `mongodb://127.0.0.1:27017/applytrack` | MongoDB connection string |
| `JWT_SECRET` | a long random string | Signs auth tokens |
| `JWT_EXPIRES_IN` | `7d` | Token lifetime |
| `CLIENT_URL` | `http://localhost:5173` | Allowed CORS origin |

## Running the application

Use two terminals:

```bash
# Terminal 1 – API on http://localhost:5000
cd server && npm run dev

# Terminal 2 – React app on http://localhost:5173
cd client && npm run dev
```

Open http://localhost:5173, create an account and start adding applications. In development, Vite proxies `/api` to the Express server, so no CORS setup is needed.

Production build of the frontend: `cd client && npm run build` (output goes to `client/dist`).

## Testing

```bash
cd server && npm test
```

There are 22 API integration tests. They run against an **in-memory MongoDB** (mongodb-memory-server), so no database setup is needed and real data is never touched. The first run downloads a MongoDB binary of about 85 MB. The tests cover:

- **Auth**: registration and password hashing, field-level validation errors, duplicate emails (case-insensitive), login success and failure, `/me` with valid, missing and invalid tokens, malformed JSON, and unknown routes.
- **Applications**: the auth requirement, create and persist, validation of required fields, the status enum and URL format, filter, search, sort and pagination, regex characters in search treated as plain text, invalid query params, partial update, empty PATCH rejected, delete, invalid and missing IDs, **cross-user isolation**, and stats aggregation.

The UI was also tested end-to-end in Chrome, covering: register with validation, the empty state, creating an application with client and server validation, filtering with the stat cards, debounced search, the no-results state, inline status change updating the stats, edit, delete, the session persisting across reload, logout, and a wrong-password error.

### Bugs and edge cases handled

- **Tests crashed on startup** with `Missing required environment variable: MONGODB_URI`. ES module `import`s are hoisted, so setting `process.env.NODE_ENV = 'test'` inside the test file ran *after* `config/env.js` had already checked the environment. The fix was to set it in `tests/env.js`, which `tests/helpers.js` imports first, so it runs before any app module loads and works in every shell, including on Windows.
- **Regex injection in search**: the user's search text is passed to `new RegExp(...)`, so input like `c++` would throw or match the wrong things. It is now escaped first, and a test covers it.
- **`/stats` was shadowed by `/:id`**: Express matches routes in order, so `/stats` must be registered before `/:id`. Otherwise "stats" is treated as an ID.
- **Deleting the last item on a page** left the user on an empty page. The dashboard now steps back one page in that case.

## Screenshots

| Dashboard | Add application |
|---|---|
| ![Dashboard](docs/screenshots/dashboard.png) | ![Add application](docs/screenshots/add-application.png) |

| Search | Validation | Login error | Mobile |
|---|---|---|---|
| ![Search](docs/screenshots/search.png) | ![Register validation](docs/screenshots/register-validation.png) | ![Login error](docs/screenshots/login-error.png) | ![Mobile](docs/screenshots/mobile.png) |

## Known limitations

- The JWT is stored in `localStorage`. That's simple, but an httpOnly cookie with CSRF protection would be safer against XSS.
- There's no refresh-token flow. When a token expires (default 7 days), the dashboard shows an "Invalid or expired token" error, and the user is only sent to the login page on the next reload.
- If the API is unreachable while the page reloads, the stored token is cleared and the user has to log in again.
- Search requests aren't cancelled, so on a slow network an older response could briefly overwrite a newer one.
- There's no password reset or email verification.
- Search uses a case-insensitive regex. That's fine per user, but a MongoDB text or Atlas Search index would scale better.
- On narrow screens the table scrolls horizontally instead of switching to a card layout.
- There are no automated frontend unit tests. The UI was verified with a scripted browser run (see above).
- There's no rate limiting on auth endpoints. `express-rate-limit` would be the next addition.

## AI development experience: Code0

| # | Task | How Code0 helped | What I verified independently | Outcome |
|---|---|---|---|---|
| 1 | Understand the create-application flow | Traced the request from the React form to MongoDB, naming the files and functions in order | Compared the answer with the source. The order was right, but it placed the zod schema in `validate.js` (it is in `schemas.js`), skipped `middleware/auth.js`, and left out the `/api` prefix | A corrected picture of the full request flow, including why login is checked before validation |
| 2 | Fix case-sensitive company sorting | Added a MongoDB collation to the list query and wrote a test for it | Reproduced the bug in the app first (Beta, Zoom, apple), reviewed the one-line change, and ran the full test suite | Company A–Z sorting now ignores capital letters |
| 3 | Test that users can't edit each other's applications | Wrote a test that expects a 404 and an unchanged record | Temporarily removed the owner check in `findOwned` to confirm the test fails, then restored it and re-ran the suite | Cross-user updates are now covered; all 22 tests pass |
