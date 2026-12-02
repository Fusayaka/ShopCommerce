# Developer Notes

Scratchpad for known issues, gotchas, and TODOs. Grounded in the current code — update as things change.

## 1. Known issues

_None open._

## 2. Gotchas

- **Schema source of truth is raw SQL** in [`database/`](../database/), not Prisma migrations. When
  the model changes, edit `schema.sql` **and** `backend/prisma/schema.prisma` together.
- **No automatic restock on cancellation.** `updateOrder` only changes status; stock is returned
  manually via the product-stock endpoints. Don't assume cancelling an order frees inventory.
- **`JwtAuthGuard` is global** (`APP_GUARD`). New routes are authenticated by default — add
  `@Public()` for anonymous access.
- **Token split:** access token in `localStorage`, refresh token in an `HttpOnly` cookie. Any call
  that relies on the cookie (e.g. refresh) needs `withCredentials`.
- **`resend` is installed but unused** — email isn't wired anywhere in `backend/src`, though the
  README lists it. Either implement it or drop the dep + mention.
- **`PATCH /api/users/:id` is implemented on the backend but unused on the frontend.** Admin user
management currently only calls `PATCH /api/users/:id/role` and `DELETE /api/users/:id`; profile
edits go exclusively through `PATCH /api/users/me`.
- **`ROUTES.ORDER_DETAIL`** (`src/constants/routes.ts`) is marked *"Not implement yet"*.
- **Upload throttle is tuned for the free Cloudinary tier.** The image-upload endpoints are rate-limited
  via `CLOUDINARY_LIMIT` (`@Throttle` on `PATCH /api/users/:id`) to stay under the free plan's quota and
  slow upload speed. On a paid Cloudinary plan or a switch to AWS S3 — which are fast and effectively
  unmetered for this scale — raise `CLOUDINARY_LIMIT` or drop the throttle entirely.

## 3. TODO

- [ ] Decide on email: wire Resend, or remove the dependency and the README claim.
- [ ] Implement the order-detail route/page, or remove `ROUTES.ORDER_DETAIL`.
- [ ] Implement login with social network account(Facebook, Google).
- [ ] Implement notification for user when admin changes role.
- [ ] Decide on `PATCH /api/users/:id`: wire an admin user-detail edit modal on the frontend, or remove the endpoint if admins shouldn't edit user profiles directly.