# Notes App — Full-Stack MERN with TypeScript

A production-ready full-stack note-taking web application built with TypeScript, React, Express, and MongoDB. Engineered with strict typing, clean layered architecture, security hardening, and resilient database life-cycle management.

---

## 🏛️ System Architecture

The backend follows a clean **Layered Architecture (Separation of Concerns)** to ensure high testability, maintainability, and clean decoupling between the HTTP transport layer and business logic:

```text
HTTP Request
     │
     ▼
[Middleware Layer]
  ├── Security (Helmet, CORS)
  ├── Structured Logging (Pino HTTP with correlation IDs)
  ├── Rate Limiter (Brute-force protection)
  ├── JWT Auth Guard (reads httpOnly cookie)
  └── Request Validation (Zod schemas)
     │
     ▼
[Routes Layer] (/api/auth, /api/notes)
     │
     ▼
[Controller Layer] (Request parsing, status codes, async handler)
     │
     ▼
[Service Layer] (Business logic, HTML-to-text extraction, audit logs)
     │
     ▼
[Repository Layer] (Data access, user-scoped queries, soft delete)
     │
     ▼
[Mongoose Models & MongoDB 7.0] (Compound indexes, TTL indexes, text search)
```

### Architectural Highlights
- **Layer Decoupling**: Controllers handle HTTP semantics; Services contain core domain logic; Repositories manage database queries strictly scoped by `userId`.
- **Tenant Isolation**: Every note query in the repository enforces `user: req.user.id` to prevent cross-tenant data access.
- **Security-First Defaults**:
  - Auth tokens are delivered strictly via **`httpOnly`** cookies (`SameSite=Lax` in development, `SameSite=None; Secure` in production) (immune to XSS token theft).
  - Passwords hashed using **bcrypt** with 12 salt rounds.
  - Zero raw request bodies in 500 error logs to prevent credential leakage (CWE-532).
  - Stack traces exposed exclusively in explicit development mode (CWE-209).
  - Docker MongoDB published only on loopback `127.0.0.1:27017` (CWE-668).
- **Graceful Lifecycle Management**:
  - Server boot uses non-blocking connection retry with exponential backoff (capped at 30s).
  - Unified process shutdown handles `SIGINT`, `SIGTERM`, and unhandled rejections with a 10-second safety deadline while retaining error exit codes.

---

## 💻 Tech Stack

### Backend
- **Runtime**: Node.js (ES Modules, `"type": "module"`)
- **Language**: TypeScript 5.7+ (Strict Mode, zero `any`)
- **Web Framework**: Express 5.x
- **Database**: MongoDB 7.0 + Mongoose 9.x
- **Authentication**: JWT (`jsonwebtoken`) in `httpOnly` secure cookies + `bcryptjs`
- **Validation**: Zod
- **Logging**: Pino & `pino-http` (structured JSON logging)
- **Security**: Helmet, CORS, Cookie-Parser, Express-Rate-Limit
- **Code Quality**: ESLint 10 (Flat Config), Prettier

### Infrastructure
- **Docker Compose**: Containerized MongoDB 7.0 with persistent data volumes and health checks

---

## 📂 Project Structure

```text
cohort-10-mern-20650-iman/
├── backend/
│   ├── src/
│   │   ├── config/
│   │   │   ├── db.ts               # Mongoose connection & status
│   │   │   └── env.ts              # Validated environment configuration
│   │   ├── controllers/
│   │   │   ├── authController.ts   # Signup, login, logout, me handlers
│   │   │   └── noteController.ts   # Note CRUD & trash handlers
│   │   ├── logger/
│   │   │   └── index.ts            # Pino logger instance
│   │   ├── middleware/
│   │   │   ├── auth.ts             # JWT httpOnly cookie verification
│   │   │   ├── csrf.ts             # Trusted-origin check for mutations
│   │   │   ├── errorHandler.ts     # Global exception & body parser mapper
│   │   │   ├── notFound.ts         # 404 handler
│   │   │   ├── rateLimiter.ts      # Rate limiter middleware
│   │   │   ├── requestLogger.ts    # Correlation ID & request logging
│   │   │   └── validate.ts         # Zod body & query validation
│   │   ├── models/
│   │   │   ├── Note.ts             # Note schema with indexes & TTL
│   │   │   └── User.ts             # User schema with email index
│   │   ├── repositories/
│   │   │   ├── noteRepository.ts   # Database operations for notes
│   │   │   └── userRepository.ts   # Database operations for users
│   │   ├── validations/
│   │   │   ├── authValidation.ts   # Signup & login schemas
│   │   │   └── noteValidation.ts   # Note body & filter schemas
│   │   ├── routes/
│   │   │   ├── authRoutes.ts       # /api/auth routes
│   │   │   └── noteRoutes.ts       # /api/notes routes
│   │   ├── services/
│   │   │   ├── authService.ts      # Auth logic, JWT issuance, audit logs
│   │   │   └── noteService.ts      # Note business logic & text extraction
│   │   ├── types/
│   │   │   ├── auth.ts             # User & JWT TypeScript types
│   │   │   ├── express.d.ts        # Express Request augmentation (req.user)
│   │   │   └── note.ts             # DTOs and filter interfaces
│   │   ├── utils/
│   │   │   ├── AppError.ts         # Standard operational error class
│   │   │   ├── asyncHandler.ts     # Async route wrapper
│   │   │   └── htmlToText.ts       # HTML to plain text for search
│   │   ├── app.ts                  # Express application setup
│   │   └── server.ts               # Startup, DB retry & graceful shutdown
│   ├── eslint.config.js            # ESLint 10 configuration
│   ├── package.json
│   └── tsconfig.json
├── docker-compose.yml              # Local MongoDB 7.0 container setup
├── TASKS.md                        # Task checklist & roadmap
└── README.md                       # Project documentation
```

