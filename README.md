# Money Machine

**Collaborate. Create. Earn.** A social-first platform where creators and businesses
connect for collabs, affiliate programs and paid promotions.

Built by VandLabs Studio for Jannat Shaikh. Read [`docs/PLAN.md`](docs/PLAN.md) for the
architecture, schema, auth model, affiliate tracking, badge rules, PWA strategy and
milestones.

> **Preview build.** Sign-in and the database aren't connected yet. Anything you enter
> (profile, posts, income and spending records, affiliate programs) is stored only in
> your browser. Sample profiles and posts are fictional and carry a **Sample** tag.

## Stack

Next.js (App Router) · TypeScript · Tailwind CSS v4 · lucide-react · Zod ·
Drizzle ORM schema for PostgreSQL · Vitest · Playwright

## Getting started

```bash
npm install
npm run dev          # http://localhost:3000
```

| Script | What it does |
| --- | --- |
| `npm run build` / `npm start` | Production build and serve |
| `npm run typecheck` | TypeScript check |
| `npm test` | Unit tests (Vitest) |
| `npm run test:e2e` | Playwright smoke tests: mobile, tablet, desktop (needs `npm run build` first) |
| `npm run icons` | Regenerate PWA PNG icons from `public/icons/icon.svg` |

## Structure

```
src/app         routes (App Router); (app)/ is the signed-in area with the responsive shell
src/components  UI components: shell, navigation, cards, sheets, install prompt
src/lib         validation (Zod), business rules (badges, money), preview store
src/db          proposed PostgreSQL schema (Drizzle). Not connected yet
public/         service worker, PWA icons
e2e/            Playwright tests
docs/PLAN.md    technical plan
```

## Add to Home Screen

Money Machine is an installable PWA. On Android and desktop Chrome, use the **Install**
prompt. On iPhone, open the site in Safari and tap **Share → Add to Home Screen**.
Instructions are also under Profile → Settings.

## Leaderboard and "next month free" setup

- **Leaderboard (Top 10).** Boards are shared through Upstash Redis
  (`UPSTASH_REDIS_REST_URL` / `UPSTASH_REDIS_REST_TOKEN`, or Vercel KV's `KV_REST_API_*`).
  Without it each server instance keeps its own board. Only paying members (a completed
  Stripe Checkout) appear. Tracking starts 1 Feb 2027; days and months close at midnight
  UAE time (`CUTOFF_HOUR_UAE` in `src/lib/leaderboard.ts`).
- **Referrals.** Codes, joins and free months are stored in Stripe subscription metadata
  and found with Stripe Search. The free month is a one-time coupon worth one monthly
  price, created automatically. The Stripe webhook (`/api/stripe/webhook`, event
  `checkout.session.completed`) counts a join right away; the member's Subscription page
  also re-checks when it opens.

## Free-access code (JANNATFREE)

Typing `JANNATFREE` in the code box at checkout gives full access with nothing to pay and no card asked. The first time it is used, a 100%-off-forever coupon (`mm_free_access`) is created in your Stripe account. To change or add codes, set `FREE_ACCESS_CODES` (comma-separated, e.g. `JANNATFREE,VIPFRIEND`) in your hosting environment. Removing a code stops new sign-ups with it; people who already joined keep free access until you remove the coupon from their subscription in Stripe.

## Badge levels and affiliate payments

- Levels 1–30 come from the lifetime total earned (creators) or spent (businesses), from $5,000 (Level 1) to $12,000,000 (Level 30). Amounts live in `src/lib/levels.ts`; badge art in `public/badges/`.
- The level shows only on profiles: the photo sits in the middle of the badge art, on a backdrop in the tier's colours (no cover photos). Posts, comments and DMs show the plain photo; Diamond and up get a light run-through on their posts and Ethereal a royal banner the same height as any post header. Anyone can switch their badge off on the Badges page.
- Profiles show Achievements: medals for daily and monthly top-3 finishes in the Top 10.
- Affiliate payments (Affiliates → Payments) show the commission owed per creator (business side) and per brand folder (creator side). Sales are recorded by the business for now. Syncing them automatically from each business's payment gateway, and showing the same ledger on both people's devices, needs a server database and the gateway's API. That is the next backend step.

## Safety and the help assistant (Claude)

- Abusive words are stopped on the device before a post, comment or DM is sent (`src/lib/moderation.ts`).
- New posts (text, photos and frames from videos) are checked by Claude, and reported posts are reviewed as soon as they're reported (`/api/moderate`). Posts that break the rules come down, and the person gets a notification. Rules: `/guidelines`.
- Profile → Help assistant (`/assistant`) answers questions about the app (`/api/assistant`, streamed).
- To switch these on, add `ANTHROPIC_API_KEY` (from the Claude Console) in your hosting environment. Without it the word check still works, reported posts are hidden for the person who reported them, and the assistant says it isn't switched on yet.
- In this preview, removals are stored on the device of the person who reported the post. Removing a post for everyone needs the server database.

## Connect Instagram and YouTube (creators)

Creators tap **Connect** and log in on Instagram or Google themselves; nobody pastes API links. To switch it on, add these in your hosting environment:

- `INSTAGRAM_CLIENT_ID`, `INSTAGRAM_CLIENT_SECRET`: from a Meta developer app with the "Instagram API with Instagram Login" product. Add the redirect URI `https://<your-domain>/api/social/instagram/callback`. Only Instagram Business or Creator accounts can share views.
- `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`: from a Google Cloud OAuth client (Web application) with **YouTube Data API v3** and **YouTube Analytics API** enabled. Add the redirect URI `https://<your-domain>/api/social/youtube/callback`.

Until those are set, the button shows "isn't switched on yet". Both apps need the platform's app review before people outside your test users can connect.
