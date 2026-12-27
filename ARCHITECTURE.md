# Krikbuzz Live --- System Architecture

## 1. Overview

Krikbuzz Live is a full-stack cricket match centre built with React,
Node.js, Express, PostgreSQL, Prisma and WebSockets. It combines match
information, live demo updates, data-driven insights and fan
interaction.

Current features include: - Live scoreboard and ball-by-ball feed -
Match scorecards and statistical insights - Ask the Match, based on
available match data - Predictions and leaderboard - Fan chat with
built-in rule-based moderation - User authentication and role-based
admin access - A demo match simulator for the `demo` match

**Implementation accuracy:** The current Match Analyst and Ask the Match
features use application-side/statistical logic based on match data. Fan
chat moderation uses built-in rules. Do not describe these as currently
powered by a live OpenAI or other hosted LLM integration unless one is
added.

## 2. High-Level Architecture

``` mermaid
flowchart TD
    U[User Browser] --> FE[React + Vite Frontend]
    FE -->|HTTP / REST| API[Express API]
    FE <-->|WebSocket| WS[WebSocket Hub]
    API --> AUTH[Authentication and Authorization]
    API --> SVC[Application Services]
    SVC --> DB[(PostgreSQL)]
    SIM[Demo Match Simulator] --> SVC
    SIM -->|Delivery events| WS
    WS -->|Live updates| FE
    AUTH --> DB
```

### Components

  -----------------------------------------------------------------------
  Component                           Responsibility
  ----------------------------------- -----------------------------------
  React + Vite client                 Pages, match UI, forms, chat and
                                      admin interface

  Express API                         HTTP endpoints and application
                                      routes

  Authentication middleware           Verifies user identity on protected
                                      routes

  Role middleware                     Restricts admin routes to `ADMIN`
                                      users

  Application services                Match, score, prediction, chat and
                                      analysis logic

  WebSocket hub                       Broadcasts live match events to
                                      connected clients

  Match simulator                     Generates demo deliveries

  Prisma ORM                          Database access and schema
                                      management

  PostgreSQL                          Persistent application data
  -----------------------------------------------------------------------

## 3. Technology Stack

**Frontend:** React, Vite, Tailwind CSS, HTTP API requests and WebSocket
client.

**Backend:** Node.js, Express, `ws`, JWT authentication and `bcryptjs`.

**Database:** PostgreSQL accessed through Prisma ORM.

**Deployment:** Vercel for the frontend, Render for the backend and Neon
PostgreSQL for the database.

## 4. Main Data Flows

### Initial page load

1.  The browser loads the React application.
2.  The client requests match and application data from the Express API.
3.  Backend services query PostgreSQL through Prisma.
4.  The API returns the data and React renders the interface.

### Live match updates

1.  The browser establishes a WebSocket connection to the backend.
2.  The demo simulator generates a delivery.
3.  The backend processes the delivery and updates persistent match
    data.
4.  The WebSocket hub broadcasts the resulting event.
5.  Connected clients update the scoreboard and ball-by-ball feed.

The demo simulator is configured to generate a delivery approximately
every three seconds while running. This is simulated data, not an
official live cricket data feed.

### Match insights and Ask the Match

1.  The frontend requests an analysis or submits a match-related
    question.
2.  The backend obtains relevant match state, scorecard and recent
    delivery data.
3.  Application-side logic generates a response from the available data.
4.  The response is returned to the frontend.

These are currently data-driven/statistical features, not evidence of a
live LLM integration.

### Fan chat

1.  A user submits a message.
2.  The backend validates it and applies built-in moderation rules.
3.  Accepted messages are stored and made available to the chat
    interface.
4.  Messages that violate configured rules can be rejected.

## 5. Authentication and Authorization

-   Passwords are hashed using `bcryptjs`.
-   JWTs are used to authenticate protected requests.
-   Authentication middleware protects routes that require a signed-in
    user.
-   Administrative routes additionally require the `ADMIN` role.
-   The standard user role is `FAN`.
-   Admin privileges are assigned through the project's admin-promotion
    process.