---

## 📡 API Endpoints

### 1. Health Check
| Method | Endpoint | Description | Auth Required |
|---|---|---|---|
| `GET` | `/api/health` | Live service & database connection status | No |

### 2. Authentication (`/api/auth`)
| Method | Endpoint | Description | Auth Required |
|---|---|---|---|
| `POST` | `/api/auth/signup` | Register user & issue httpOnly cookie | No (Rate Limited) |
| `POST` | `/api/auth/login` | Login user & issue httpOnly cookie | No (Rate Limited) |
| `POST` | `/api/auth/logout` | Clear auth cookie (works with a missing or expired cookie) | No |
| `GET` | `/api/users/me` | Fetch currently logged-in user profile | Yes (Cookie) |

### 3. Notes CRUD & Trash (`/api/notes`)
| Method | Endpoint | Description | Auth Required |
|---|---|---|---|
| `GET` | `/api/notes` | List active notes (supports `?tag=&color=&pinned=&search=`) | Yes (Cookie) |
| `POST` | `/api/notes` | Create a new note | Yes (Cookie) |
| `GET` | `/api/notes/:id` | Get note by ID | Yes (Cookie) |
| `PUT` | `/api/notes/:id?updatedAt=` | Update note; `409 NOTE_CHANGED` if the note is still active but changed since `updatedAt`, `404 NOTE_NOT_FOUND` if it is in trash or does not exist | Yes (Cookie) |
| `DELETE` | `/api/notes/:id?updatedAt=` | Move note to trash (Soft Delete); `409 NOTE_CHANGED` if the note is still active but changed since `updatedAt`, `404 NOTE_NOT_FOUND` if it is in trash or does not exist | Yes (Cookie) |
| `GET` | `/api/notes/trash` | List soft-deleted notes in trash | Yes (Cookie) |
| `POST` | `/api/notes/:id/restore?deletedAt=` | Restore a note from trash (`deletedAt` as returned by the trash list) | Yes (Cookie) |
| `DELETE` | `/api/notes/:id/permanent?deletedAt=` | Permanently remove a note that is in trash (`deletedAt` as returned by the trash list) | Yes (Cookie) |

State-changing requests (`POST`, `PUT`, `DELETE`) on auth and notes routes are rejected with `403 FORBIDDEN_ORIGIN` if their `Origin` or `Referer` is not `CLIENT_URL`. Requests that send the auth cookie must include one of those headers, so add `Origin: http://localhost:5173` when testing with Postman or curl. Requests without the cookie, such as those using a Bearer token, may leave both out.

---

## ⚙️ Getting Started Locally

### Prerequisites
- Node.js 24+ installed
- Docker Desktop running (for local MongoDB)

### 1. Start MongoDB Container
From the repository root, create a `.env` with the MongoDB credentials (both passwords are required, there are no defaults):
```env
MONGO_ROOT_USER=admin
MONGO_ROOT_PASSWORD=<choose_a_strong_password>
MONGO_APP_USER=notes_app
MONGO_APP_PASSWORD=<choose_another_strong_password>
```
The backend signs in as `MONGO_APP_USER`, which can only access `notes_db`.

If you already have a `mongo-data` volume from an earlier setup, do not start the container yet: follow **Already have a `mongo-data` volume?** below first. Otherwise start the container:
```powershell
docker compose up -d
```
Verify container status:
```powershell
docker compose ps
```

**Already have a `mongo-data` volume?** The values above only apply when the volume is first created. A volume created from an earlier `.env.example` still accepts its published password `change_me`. If you don't need the local data, stop the backend, then recreate the volume (this deletes it):
```powershell
docker compose down -v
docker compose up -d
```
The backend builds the database indexes, including the notes search index, only at startup, so start it in step 3 after this.

