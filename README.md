# Expense Splitting Application

Full-stack mobile project with a Spring Boot backend and React Native client for splitting shared expenses.

## Features
- User and friend management
- **Peer-to-peer expenses** from a friend’s profile (two-person ledger; split and payer limited to you and that friend)
- Group creation and member management
- Expense creation (equal and unequal split)
- Balance tracking (who owes whom)
- Settlement recording
- Group activity history
- In-app **toast** feedback for common successes and API errors (tap to dismiss; auto-hides after a few seconds)

## Tech Stack
- Backend: Java 21, Spring Boot, Spring Web, Spring Data JPA, Spring Security, JWT, PostgreSQL
- Client: React Native (Expo), React Navigation
- API: REST/JSON

## Folder Structure
- `backend-service` - Spring Boot API
- `client-app` - React Native mobile app
- `design_docs` - requirement/design references

## PostgreSQL Setup
1. Start PostgreSQL.
2. Create database:
   - `CREATE DATABASE esa_db;`
3. Update credentials in `backend-service/src/main/resources/application.properties` if needed.

## Run Backend (`backend-service`)
1. `cd backend-service`
2. `./mvnw spring-boot:run`
3. API base URL: `http://localhost:8080/api`
4. Demo seeded login (if DB empty and seeding enabled): `john@email.com / password123`
5. Swagger UI: `http://localhost:8080/swagger-ui/index.html`
6. OpenAPI docs: `http://localhost:8080/v3/api-docs`

## Run Client (`client-app`)
1. `cd client-app`
2. `npm install`
3. Optional API URL override:
   - `export EXPO_PUBLIC_API_URL=http://<your-machine-ip>:8080/api`
4. `npm run start`

## Authentication Flow
1. Register (`/api/auth/register`) or login (`/api/auth/login`).
2. Save JWT from response.
3. Send `Authorization: Bearer <token>` for protected APIs.
4. Fetch profile via `/api/auth/me`.
5. In Swagger, click **Authorize** and use `Bearer <token>`.

## API Overview
- Auth: `POST /api/auth/register`, `POST /api/auth/login`, `GET /api/auth/me`
- Users: `GET /api/users/{id}`, `PUT /api/users/{id}`
- Friends: `GET /api/friends`, `GET /api/friends/accepted`, `GET /api/friends/requests/incoming`, `GET /api/friends/requests/outgoing`, `POST /api/friends/request` (body: `emailOrPhone`), `POST /api/friends/{id}/accept`, `POST /api/friends/{id}/reject`, `POST /api/friends/{id}/cancel`, `DELETE /api/friends/{id}`
- Groups: `GET/POST /api/groups`, `POST /api/groups/pair` (body: `otherUserId` — get or create two-person ledger with a friend), `GET/PUT/DELETE /api/groups/{id}`, `POST /api/groups/{id}/members` (body: `emailOrPhone`), `DELETE /api/groups/{id}/members/{userId}`, `GET /api/groups/{id}/members`, `GET /api/groups/{id}/expenses`
- Expenses: `GET /api/expenses`, `GET /api/expenses/{id}`, `POST /api/expenses` — use `ledgerType`: **GROUP** with `groupId`, or **DIRECT** with `groupId` null and exactly two participants (you + a linked friend). Direct expenses are stored with **no group**; balances use `groupId` null in responses.
- Balances: `GET /api/balances`, `GET /api/balances/group/{id}`
- Settlements: `GET /api/settlements`, `GET /api/settlements/group/{id}`, `POST /api/settlements`
- Activity: `GET /api/activity`, `GET /api/activity/group/{id}`

## Client navigation (React Native)
Bottom tabs (5): **Home**, **Friends**, **Groups**, **Activity**, **Profile**.

Nested stacks (no extra tabs for every flow):
- **Friends stack:** Friends list (incoming / outgoing / accepted), friend detail, **Add friend**, **Add expense** when logging a cost with one friend (`p2p: true`, `p2pPeerUserId`, `fromFriendFlow` as applicable)
- **Groups stack:** Groups list, **New group**, **Group details**, **Add expense who** (group or friend), **Add expense** (optional `groupId`, `groupName`, `p2p`, `p2pPeerUserId`, `prefillParticipants`)
- **Profile stack:** Account, **Balances**, **Settlements**

**P2P expense route params (client):** `POST /api/groups/pair` supplies the shared two-person group. The app passes `p2pPeerUserId` so the split modal and payer picker only include **you** and **that friend**, even if the underlying group gained extra members later.

## Sample Workflow
1. Register or log in (JWT stored on device).
2. Add friends by **email or phone** (must match an existing account).
3. Accept or decline incoming requests; cancel outgoing pending requests.
4. Create a group; invite members by **email or phone**.
5. Open a group → **Add expense** (equal or unequal split; participants can be prefilled from group members).
6. Review balances (Profile → Balances, or optional group filter in UI).
7. Record settlements and browse **Activity**.

## Troubleshooting
- PostgreSQL connection issues:
  - Verify DB is running and credentials match `application.properties`.
- Port already in use:
  - Change `server.port` in backend `application.properties`.
- CORS issues:
  - Update `app.cors.allowed-origins` in backend `application.properties`.
- Invalid JWT / auth errors:
  - Verify bearer token format and token expiry.
  - Re-login to refresh token.
- React Native cannot reach backend:
  - Use machine IP in `EXPO_PUBLIC_API_URL`, not `localhost`, for physical devices.
- Expo file watcher `EMFILE`:
  - Run `ulimit -n 65536` before `npm run start -- --clear`.
