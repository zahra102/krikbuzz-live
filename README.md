# 🏏 Krikbuzz Live

### Your Cricket. Your Match Centre. Live.

**Krikbuzz Live** is a real-time cricket match centre designed to bring the excitement of live cricket into one interactive platform. It combines live score updates, ball-by-ball commentary, match insights, predictions, fan engagement and administrator tools in a single application.

🌐 **Live Demo:** https://krikbuzz-live-three-phi.vercel.app/  
⚙️ **Backend API:** https://krikbuzz-live-5cgp.onrender.com  
💻 **GitHub Repository:** https://github.com/zahra102/krikbuzz-live

## 🎯 Project Purpose

Krikbuzz Live was developed as an AI-focused cricket experience for the OpenAI ecosystem, exploring how intelligent interfaces, real-time data processing and conversational interactions can make live sports more engaging.

The project brings together real-time match updates, data-driven cricket insights, conversational match queries and interactive fan experiences in one unified platform.

The architecture is designed to support further integration with OpenAI models and AI-powered capabilities.

## ✨ Features

### 🏏 Live Match Centre
- Real-time cricket scoreboard.
- Ball-by-ball match updates through WebSockets.
- Automatic ball simulation for a continuously running demo match.
- Persistent match and delivery history.
- Live batting and bowling scorecards.

### 📊 Match Intelligence
- Match situation and performance insights.
- Top batter and bowler statistics.
- Recent-over and momentum analysis.
- Ask the Match interface for questions about live match statistics.
- Instant delivery-level insights.

*Match analysis and Ask the Match currently use locally generated, statistics-based responses from recorded match data.*

### 🎯 Predictions & Leaderboard
- Interactive match predictions.
- Prediction points and scoring.
- Persistent user prediction records.
- Leaderboard to encourage friendly competition.

### 💬 Fan Chat
- Interactive fan discussion during matches.
- Built-in rule-based message moderation.
- Spam, threatening content and inappropriate message checks.
- Moderation analytics.

### 🔐 Authentication & Role-Based Access
- User registration and login.
- Secure password hashing.
- JWT-based authentication.
- Two user roles: `FAN` and `ADMIN`.
- Protected administrator routes and dashboard access.

### 🛠️ Admin Dashboard
- Dedicated administrator interface.
- Moderation analytics.
- Moderation insights and activity monitoring.
- Restricted access for administrator accounts.

---

## 🧰 Tech Stack

| Layer | Technologies |
|---|---|
| Frontend | React, Vite, Tailwind CSS |
| Backend | Node.js, Express.js |
| Database | PostgreSQL, Neon |
| ORM | Prisma |
| Real-time communication | WebSockets (`ws`) |
| Authentication | JWT, bcryptjs |
| Deployment | Vercel, Render |
| Match intelligence | Statistical analysis and rule-based processing |

---

## 🏗️ System Architecture

```text
                 ┌──────────────────────┐
                 │      React + Vite    │
                 │      Frontend        │
                 │                      │
                 │ Match Centre         │
                 │ Predictions          │
                 │ Fan Chat              │
                 │ Admin Dashboard       │
                 └──────────┬───────────┘
                            │
                  REST API + WebSockets
                            │
                 ┌──────────▼───────────┐
                 │    Express Backend   │
                 │                      │
                 │ Authentication       │
                 │ Match Services       │
                 │ Prediction Services  │
                 │ Chat Moderation      │
                 │ Match Analysis       │
                 │ Ball Simulator       │
                 └──────────┬───────────┘
                            │
                      Prisma ORM
                            │
                 ┌──────────▼───────────┐
                 │   PostgreSQL (Neon)  │
                 │                      │
                 │ Users                │
                 │ Matches              │
                 │ Players              │
                 │ Deliveries           │
                 │ Predictions          │
                 │ Chat Messages        │
                 │ Match Insights       │
                 └──────────────────────┘
```

### Real-Time Data Flow

1. The ball simulator generates a delivery.
2. The backend processes the delivery and updates match statistics.
3. The delivery is persisted in PostgreSQL.
4. The WebSocket hub broadcasts the update to connected clients.
5. The frontend updates the scoreboard and ball-by-ball feed.
6. Match insights are generated and made available to connected clients.

