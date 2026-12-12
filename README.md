# LifeDrops — Blood Donor Finder

LifeDrops is an existing MERN stack (MongoDB, Express.js, React.js, Node.js) web application refined for the Software Developer Intern technical assessment at Frigga Cloud Labs. It connects blood donors with recipients through admin-verified donor profiles and privacy-preserving donation requests.

## Problem Statement

During urgent medical situations, finding compatible blood donors nearby is often delayed by fragmented contacts or unverified listings, while sharing donor phone numbers publicly creates privacy and spam concerns. LifeDrops addresses this by requiring admin verification before donor profiles appear in search results and keeping donor contact details hidden until a donor explicitly accepts a request.

## Features

- **User Authentication**: Registration and login using `bcryptjs`-hashed passwords (with 72-byte UTF-8 limit enforcement) and JWT session authentication.
- **Hardened Role-Based Authorization**: Protected middleware verifies the user still exists in MongoDB and checks the current database role on every authenticated/admin request. Public registration always assigns `role: 'user'`.
- **Secure Admin Creation**: `npm run create-admin` CLI script supporting environment variables or interactive terminal input without hardcoded credentials.
- **Donor Registration & Verification**: Users submit donor applications with blood group, city, address, and optional last donation date. Profiles remain hidden from search until approved by an admin.
- **Donor Search & Preliminary Eligibility Check**: Search verified, active, and available donors by blood group and city. Computes a preliminary 3-month donation interval indicator (not medical clearance) and excludes private phone/address fields at the database query level.
- **Peer-to-Peer Donation Requests**: Recipients send requests to approved, active, available donors with matching blood groups. Duplicate pending requests and self-requests are blocked. Donors accept or decline incoming requests with REST API refresh controls.
- **Contact Privacy Protection**: Donor and requester phone numbers and email addresses are masked by the backend until the request status is `Approved`.
- **Feedback & Admin Dashboard**: Authenticated users submit feedback (author name derived from the authenticated account), while admins review metrics, approve/reject donors, reset user passwords, and monitor requests and feedback.

## Technology Stack

- **Frontend**: React 19, Vite, React Router DOM, Tailwind CSS v4, Axios, Lucide React, React Hot Toast
- **Backend**: Node.js, Express 5, Mongoose 9, JSON Web Tokens (`jsonwebtoken`), `bcryptjs`, CORS, `dotenv`
- **Database**: MongoDB
- **Testing & Linting**: Node.js built-in test runner (`node:test`), ESLint

## Application Architecture

```text
+-------------------+       REST API (JSON + JWT)       +---------------------+
|   React Client    |  <----------------------------->  |   Express.js API    |
|  (Vite + Axios)   |     Authorization: Bearer ...     |  (Controllers, Auth |
+-------------------+                                   |   & Validation)     |
                                                        +----------+----------+
                                                                   |
                                                                   | Mongoose ODM
                                                                   v
                                                        +---------------------+
                                                        |      MongoDB        |
                                                        | (Users, Donors,     |
                                                        |  Requests, Feedback)|
                                                        +---------------------+
```

1. **React Frontend (`client/`)**: Single-page application communicating with Express via an Axios instance (`src/utils/api.js`) that attaches the JWT from `sessionStorage`.
2. **Express Backend (`server/`)**: RESTful API organized into `config/`, `models/`, `middleware/`, `controllers/`, `routes/`, `utils/`, and `scripts/`, with centralized JSON error handling and startup environment validation.
3. **MongoDB**: Stores `User`, `Donor`, `BloodRequest`, and `Feedback` collections in an isolated assessment database (`blood-donor-finder-db`).

## Project Folder Structure

