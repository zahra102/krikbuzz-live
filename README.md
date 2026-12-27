# Krikbuzz Live

A real-time cricket match centre starter project.

## Stack
- React + Vite + Tailwind CSS
- Node.js + Express
- PostgreSQL + Prisma 6
- Native WebSockets (`ws`)
- JWT authentication and OpenAI API integration

## Requirements
- Node.js 22 LTS (Node 20.19+ is also suitable for current Vite)
- PostgreSQL 16+
- npm

## Setup
1. Copy `server/.env.example` to `server/.env` and configure `DATABASE_URL`, `JWT_SECRET`, and `OPENAI_API_KEY`.
2. Copy `client/.env.example` to `client/.env` if you need a non-default API URL.
3. From the repository root, run `npm install`.
4. From the root, run `npm run db:generate -w server`.
5. Run `npm run db:migrate -w server -- --name init`.
6. Run `npm run db:seed -w server`.
7. Start both apps with `npm run dev`.

Frontend: http://localhost:5173  
Backend health: http://localhost:5000/api/health

## Notes
This is a starter scaffold, not a completed implementation of the evaluation contract.
The initial WebSocket endpoint accepts connections but match replay, authentication, simulator,
predictions, chat moderation, and AI features still need implementation.