---

## 📁 Project Structure

```text
krikbuzz-live/
│
├── client/
│   └── src/
│       ├── components/
│       ├── context/
│       ├── pages/
│       │   ├── AdminDashboard.jsx
│       │   ├── Home.jsx
│       │   ├── Login.jsx
│       │   ├── MatchPage.jsx
│       │   └── Signup.jsx
│       ├── services/
│       └── App.jsx
│
├── server/
│   ├── prisma/
│   │   ├── schema.prisma
│   │   ├── seed.js
│   │   └── promote-admin.js
│   │
│   ├── src/
│   │   ├── config/
│   │   ├── controllers/
│   │   ├── middleware/
│   │   ├── routes/
│   │   ├── services/
│   │   ├── simulator/
│   │   ├── websocket/
│   │   └── server.js
│   │
│   └── tests/
│
├── package.json
├── package-lock.json
├── render.yaml
└── README.md
```

---

## ⚙️ Getting Started

### Prerequisites

Make sure you have:

- Node.js 20.19+ or Node.js 22.12+
- npm
- PostgreSQL database

### 1. Clone the repository

```bash
git clone https://github.com/zahra102/krikbuzz-live.git

cd krikbuzz-live
```

### 2. Install dependencies

```bash
npm install
```

### 3. Configure environment variables

Create a `.env` file inside the `server` directory using `server/.env.example` as a reference.

```env
PORT=5000
NODE_ENV=development

DATABASE_URL="postgresql://postgres:YOUR_PASSWORD@localhost:5432/krikbuzz?schema=public"

JWT_SECRET="your-long-random-secret"
JWT_EXPIRES_IN=7d

CLIENT_URL=http://localhost:5173
```

Create a `.env` file inside the `client` directory using `client/.env.example`:

```env
VITE_API_URL=http://localhost:5000
VITE_WS_URL=ws://localhost:5000/ws
```

**Important:** Never commit `.env` files, database credentials, JWT secrets or API keys to GitHub.

### 4. Generate Prisma Client

```bash
npm run db:generate -w server
```

### 5. Run database migrations

```bash
npm run db:migrate -w server -- --name init
```

### 6. Seed the database

```bash
npm run db:seed -w server
```

### 7. Start the application

From the project root:

```bash
npm run dev
```

The application will be available at:

| Service | URL |
|---|---|
| Frontend | http://localhost:5173 |
| Backend | http://localhost:5000 |
| Health Check | http://localhost:5000/api/health |
| WebSocket | ws://localhost:5000/ws |

---

## 👑 Administrator Setup

Newly registered accounts receive the `FAN` role by default.

To promote an existing registered account to administrator:

1. Configure the server environment with the database connection.
2. Set the administrator's email:

```env
ADMIN_EMAIL=admin@example.com
```

3. Run:

```bash
npm run db:promote-admin -w server
```

The account will receive the `ADMIN` role and can access protected administrator features after signing in again.

---

## 🚀 Deployment

Krikbuzz Live is deployed using:

| Component | Platform |
|---|---|
| Frontend | Vercel |
| Backend | Render |
| Database | Neon PostgreSQL |

The frontend communicates with the backend using REST APIs and WebSockets.

### Production Environment Variables

**Render Backend**

- `NODE_ENV`
- `DATABASE_URL`
- `JWT_SECRET`
- `CLIENT_URL`

**Vercel Frontend**

- `VITE_API_URL`
- `VITE_WS_URL`

Keep all secrets private and configure them through the respective deployment platform's environment settings.

---

## 🧪 Testing

Run the backend test suite:

```bash
npm test -w server
```

Build the frontend for production:

```bash
npm run build -w client
```

---

## 🔮 Future Improvements

- Integration with official live cricket data providers.
- Advanced player performance predictions.
- More detailed match forecasting.
- Enhanced AI-powered cricket conversations.
- Expanded moderation capabilities.
- Multi-match support with live tournament tracking.

---


⭐ If you find Krikbuzz Live interesting, consider giving the repository a star!

**Krikbuzz Live — Every Ball. Every Moment. Every Fan.** 🏏