```text
blood-donor-finder/
├── client/
│   ├── public/
│   │   └── favicon.svg
│   ├── src/
│   │   ├── components/
│   │   │   ├── Navbar.jsx
│   │   │   └── ProtectedRoute.jsx
│   │   ├── pages/
│   │   │   ├── AdminDashboard.jsx
│   │   │   ├── Dashboard.jsx
│   │   │   ├── DonorForm.jsx
│   │   │   ├── Home.jsx
│   │   │   ├── Login.jsx
│   │   │   └── Register.jsx
│   │   ├── utils/
│   │   │   ├── AuthContext.jsx
│   │   │   ├── ThemeContext.jsx
│   │   │   └── api.js
│   │   ├── App.jsx
│   │   ├── index.css
│   │   └── main.jsx
│   ├── .env.example
│   ├── eslint.config.js
│   ├── index.html
│   ├── package.json
│   ├── postcss.config.js
│   └── vite.config.js
├── screenshots/
│   ├── admin-dashboard.png
│   ├── blood-requests.png
│   ├── donor-registration.png
│   ├── donor-search.png
│   └── home.png
├── server/
│   ├── config/
│   │   ├── constants.js
│   │   ├── db.js
│   │   └── env.js
│   ├── controllers/
│   │   ├── authController.js
│   │   ├── donorController.js
│   │   ├── feedbackController.js
│   │   ├── requestController.js
│   │   └── userController.js
│   ├── middleware/
│   │   └── auth.js
│   ├── models/
│   │   ├── BloodRequest.js
│   │   ├── Donor.js
│   │   ├── Feedback.js
│   │   └── User.js
│   ├── routes/
│   │   ├── authRoutes.js
│   │   ├── donorRoutes.js
│   │   ├── feedbackRoutes.js
│   │   ├── requestRoutes.js
│   │   └── userRoutes.js
│   ├── scripts/
│   │   └── createAdmin.js
│   ├── tests/
│   │   └── api.test.js
│   ├── utils/
│   │   └── validation.js
│   ├── .env.example
│   ├── app.js
│   ├── package.json
│   └── server.js
├── .gitignore
├── package.json
└── start.js
```

## Setup and Installation

### Prerequisites

- Node.js (v18+ recommended; tested on v24.9.0)
- MongoDB running locally or a MongoDB Atlas connection string

### 1. Install All Dependencies

From the `blood-donor-finder/` root folder:

```bash
npm run install-all
```

### 2. Environment Variable Configuration

Create `.env` files from the provided `.env.example` templates before starting the servers.

**`server/.env`** (see `server/.env.example`):

```env
MONGO_URI=mongodb://127.0.0.1:27017/blood-donor-finder-db
JWT_SECRET=replace_with_a_strong_random_secret
PORT=5001
CLIENT_URL=http://localhost:5173
```

**`client/.env`** (see `client/.env.example`):

```env
VITE_API_URL=http://localhost:5001/api
```

### 3. Create an Admin Account

Public registration always creates standard `user` accounts. To create an administrator account on an empty database, run from `blood-donor-finder/`:

```bash
npm run create-admin
```

You will be prompted interactively for the admin's name, email, phone, blood group, city, and password (masked input), or you can supply `ADMIN_NAME`, `ADMIN_EMAIL`, `ADMIN_PASSWORD`, `ADMIN_PHONE`, `ADMIN_BLOOD_GROUP`, and `ADMIN_CITY` environment variables.

## Running the Application

Start both the backend and frontend together from `blood-donor-finder/`:

```bash
npm run dev
```

Or run them individually:
- Backend (`server/`): `npm run dev`
- Frontend (`client/`): `npm run dev`

Build the frontend for production:

```bash
npm run build
```

## Application Screenshots

### Home Page
Landing page introducing the verified peer-to-peer blood donor network and navigation.
![Home Page](screenshots/home.png)

### Donor Search
Verified donor search with blood group and city filters, plus preliminary 3-month eligibility indicators.
![Donor Search](screenshots/donor-search.png)

### Donor Registration
Donor application form for submitting blood group, contact details, city, address, and optional last donation date.
![Donor Registration](screenshots/donor-registration.png)

