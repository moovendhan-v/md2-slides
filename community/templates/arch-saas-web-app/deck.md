<!-- layout: center -->
^ Architecture
# How our app is built
One page for new teammates
---
## The whole system
```arch
User => Next.js: HTTPS
Vercel {
  Next.js | frontend
  Hono | api routes
}
Next.js => Hono: fetch
Hono => Neon: SQL
Hono -> Clerk: login
Hono -> Stripe: payments
Hono -> Resend: receipts
GitHub Actions --> Vercel: deploy
```
---
## What happens at checkout
```arch
Browser => Hono: order
Hono => Stripe: charge
Stripe --> Webhook: paid
Webhook => Neon: save order
Webhook -> Resend: receipt
```
---
## Why these parts
| Part | Chosen for | We would leave if |
|---|---|---|
| Next.js | Pages and app in one place | Builds pass ten minutes |
| Neon | A database copy per branch | We need another region |
| Clerk | Teams and SSO on day one | Price per user doubles |
