# LifeDrops — Blood Donor Finder

LifeDrops is an existing MERN stack (MongoDB, Express.js, React.js, Node.js) web application refined for the Software Developer Intern technical assessment at Frigga Cloud. It connects blood donors with recipients through admin-verified donor profiles and privacy-preserving donation requests.

## Problem Statement

During urgent medical situations, finding compatible blood donors nearby is often delayed by fragmented contacts or unverified listings, while sharing donor phone numbers publicly creates privacy and spam concerns. LifeDrops addresses this by requiring admin verification before donor profiles appear in search results and keeping donor contact details hidden until a donor explicitly accepts a request.

## Features and Functionality

- **User Authentication**: Registration and login using bcrypt-hashed passwords and JWT-based session authentication.
- **Role-Based Access Control**: Separate routes and permissions for standard users and administrators. Public registration always assigns `role: 'user'`.
- **Admin Account Creation**: Secure `npm run create-admin` CLI script supporting environment variables or interactive terminal input without hardcoded credentials.
- **Donor Registration & Verification**: Users submit donor applications with blood group, city, address, and optional last donation date. Profiles remain hidden from search until approved by an admin.
- **Donor Search & Preliminary Eligibility Check**: Search verified donors by blood group and city. The backend computes a preliminary 3-month donation interval indicator (not medical clearance) and excludes private phone/address fields from search results.
- **Peer-to-Peer Donation Requests**: Recipients send requests to verified donors. Donors can view and accept or decline incoming requests, with straightforward REST API refresh controls on both sent and incoming request views.
- **Contact Privacy Protection**: Donor phone numbers and email addresses are only returned by the API after a request status is updated to `Approved`.
- **Admin Dashboard**: Overview metrics, pending donor approval/rejection, user management with admin password reset, donation request log, and user feedback review.

## Technologies Used

- **Frontend**: React 19, Vite, React Router DOM, Tailwind CSS v4, Axios, Lucide React, React Hot Toast
- **Backend**: Node.js, Express 5, Mongoose 9, JSON Web Tokens (`jsonwebtoken`), `bcryptjs`, CORS, `dotenv`
- **Database**: MongoDB
- **Testing & Linting**: Node.js built-in test runner (`node:test`), ESLint

## Application Architecture

The application follows a standard client-server architecture:

1. **React Frontend (`client/`)**: Single-page application communicating with the Express API via an Axios instance (`src/utils/api.js`) that attaches the JWT from `sessionStorage` to the `Authorization: Bearer <token>` header.
2. **Express Backend (`server/`)**: RESTful API organized into `config/`, `models/`, `middleware/`, `controllers/`, `routes/`, and `scripts/`.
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
├── server/
│   ├── config/
│   │   └── db.js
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
│   ├── .env.example
│   ├── app.js
│   ├── package.json
│   └── server.js
└── .gitignore
```

## Installation Instructions

### Prerequisites

- Node.js (v18+ recommended; tested on v24.9.0)
- MongoDB running locally or a MongoDB Atlas connection string

### 1. Install Backend Dependencies

```bash
cd server
npm install
```

### 2. Install Frontend Dependencies

```bash
cd ../client
npm install
```

## Environment Variable Configuration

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

## Admin Account Creation

Public registration (`POST /api/auth/register`) always creates standard `user` accounts. To create an administrator account on an empty database, run from `server/`:

```bash
npm run create-admin
```

You will be prompted interactively for the admin's name, email, phone, blood group, city, and password (masked input). Alternatively, you can pass environment variables (`ADMIN_NAME`, `ADMIN_EMAIL`, `ADMIN_PASSWORD`, `ADMIN_PHONE`, `ADMIN_BLOOD_GROUP`, `ADMIN_CITY`). The script hashes the password with `bcryptjs` and prevents duplicate accounts with the same email.

## Running the Application

Start both the backend and frontend together from the `blood-donor-finder/` root folder:

```bash
npm run dev
```

Or run them individually:

- Backend (from `server/`): `npm run dev`
- Frontend (from `client/`): `npm run dev`

Build the frontend for production (from `blood-donor-finder/`):

```bash
npm run build
```

## Important API Endpoints

| Method | Endpoint | Access | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/health` | Public | Server health check |
| `POST` | `/api/auth/register` | Public | Register a new standard user |
| `POST` | `/api/auth/login` | Public | Authenticate user and return JWT |
| `POST` | `/api/donor/add` | Authenticated | Submit a donor application |
| `GET` | `/api/donor/me` | Authenticated | Get current user's donor profile |
| `GET` | `/api/donor/search` | Public | Search approved donors by blood group and city |
| `GET` | `/api/donor/all` | Admin | List all donor applications |
| `PUT` | `/api/donor/approve/:id` | Admin | Approve a donor application |
| `PUT` | `/api/donor/reject/:id` | Admin | Reject a donor application |
| `GET` | `/api/donor/stats` | Admin | Get user, donor, and request counts |
| `POST` | `/api/request/create` | Authenticated | Send a donation request to a verified donor |
| `GET` | `/api/request/my` | Authenticated | View sent requests (contact info masked until approved) |
| `GET` | `/api/request/incoming` | Authenticated | View incoming requests directed to the donor |
| `PUT` | `/api/request/p2p-status/:id` | Authenticated | Accept or reject an incoming request |
| `GET` | `/api/user/all` | Admin | List registered users (without passwords) |
| `PUT` | `/api/user/reset-password/:id` | Admin | Reset a user's password |
| `POST` | `/api/feedback/submit` | Authenticated | Submit platform feedback |
| `GET` | `/api/feedback/all` | Admin | View all submitted feedback |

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

## Demonstration Walkthrough

1. Create an admin account using `npm run create-admin` in `server/`.
2. Register two standard user accounts (one donor, one recipient) via `/register`.
3. Log in as the donor, open `/donate`, and submit a donor application.
4. Log in with the admin account, open `/admin`, and approve the pending donor application.
5. Log in as the recipient, open `/dashboard`, search for the verified donor by blood group and city, and click **Request Blood**.
6. Verify under **My Requests** that the donor's phone and email remain hidden while status is `Pending`.
7. Log back in as the donor, open the **Incoming** tab on `/dashboard`, click **Refresh** if needed, and click **Accept**.
8. Refresh **My Requests** on the recipient account to confirm the donor's contact details are now visible.

## Testing Instructions and Actual Results

### Backend API Integration Tests

Run from `server/` (requires MongoDB running locally):

```bash
npm test
```

Actual results (`node --test tests/*.test.js`):
- 6/6 tests passed in 762ms covering health check, registration & role-escalation prevention, login validation, JWT/admin authorization guards, donor application & approval + privacy-preserving search, and contact-info masking before request acceptance.

### Frontend Lint & Production Build

Run from `client/`:

```bash
npm run lint
npm run build
```

Actual results:
- `npm run lint`: 0 errors, 0 warnings.
- `npm run build`: Production bundle built cleanly (`dist/`).

## Known Limitations

- Donation request updates use manual refresh buttons and post-action refreshes rather than real-time push notifications.
- The 3-month donor eligibility indicator is a preliminary application check based on user-reported dates, not medical clearance.

## AI Development Experience (Code0)

*To be completed after personally performing the planned Code0 activities in VS Code.*

### Planned Code0 Development Activities

1. **Authentication Middleware Review** (`server/middleware/auth.js`)
2. **Donor Registration Input Validation** (`server/controllers/donorController.js`)
3. **API Error Handling Improvements** (`server/app.js`, `server/controllers/requestController.js`)
4. **Donor Search & MongoDB Query Review** (`server/models/Donor.js`, `server/controllers/donorController.js`)
5. **Additional Automated API Test Cases** (`server/tests/api.test.js`)