To keep the data, stop the backend, then start MongoDB with automatic purging switched off and no published port, so notes already in trash are not deleted and nothing else can connect while you check the volume:
```powershell
docker compose down
docker compose run -d --rm --name notes-mongodb mongodb mongod --setParameter ttlMonitorEnabled=false
```
Then set up the app user yourself. Open a root shell:
```powershell
docker exec -it notes-mongodb mongosh -u <root_username> -p
```
Use the root username and password the volume was created with, even if `.env` now has different ones. The username is `admin` unless `MONGO_ROOT_USER` was set to something else at the time.

In the commands below, replace `<app_username>` with `MONGO_APP_USER` from `.env` (`notes_app` by default). It must be the same user as in the backend `MONGODB_URI`. First check whether that user exists:
```js
use notes_db
db.getUser("<app_username>")
```
If that prints `null`, create the user:
```js
db.createUser({ user: "<app_username>", pwd: passwordPrompt(), roles: [{ role: "readWrite", db: "notes_db" }] })
```
Otherwise, reset both its password and its roles, so it ends up with only `readWrite` on `notes_db`, then check that `roles` lists nothing else:
```js
db.updateUser("<app_username>", { pwd: passwordPrompt(), roles: [{ role: "readWrite", db: "notes_db" }] })
db.getUser("<app_username>").roles
```
Then list all users with `db.getUsers()`. If an app user from an earlier setup has a different name, remove it so its old password stops working:
```js
db.dropUser("<old_app_username>")
```
If the root password was ever a placeholder such as `change_me`, change it too:
```js
use admin
db.changeUserPassword("<root_username>", passwordPrompt())
```
Then list the notes indexes. Drop any `deletedAt` index whose `expireAfterSeconds` is not `2592000` (30 days) or that has a `partialFilterExpression`, and any text index whose key has fields other than `_fts` and `_ftsx`, whose `weights` are not exactly `title` and `plainText`, or that has a `partialFilterExpression` (MongoDB allows only one text index, so a different one blocks the search index); the backend creates the right ones at startup:
```js
use notes_db
db.notes.getIndexes()
db.notes.dropIndex("<index_name>")
```
When prompted, enter the passwords from `.env`. Then type `exit` and check that the backend's credentials work. The container can report healthy even when they don't, and restarting it does not create users:
```powershell
docker exec -it notes-mongodb mongosh mongodb://localhost:27017/notes_db -u <app_username> -p --authenticationDatabase notes_db --eval "db.notes.countDocuments()"
```
It should print a number. An authentication error means the user or password does not match `.env`. Finally, switch back to the normal container, which purges trash again. The backend rebuilds any index you dropped when you start it in step 3:
```powershell
docker stop notes-mongodb
docker compose up -d
```

### 2. Configure Backend Environment
Navigate to `backend/` and configure `.env`:
```powershell
cd backend
cp .env.example .env
```
Default `.env` configuration:
```env
NODE_ENV=development
PORT=5000
# HOST=127.0.0.1 (default; set 0.0.0.0 only behind an HTTPS proxy)
# TRUST_PROXY=1 (behind an HTTPS proxy: its hop count or address/CIDR; "true" is rejected at startup)
CLIENT_URL=http://localhost:5173
MONGODB_URI=mongodb://notes_app:<your_mongo_app_password>@localhost:27017/notes_db
JWT_SECRET=<your_own_random_secret>
JWT_EXPIRES_IN=7d
LOG_LEVEL=info
```
If `MONGO_APP_PASSWORD` contains characters such as `@ : / ? # %`, percent-encode it in `MONGODB_URI` only; run `node -e "process.stdin.once('data', (d) => { console.log(encodeURIComponent(String(d).split(/\r?\n/)[0])); process.stdin.destroy(); })"`, type the password and press Enter to print the encoded form. This keeps the password out of the command and your shell history. Wrap the passwords in the root `.env` in single quotes, such as `MONGO_APP_PASSWORD='...'`, so Docker Compose does not treat `$` as a variable. Type the raw password, without quotes, into the encoder and at the `passwordPrompt()` steps; only `MONGODB_URI` uses the encoded form.

### 3. Install & Start Backend Development Server
```powershell
npm install
npm run dev
```
The server will start at `http://localhost:5000` with live reload.

### 4. Configure & Start Frontend Development Server
In a second terminal, navigate to `frontend/`, copy the environment template so `VITE_API_URL` is configured for `frontend/src/api/client.ts`, and start Vite:
```powershell
cd frontend
cp .env.example .env
npm install
npm run dev
```
The frontend will start at `http://localhost:5173`.

---

## 🧪 Code Quality & Validation

Run quality checks inside `backend/`:
```powershell
# Type checking
npm run typecheck

# Linting (ESLint 10)
npm run lint

# Production build
npm run build
```
