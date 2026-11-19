# API Documentation — Phase 1

Base URL: `http://localhost:4000/api`

All responses use:

```json
{ "success": true, "data": {} }
```

or

```json
{ "success": false, "error": { "code": "UNAUTHORIZED", "message": "..." } }
```

Cookie auth: `aas_session` (HttpOnly). Mutating requests require `X-CSRF-Token` matching `aas_csrf`.

## Endpoints

| Method | Path | Auth | Notes |
|--------|------|------|-------|
| GET | `/health` | No | Liveness |
| POST | `/auth/register` | No | Creates USER + credit account |
| POST | `/auth/login` | No | Sets session cookie |
| POST | `/auth/logout` | Yes + CSRF | Revokes session |
| GET | `/auth/me` | Yes | Current user |
| POST | `/auth/forgot-password` | No | Issues hashed reset token |
| POST | `/auth/reset-password` | No | Consumes token, revokes sessions |
| GET | `/users/me` | Yes | Profile |
| PATCH | `/users/me` | Yes + CSRF | Update fullName |
| GET | `/credits/balance` | Yes | Ledger balance |
| GET | `/credits/transactions` | Yes | Paginated history |
| GET | `/projects` | Yes | List own projects |
| POST | `/projects` | Yes + CSRF | Create |
| GET | `/projects/:id` | Yes | Owner or ADMIN |
| PATCH | `/projects/:id` | Yes + CSRF | Update |
| DELETE | `/projects/:id` | Yes + CSRF | Delete |
| GET | `/pages` | Yes | List owned landing pages |
| POST | `/pages` | Yes + CSRF | Create page |
| POST | `/pages/instant` | Yes + CSRF | Instant Page (credits) |
| GET | `/pages/:id` | Yes | Page detail |
| PATCH | `/pages/:id` | Yes + CSRF | Update document/status |
| DELETE | `/pages/:id` | Yes + CSRF | Delete |
| POST | `/pages/:id/clone` | Yes + CSRF | Clone draft |
| GET | `/pages/:id/export` | Yes | HTML export |
| GET | `/public/pages/:publicId` | No | Published public page |
| GET | `/writes` | Yes | Writing history |
| POST | `/writes/generate` | Yes + CSRF | AI writing (credits) |
| POST | `/uploads` | Yes + CSRF | Upload private file |
| GET | `/uploads/:id` | Yes | Download owned asset |
