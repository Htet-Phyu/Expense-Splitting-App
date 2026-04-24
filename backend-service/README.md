# Expense Splitting Application — Backend

Spring Boot REST API for shared expenses, balances, and activity logs.

## Tech
- Java 21, Spring Boot 3.2, Spring Web, Spring Data JPA, Spring Security, Validation
- PostgreSQL (see `src/main/resources/application.properties`)
- JWT (`Authorization: Bearer <token>`)
- springdoc-openapi (Swagger UI)

## Package layout
- `controller` — REST endpoints
- `service` — business rules and transactions (`UserLookupService`, `FriendService`, `GroupService`, …)
- `repository` — Spring Data JPA
- `entity` — JPA models
- `dto` — `ApiDtos` request/response records
- `mapper` — `DtoMapper`
- `config` — OpenAPI, CORS, web
- `security` — JWT filter, `SecurityConfig`
- `exception` — `GlobalExceptionHandler`, `ApiError`
- `util` — `AuthContext`

## Run locally
```bash
cd backend-service
./mvnw spring-boot:run
```
API base path: `http://localhost:8080/api`

## Database
1. Create DB: `CREATE DATABASE esa_db;`
2. Set `spring.datasource.*` in `application.properties`.
3. `spring.jpa.hibernate.ddl-auto=update` creates/updates schema on startup.

## Swagger / OpenAPI
- UI: `http://localhost:8080/swagger-ui/index.html`
- JSON: `http://localhost:8080/v3/api-docs`
- Use **Authorize** with `Bearer <token>` after login.

Security permits `/api/auth/**`, `/v3/api-docs/**`, `/swagger-ui/**`; all other `/api/**` routes require JWT.

## Highlights
- Friend requests by **email or phone** (`UserLookupService`); duplicate pending/accepted friendships rejected; cancel outgoing pending (`POST /api/friends/{id}/cancel`).
- **`POST /api/groups/pair`** — returns an existing two-member group for the current user and `otherUserId`, or creates one (friend link required). Used by the mobile client for one-on-one ledgers.
- Group members added by **email or phone** (`AddGroupMemberRequest.emailOrPhone`).
- `FriendResponse` includes `ownerName` and `friendName` for UI; `GroupMemberResponse` includes `userName` and `userEmail`.
- Expenses: `EQUAL` / `UNEQUAL` splits; amounts validated; balances updated in services. Participant membership is checked with **`GroupMemberRepository.existsByGroupAndUser`** (reliable in the JPA transaction, independent of lazy `Group.members` collection loading).

## Build & test
```bash
./mvnw -q test
```