### Donation Requests
Sent requests view showing contact information revealed after acceptance and hidden while pending.
![Blood Requests](screenshots/blood-requests.png)

### Admin Dashboard
Admin control center displaying platform metrics and pending donor applications for approval or rejection.
![Admin Dashboard](screenshots/admin-dashboard.png)

## Automated Testing and Quality Checks

Run all commands from `blood-donor-finder/`:

```bash
npm test
npm run lint
npm run build
```

### Actual Final Verification Results

- **Backend Integration Tests (`npm test`)**: **12/12 passed** (0 failed, 0 skipped) against an isolated disposable `blood-donor-finder-test` MongoDB database. Covers health check, 404 JSON routes, malformed JSON handling, missing/malformed/expired/wrong-secret JWT rejection, deleted-user and stale-admin token rejection, input/type/72-byte password validation, registration/login/admin-reset, donor validation & privacy-preserving search, request state/blood-group/authorization rules, contact masking before/after approval and rejection, and feedback author integrity.
- **Frontend Linting (`npm run lint`)**: Passed with **0 errors, 0 warnings**.
- **Frontend Production Build (`npm run build`)**: Built cleanly (`dist/`).

## AI Development Experience (Code0)

As required for the assessment, the mandatory **Code0** VS Code extension (CodeZero by Frigga Labs) was used with OpenRouter's free model to analyze, review, and test this existing personal MERN project across three specific tasks:

### Task 1: Application Architecture Analysis
- **Task Given**: Inspect the codebase and explain the end-to-end architecture and data flows.
- **How Code0 Assisted**: Code0 performed a read-only walkthrough of the frontend and backend source files, tracing React-to-Express Axios communication, MongoDB models (`User`, `Donor`, `BloodRequest`, `Feedback`), JWT authentication, role-based authorization, donor verification, donation requests, and contact privacy.
- **Output / Findings**: Code0 confirmed that the application uses a clean, straightforward MERN structure that did not require a redesign, and mapped the key files for interview explanation.
- **Verification & Benefit**: Clarified module responsibilities and helped organize the architecture documentation.

### Task 2: Security and Code Quality Review
- **Task Given**: Perform a security and code quality review of the backend APIs and middleware.
- **How Code0 Assisted**: Code0 inspected the middleware, models, and controllers and prepared a security refinement plan. Direct code application through Code0 was blocked because it did not recognize the local repository, so a subsequent read-only review produced detailed findings and recommended changes.
- **Output / Findings**: Identified stale JWT role claims, deleted-account token acceptance, internal `error.message` leakage in controller catch blocks, duplicated `BLOOD_GROUPS` constants, bcrypt 72-byte input handling, donor/request validation gaps, and feedback author impersonation.
- **Verification & Benefit**: The recommendations were subsequently reviewed, adapted, implemented, and verified using Antigravity.

### Task 3: Automated Testing and Test Generation
- **Task Given**: Review existing backend integration tests, run them, and propose additional security and workflow test cases.
- **How Code0 Assisted**: Code0 inspected `server/tests/api.test.js` and executed the existing suite using Node.js's built-in test runner against the local `blood-donor-finder-test` database.
- **Output / Findings**: Code0 reported **6/6 tests passed** on the existing suite and generated 16 additional proposed integration test cases targeting authentication edge cases, validation, authorization, and privacy boundaries.
- **Verification & Benefit**: Using Antigravity, the proposed scenarios were adapted to match the hardened backend and integrated into `server/tests/api.test.js`, resulting in the final **12/12 passing** integration test suite.

## Known Limitations

- Donation request updates rely on post-action refreshes and manual **Refresh List** buttons rather than real-time push notifications.
- The 3-month donor eligibility indicator is a preliminary application check based on user-reported dates, not medical clearance.
- Login rate limiting uses an in-memory `Map` per server process, which resets on server restart and is suitable only for single-instance deployments.
