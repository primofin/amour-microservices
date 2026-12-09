# user-service

Registration, login, Google OAuth, profile, password reset. Database: `user_db` (legacy User field names kept; `itemsInCart` and `resetPasswordToken` removed).

| Endpoint | Auth |
|---|---|
| `POST /api/v1/auth/register` `{username,email,password,firstName?,lastName?}` | public. Role flags in the body are ignored |
| `POST /api/v1/auth/login` `{identifier,password}` (username or email) | public |
| `POST /api/v1/auth/logout`, `GET /api/v1/auth/me` | cookie/Bearer |
| `POST /api/v1/auth/forgot-password` `{email}` | public; same answer whether or not the email exists |
| `POST /api/v1/auth/reset-password/:token` `{password}` | reset token |
| `GET /api/v1/auth/google`, `GET /api/v1/auth/google/redirect` | public; 501 if `GOOGLE_CLIENT_ID` unset |
| `GET\|PATCH\|DELETE /api/v1/users/:id` | self or admin |
| `PATCH /api/v1/users/:id/password` `{oldPassword,newPassword}` | self only |

Auth: 1 h JWT (`sub`, `isAdmin`, `purpose:"access"`) in an httpOnly SameSite=Lax cookie (Secure in production); `Authorization: Bearer` also accepted.
Reset: `purpose:"reset"` token, 15 min, signed with `JWT_SECRET + password hash`, so it dies once the password changes.
Admins: `ADMIN_EMAILS` (Google sign-in) and `npm run seed:admins` only.
Email: calls notification-service `POST /internal/email` (5 s timeout, one retry).

Restoring legacy data: lowercase emails first (`db.users.updateMany({}, [{$set:{email:{$toLower:"$email"}}}])`), because lookups are on lowercased emails.

```
npm run dev -w @amour/user-service
npm test -w @amour/user-service    # unit + integration (mongodb-memory-server)
```