Authorization must be enforced by the backend; hiding an admin page in
the frontend is not sufficient security.

## 6. Data Persistence

PostgreSQL is the persistent data store, accessed through Prisma. It
stores application records such as: - User accounts and roles - Match
information and match state - Ball-by-ball delivery records -
Predictions and leaderboard-related data - Fan chat messages

The exact models, fields, relations and constraints are defined in
`server/prisma/schema.prisma`.

## 7. Demo Match Simulator

The project includes a simulator for the `demo` match to demonstrate
live updates without an external cricket feed.

The simulator generates deliveries at approximately three-second
intervals while running, updates match state, persists delivery
information and publishes events through the WebSocket hub. The backend
includes recovery logic that restores match state from persisted records
when it starts.

Because the simulator runs as part of the backend process, it depends on
that service being available. Hosting sleep or restarts can interrupt
delivery generation until the service resumes. This should not be
presented as guaranteed always-on operation or official live match
coverage.

## 8. Deployment Architecture

``` mermaid
flowchart LR
    B[User Browser] --> V[Vercel: React Frontend]
    V -->|HTTPS API requests| R[Render: Express Backend]
    V <-->|WSS live events| R
    R -->|Prisma| N[(Neon PostgreSQL)]
```

### Frontend environment

``` env
VITE_API_URL=https://<your-backend-host>
VITE_WS_URL=wss://<your-backend-host>/ws
```

### Backend environment

``` env
NODE_ENV=production
DATABASE_URL=<your-postgresql-connection-string>
JWT_SECRET=<your-secret>
CLIENT_URL=<your-frontend-origin>
```

Use actual values in the hosting provider's environment settings. Never
commit secrets, database credentials or production tokens to the
repository.

### Deployment responsibilities

-   Vercel serves the frontend build.
-   Render runs the backend and WebSocket endpoint.
-   Neon hosts PostgreSQL.
-   The backend connects to PostgreSQL through `DATABASE_URL`.

Availability depends on hosting plans and provider limits. A backend
that sleeps or restarts cannot generate simulator deliveries during
downtime.

## 9. Repository Layout

``` text
krikbuzz-live/
├── client/
│   └── src/
│       └── pages/
│           ├── AdminDashboard.jsx
│           ├── Home.jsx
│           ├── Login.jsx
│           ├── MatchPage.jsx
│           └── Signup.jsx
├── server/
│   ├── prisma/
│   │   ├── schema.prisma
│   │   ├── seed.js
│   │   └── promote-admin.js
│   └── src/
│       ├── config/
│       ├── controllers/
│       ├── middleware/
│       ├── routes/
│       ├── services/
│       ├── simulator/
│       └── websocket/
├── package.json
├── package-lock.json
├── render.yaml
└── README.md
```

This is a high-level map; consult the repository for the complete
current file tree.

## 10. Reliability and Security Considerations

-   Keep credentials in deployment environment variables.
-   Enforce authentication and role checks on the backend.
-   Validate user input before processing or storing it.
-   Persist match events to support recovery after restarts.
-   Handle WebSocket disconnections and reconnect clients when needed.
-   Verify simulator recovery after backend restarts.
-   Monitor API and database availability.
-   Never expose administrator credentials in frontend code or public
    documentation.

## 11. Potential Future Improvements

-   Integrate a verified live cricket data provider.
-   Add automated deployment and integration tests.
-   Improve simulator recovery and operational monitoring.
-   Add historical comparisons and richer match analytics.
-   Integrate an LLM provider for conversational match analysis, keeping
    it separate from immediate ball-by-ball updates.
-   Add rate limits and more comprehensive abuse controls.

## 12. Project Links

-   **Repository:** https://github.com/zahra102/krikbuzz-live
-   **Live frontend:** https://krikbuzz-live-three-phi.vercel.app/
-   **Backend health endpoint:**
    https://krikbuzz-live-5cgp.onrender.com/api/health

------------------------------------------------------------------------

This document describes the high-level architecture and intended data
flows. Verify implementation details against the current source code and
deployment configuration.
