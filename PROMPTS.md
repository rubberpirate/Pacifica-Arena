# Pacifica Prediction Arena — AI Build Prompts

> Use these prompts **in order**, one stage at a time.
> Each prompt is self-contained and references `idea.md` for full context.
> Copy the full prompt block into your AI coding session.

---

## HOW TO USE THESE PROMPTS

1. Always paste the full prompt block — do not summarise or trim it
2. Complete each stage fully before starting the next
3. After each stage, verify the build compiles and key flows work
4. The reference document is `idea.md` in the repo root — always keep it open for context

---

## STAGE 1 — Foundation, Auth & API Plumbing

```
You are building "Pacifica Prediction Arena", a gamified social trading platform for the Pacifica Hackathon.
The full product specification is in idea.md at the root of this repo. Read it fully before doing anything.

Your job in this stage is ONLY to build the foundation. Do not build any UI pages yet beyond a minimal shell.

### What to build:

1. **Project Setup**
   - Next.js 14 App Router project (TypeScript)
   - Tailwind CSS + shadcn/ui configured
   - Supabase PostgreSQL client configured
   - Environment variables template (.env.local.example)

2. **Privy Auth**
   - Install and configure @privy-io/react-auth
   - Social login (Google, Twitter) → embedded wallet creation
   - Auth provider wrapping the app
   - Simple login page at /login

3. **Database Schema** (Supabase SQL migrations)
   Create tables:
   - `users` (id, wallet_address, privy_id, username, avatar, created_at)
   - `markets` (id, creator_id, title, description, asset, target_price, direction, stake_total, yes_pool, no_pool, deadline, status[open/closed/resolved], resolution_price, created_at)
   - `positions` (id, user_id, market_id, side[yes/no], stake_amount, created_at)
   - `challenges` (id, title, tier[bronze/silver/gold/diamond], start_time, end_time, status, prize_pool)
   - `challenge_entries` (id, user_id, challenge_id, wallet_address, sharpe_score, pnl, rank)
   - `agents` (id, creator_id, name, mode[suggest/semi/full], risk_cap_usd, confidence_threshold, win_rate, roi, follower_count, created_at)
   - `agent_predictions` (id, agent_id, market_id, confidence_score, predicted_side, reasoning, created_at)
   - `copy_relations` (id, follower_id, leader_id, leader_type[human/agent], created_at)
   - `referrals` (id, referrer_id, referee_id, code, created_at)
   - `badges` (id, user_id, badge_type, metadata_uri, earned_at)

4. **Pacifica API Client** (`/lib/pacifica.ts`)
   - Base URL from env: `PACIFICA_API_URL=https://api.pacifica.fi/api/v1`
   - Testnet URL: `https://test-api.pacifica.fi/api/v1`
   - Function: `getMarkPrices()` → `GET /markets` → returns array of {symbol, mark_price, funding_rate}
   - Function: `getTradeHistory(account, builderCode?)` → `GET /trades/history?account=...&builder_code=...`
   - Function: `getBuilderLeaderboard(builderCode)` → `GET /leaderboard/builder_code?builder_code=...`
   - WebSocket class: connects to Pacifica WS, subscribes to mark_price channel, emits events

5. **Builder Code Signing Utility** (`/lib/sign.ts`)
   CRITICAL: This must be correct or all order execution will fail.
   - Input: payload object + private key (from Privy embedded wallet)
   - Step 1: Add timestamp (ms), expiry_window (30000 default)
   - Step 2: Recursively sort all JSON keys alphabetically
   - Step 3: JSON.stringify compactly (no spaces)
   - Step 4: Sign with Ed25519 using the private key
   - Output: full signed order payload ready to POST
   - Include a test function that validates the sort order

6. **Builder Code Approval Flow** (`/lib/builder.ts`)
   - Function: `approveBuilderCode(wallet, builderCode, maxFeeRate)` 
     → Signs the approve_builder_code payload
     → POSTs to `/account/builder_codes/approve`
   - Function: `checkBuilderApproval(account)` → `GET /account/builder_codes/approvals?account=...`
   - Payload to sign:
     { "timestamp": <ms>, "expiry_window": 5000, "type": "approve_builder_code", 
       "data": { "builder_code": "ARENA01", "max_fee_rate": "0.001" } }

### What NOT to build yet:
- Prediction market UI pages
- Leaderboard pages
- Agent/Cobot service
- Copy-trading UI

### Definition of Done:
- [ ] `npm run dev` starts without errors
- [ ] Privy login works (social login creates embedded wallet)
- [ ] Supabase tables exist (run migrations)
- [ ] `getMarkPrices()` returns live data from Pacifica testnet
- [ ] Signing utility produces a correctly sorted, signed payload (verify with a test)
- [ ] Builder Code approval flow posts successfully to testnet

Reference idea.md sections: Tech Stack, Key API Endpoints, Builder Code Critical Implementation Notes.
```

---

## STAGE 2 — Prediction Markets Core

```
You are continuing to build "Pacifica Prediction Arena". The specification is in idea.md.
Stage 1 (auth, DB schema, Pacifica API client, signing utility) is complete.

Your job in this stage is to build the Prediction Markets feature end-to-end.

### What to build:

1. **Markets List Page** (`/app/markets/page.tsx`)
   - Grid of active prediction market cards
   - Each card shows: title, asset (BTC/ETH/SOL), target price, deadline countdown, YES/NO split bars
   - AI Confidence Score badge on each card (placeholder 0 for now, will be filled in Stage 4)
   - "Create Market" button (opens modal)
   - Filter by status: Open / Closing Soon / Resolved

2. **Market Detail Page** (`/app/markets/[id]/page.tsx`)
   - Full market view with crowd vs. agent divergence bar (placeholder agent data for now)
   - Stake YES or NO input field + confirm button
   - Position history table for this market
   - Resolution status and outcome display if resolved

3. **Create Market Modal**
   - Fields: Title, Asset (BTC/ETH/SOL/others from Pacifica markets), Target Price, Direction (above/below), Deadline (date picker), Stake minimum
   - Validation: deadline must be in future
   - On submit: insert into `markets` table, charge creation fee (record in DB only for hackathon)

4. **Position Taking Flow**
   - User selects YES or NO, enters stake amount
   - Record in `positions` table
   - Update `markets.yes_pool` or `markets.no_pool`
   - Require user to be logged in (Privy) with Builder Code approved

5. **Settlement Engine** (Next.js API route: `/api/settlement/route.ts`)
   - Cron-compatible endpoint (can be triggered by Vercel cron or manual call)
   - Logic:
     1. Query all open markets where deadline < now
     2. Call Pacifica `GET /api/v1/markets` to get current mark price
     3. Compare mark_price vs market.target_price + direction
     4. Set market.status = 'resolved', market.resolution_price = mark_price
     5. Calculate winners: distribute yes_pool + no_pool to winners proportionally
     6. Update positions with payout amounts
   - Run every 60 seconds via setInterval or Vercel cron

6. **Live Mark Price Bar**
   - Sticky header component showing live prices for BTC, ETH, SOL
   - Pulls from Pacifica WebSocket (`wss://ws.pacifica.fi` mark_price channel)
   - Falls back to REST polling every 30s if WebSocket disconnects

### Key constraints:
- Settlement uses ONLY Pacifica mark price from their API — no Chainlink or external oracle
- All prices must be compared in consistent decimal format (parse as float, compare carefully)
- Builder Code must be approved before any stake action can be taken

### Definition of Done:
- [ ] Can browse, filter, and view prediction markets
- [ ] Can create a new prediction market (saved to DB)
- [ ] Can stake YES or NO on a market
- [ ] Settlement engine correctly resolves a test market using Pacifica mark price
- [ ] Live price bar updates in real-time from WebSocket

Reference idea.md sections: Prediction Markets, Settlement Engine, Key API Endpoints.
```

---

## STAGE 3 — Prop Challenges, Leaderboards & Copy-Trading

```
You are continuing to build "Pacifica Prediction Arena". The specification is in idea.md.
Stages 1–2 (auth, DB, markets, settlement) are complete.

Your job in this stage is to build the Challenge League, Leaderboards, and Copy-Trading features.

### What to build:

1. **Challenge League Page** (`/app/challenges/page.tsx`)
   - List of active weekly challenges by tier (Bronze / Silver / Gold / Diamond)
   - Each challenge card: tier badge, time remaining, prize pool, participant count, entry requirement
   - "Join Challenge" button → records entry in `challenge_entries`

2. **Performance Scoring** (`/lib/scoring.ts`)
   - Function: `calculateSharpe(account, startTime, endTime)`
     → Fetches trade history from `GET /api/v1/trades/history?account=...`
     → Calculates returns array
     → Sharpe = mean(returns) / std(returns) × sqrt(252 / periodsPerYear)
   - Run scoring as a scheduled job (API route) every hour for all active challenge entries
   - Update `challenge_entries.sharpe_score` and `challenge_entries.pnl`

3. **Leaderboard Page** (`/app/leaderboard/page.tsx`)
   - Dual leaderboard: Human Traders tab | AI Agents tab
   - Columns: Rank, Name/Agent, PnL, Sharpe, Win Rate, Follower Count
   - Real-time updates (poll every 30s or WebSocket push)
   - Click row → goes to trader/agent profile
   - Weekly challenge leaderboard sub-tab
   - Builder Code leaderboard: pull from `GET /api/v1/leaderboard/builder_code?builder_code=ARENA01`

4. **Trader Profile Page** (`/app/profile/[id]/page.tsx`)
   - Stats: Win Rate, Total PnL, Sharpe, Active Positions, Prediction Streak
   - Recent trades (from Pacifica trade history API)
   - Active prediction market positions
   - "Follow & Copy" button
   - Badge showcase (NFT badges)

5. **Copy-Trading Flow**
   - "Follow & Copy" button → creates record in `copy_relations` table
   - When a leader executes a trade (detected via Pacifica trade history polling):
     1. Fetch follower list from `copy_relations`
     2. For each follower: calculate proportional trade size (follower_balance / leader_balance × leader_trade_size)
     3. Execute follower trade via `POST /api/v1/orders/create_market` WITH builder_code
        (follower must have already approved builder code in Stage 1)
     4. Record copied trade
   - Fee split: 5% of winnings to leader, builder fee auto-collected via Builder Code

6. **My Portfolio Page** (`/app/portfolio/page.tsx`)
   - Active prediction positions
   - Challenge entries and ranking
   - Copying list (who you follow)
   - P&L summary chart
   - NFT badge collection

### Critical Builder Code integration:
When executing a copied trade, the POST body must look like:
```json
{
  "account": "<follower_wallet>",
  "agent_wallet": null,
  "signature": "<signed>",
  "timestamp": <ms>,
  "expiry_window": 30000,
  "symbol": "BTC",
  "amount": "0.05",
  "side": "bid",
  "slippage_percent": "0.5",
  "reduce_only": false,
  "client_order_id": "<uuid>",
  "builder_code": "ARENA01"
}
```
The `builder_code` is signed inside the `data` object BEFORE flattening.

### Definition of Done:
- [ ] Can join a challenge and see your rank
- [ ] Sharpe scoring runs and updates leaderboard
- [ ] Dual leaderboard (human + agent placeholder) renders
- [ ] Can follow a trader and trigger a copied trade on testnet
- [ ] Portfolio page shows accurate positions and P&L

Reference idea.md sections: Prop-Style Funded Challenges, Copy-Trading Marketplace, Builder Code Critical Implementation Notes.
```

---

## STAGE 4 — Cobot AI Agent Layer

```
You are continuing to build "Pacifica Prediction Arena". The specification is in idea.md.
Stages 1–3 (auth, DB, markets, challenges, leaderboards, copy-trading) are complete.

Your job in this stage is to build the Cobot AI Agent system and the Arena AI Insights Dashboard.

### What to build:

#### Part A: Python Cobot Agent Service (`/agent/` directory)

1. **Agent Loop** (`/agent/main.py`)
   - asyncio loop with configurable interval (default 60s)
   - For each agent in DB (mode = semi/full): run decision cycle
   - Decision cycle:
     a. Fetch mark prices: `GET https://api.pacifica.fi/api/v1/markets`
        → Parse: symbol, mark_price, funding_rate
     b. Fetch Elfa AI sentiment for each asset
        → Use Elfa AI API (see Elfa AI docs at elfaai.notion.site link in idea.md)
        → Extract: social_volume, smart_money_score, sentiment_label
     c. For each open prediction market in DB:
        → Calculate confidence score (0–100):
           - Price momentum signal (40%): is mark_price trending toward target?
           - Funding rate signal (30%): positive funding = crowded longs = bearish signal
           - Social sentiment signal (30%): Elfa AI score
        → Predict YES or NO based on weighted signals
        → Record in `agent_predictions` table
     d. If confidence > agent.confidence_threshold:
        → Mode = suggest: insert suggestion to DB (frontend polls)
        → Mode = semi/full: execute via Pacifica API with builder_code

2. **Order Execution** (`/agent/executor.py`)
   - Python signing: use nacl library (nacl.signing.SigningKey) for Ed25519
   - Recursive alphabetical sort of JSON keys before signing
   - POST to `https://api.pacifica.fi/api/v1/orders/create_market` with builder_code
   - Full retry logic with exponential backoff
   - Log all executions to DB

3. **Elfa AI Client** (`/agent/elfa_client.py`)
   - Wrapper around Elfa AI API
   - Cache results for 5 minutes to avoid rate limits
   - Return normalized sentiment score (0–100)

4. **Agent API** (`/api/agents/` Next.js routes)
   - `GET /api/agents` → list all public agents with stats
   - `GET /api/agents/[id]` → agent profile (win_rate, roi, predictions, follower_count)
   - `POST /api/agents` → create a new agent (requires auth)
   - `POST /api/agents/[id]/follow` → follow/unfollow agent
   - `GET /api/agents/suggestions` → get pending suggestions for current user's agents
   - `POST /api/agents/suggestions/[id]/approve` → user approves suggestion → triggers execution

#### Part B: Arena AI Insights Dashboard (Frontend)

5. **Insights Dashboard Component** (`/components/AIInsightsDashboard.tsx`)
   - For each open prediction market, show:
     ```
     ┌─────────────────────────────────────────────────────┐
     │  BTC > $110k by Apr 30?                             │
     │  👥 Crowd:   68% YES  ████████░░░░  32% NO          │
     │  🤖 Agents:  31% YES  ████░░░░░░░  69% NO           │
     │  AI Confidence: 74/100  ⚡ Contrarian signal!        │
     │  Funding Rate: -0.8bps/hr → Bearish bias            │
     └─────────────────────────────────────────────────────┘
     ```
   - Crowd % = yes_pool / (yes_pool + no_pool) from DB
   - Agent % = average of all agent_predictions.predicted_side for this market
   - Contrarian signal = |crowd% - agent%| > 25 percentage points
   - Funding rate pulled from Pacifica mark price API response
   - Updates every 30 seconds

6. **Agent Profile Pages** (`/app/agents/[id]/page.tsx`)
   - Stats: Win Rate, ROI, Sharpe, Prediction Streak, Follower Count
   - Recent predictions with outcomes
   - P&L chart over time
   - Mode badge (Suggest / Semi-Auto / Full Auto)
   - "Follow Agent" button → creates copy_relation with leader_type='agent'

7. **Agent Settings Panel** (for agent creators, at `/app/agents/[id]/settings`)
   - Mode selector (Suggest / Semi-Auto / Full Auto)
   - Risk cap slider (max USD per trade)
   - Confidence threshold slider (50–95)
   - Asset whitelist (BTC/ETH/SOL checkboxes)

8. **Dual Leaderboard Update**
   - Add AI Agents tab to leaderboard (from Stage 3)
   - Show agent rankings alongside human rankings
   - Highlight when an agent is outperforming the crowd average

### Definition of Done:
- [ ] Python agent loop runs and generates predictions every 60s
- [ ] Predictions recorded in `agent_predictions` table
- [ ] Confidence scores display correctly on each market card
- [ ] Crowd vs. Agent divergence bars animate on the Insights Dashboard
- [ ] Contrarian signal fires when divergence > 25%
- [ ] Agent profile page shows accurate stats
- [ ] Suggest Mode: user sees pending suggestion, can approve → executes on Testnet
- [ ] Dual leaderboard shows human + agent rows

Reference idea.md sections: Cobot Autonomous Predictor, Arena AI Insights Dashboard, Agent-to-Agent Copy Trading.
```

---

## STAGE 5 — Social Layer, NFT Badges & Referrals

```
You are continuing to build "Pacifica Prediction Arena". The specification is in idea.md.
Stages 1–4 (auth, DB, markets, challenges, leaderboards, copy-trading, AI agents) are complete.

Your job in this stage is to build the social, viral, and gamification features.

### What to build:

1. **Referral System**
   - Generate unique referral codes for each user (store in `referrals` table)
   - Claim flow: new user enters referral code →
     POST to `/api/v1/referral/user/code/claim` (Pacifica endpoint)
     + record in DB + award referrer +200 points
   - Integrate Fuul referral tracking (Fuul SDK for referral attribution)
   - Referral leaderboard: who has the most referrals

2. **Points & Scoring System** (`/lib/points.ts`)
   - Award points for: correct predictions, top-10% challenge, copy wins, referrals
   - Points table: track each user's total and history
   - Scoring table from idea.md:
     - Correct prediction: +100 × stake multiplier
     - Top 10% challenge: +500 + "Funded" status
     - Copy-trade win: proportional PnL
     - Referral: +200
     - Badge earned: cosmetic + flair

3. **NFT Badge System**
   - Badge types: First Win, 10x Return, Prediction Streak (5/10/25), Challenge Winner, Copy King, Agent Creator
   - For hackathon: off-chain metadata badges (JSON stored in DB/IPFS)
   - Badge display on profile page with animated unlock effect
   - Optional: Metaplex Solana NFT minting if time allows

4. **Social Share Cards** (`/api/share/[market_id]/og`)
   - Auto-generated OG image using @vercel/og or Satori
   - Shows: market title, user's position (YES/NO), outcome, PnL
   - Share to Twitter/Telegram button on market resolution
   - Include Pacifica branding + Arena logo

5. **Activity Feed** (`/app/feed/page.tsx`)
   - Real-time social feed of platform activity:
     - "🏆 @user won +500 USDC on BTC > $110k"
     - "🤖 Agent_Alpha predicted NO on ETH $3k — 87% confidence"
     - "📋 @user started copy-trading @toptrader"
   - Optimistic updates, infinite scroll
   - Filter by: following / trending / my activity

6. **Tournament Brackets** (stretch goal)
   - Head-to-head prediction brackets
   - 8/16 player elimination rounds
   - Bracket UI (visual tree structure)
   - Auto-advance based on prediction accuracy

### Definition of Done:
- [ ] Referral codes generate and claim successfully (Pacifica endpoint + DB)
- [ ] Points awarded correctly for each action
- [ ] Badge unlock animations work on profile
- [ ] OG share card generates correctly (preview at /api/share/[id]/og)
- [ ] Activity feed shows real-time platform events
- [ ] Share button copies correct Twitter/Telegram text with OG image URL

Reference idea.md sections: Gamification Layer, Scoring & Economics, Sponsor Tool Usage.
```

---

## STAGE 6 — Polish, Testing & Demo Prep

```
You are finishing "Pacifica Prediction Arena". The specification is in idea.md.
Stages 1–5 are complete. This is the final polish and demo preparation stage.

### What to do:

1. **End-to-End Testing (Testnet)**
   Use Pacifica Testnet: https://test-api.pacifica.fi/api/v1 (code "Pacifica")
   - [ ] New user: Privy social login → embedded wallet created
   - [ ] Builder Code approval: sign + POST → confirmed
   - [ ] Create a prediction market (BTC direction)
   - [ ] Stake YES and NO with two test accounts
   - [ ] Trigger settlement engine → verify correct winner payout
   - [ ] Follow a trader → copy trade executes with builder_code on testnet
   - [ ] Agent Full Auto mode: agent predicts → executes market order → follower receives proportional entry
   - [ ] Referral: user A refers user B → both get points
   - [ ] Badge: unlock "First Win" badge → appears on profile

2. **Mobile Responsiveness**
   - Test all pages at 375px (iPhone SE), 768px (tablet), 1440px (desktop)
   - Fix any overflow, font size, or layout issues
   - Touch-friendly tap targets (min 44px)

3. **Demo Seeding** (`/scripts/seed-demo.ts`)
   Create a seed script that:
   - Creates 3 prediction markets (BTC $110k, ETH $3k, SOL $200)
   - Creates 2 human test users with positions
   - Creates 2 agents with different confidence thresholds
   - Seeds agent predictions showing contrarian signal on at least 1 market
   - Populates leaderboard with 10 sample entries

4. **Performance & UX**
   - Skeleton loaders on all data-fetching pages
   - Error boundaries on API calls
   - WebSocket reconnection handling (exponential backoff, max 5 retries)
   - Loading states on all buttons
   - Toast notifications for: successful stake, order execution, badge unlock, market resolution

5. **Documentation**
   - README.md: project overview, local setup, environment variables, testnet testing guide
   - Record demo video (3–5 min):
     - Show Privy onboarding (30s)
     - Show AI Insights Dashboard with live contrarian signal (60s)
     - Show prediction market creation + staking (45s)
     - Show agent Full Auto executing a trade on testnet (45s)
     - Show leaderboard + copy-trading (30s)
     - Show badge unlock + share card (30s)

6. **Hackathon Submission Checklist**
   - [ ] Code on GitHub (public repo)
   - [ ] Demo video (< 5 min)
   - [ ] README with setup instructions
   - [ ] Submit at: https://forms.gle/zYm9ZBH1SoUE9t9o7
   - [ ] Submission guide: https://docs.google.com/document/d/1zhXM0-WIwuhM8l_A2Q8WeQpVvHSTU9UAzgLJyxxt3-k/edit?usp=sharing

### Judging Alignment (final check):
- Innovation: AI Insights Dashboard, agent-to-agent copy, on-chain settlement ✅
- Technical Execution: Builder Code deeply integrated, WebSocket, signing utility ✅
- User Experience: Privy onboarding, mobile UI, real-time updates ✅
- Potential Impact: Copy-trading + gamification = retention + viral growth ✅
- Presentation: seeded demo, video, live testnet flow ✅

Reference: Full idea.md for all feature details and judging criteria rationale.
```

---

## QUICK REFERENCE — Critical API Facts

Keep this section open in every session to avoid common mistakes:

### Pacifica Endpoints
- **Mainnet REST**: `https://api.pacifica.fi/api/v1`
- **Testnet REST**: `https://test-api.pacifica.fi/api/v1` (use access code "Pacifica")
- **WebSocket**: `wss://ws.pacifica.fi`

### Signing Rules (NEVER GET WRONG)
1. All timestamps are in **milliseconds**
2. All JSON keys must be **recursively sorted alphabetically** before signing
3. Compact JSON (no spaces in stringify)
4. Ed25519 signature
5. `expiry_window` defaults to 30,000ms (30 seconds)
6. `builder_code` goes in the `data` object when building the payload to sign

### Builder Code Flow
```
User signs approve_builder_code payload
→ POST /account/builder_codes/approve
→ User approved, can now have orders placed with builder_code

Future orders:
→ POST /orders/create_market with builder_code in signed data
→ Team earns fee on every execution
```

### Error Codes to Handle
- 403: builder code not approved or max_fee_rate too low
- 404: builder code doesn't exist
- 400: invalid builder code format (must be alphanumeric, max 16 chars)

### Python SDK Reference
Install: `pip3 install -r requirements.txt`
Files in repo: `rest/` (REST examples), `ws/` (WebSocket examples)
Run: `python3 -m rest.create_market_order`
SDK repo: https://github.com/pacifica-fi/python-sdk

### Sponsor Tool Docs
- Elfa AI: https://elfaai.notion.site/Elfa-x-Pacifica-Powering-Hackathon-Teams-with-Social-Intelligence-317a7efd0810807293c9f40049dd8c0a
- Privy: https://www.privy.io/
- Fuul: https://www.fuul.xyz/
- Rhinofi: https://rhino.fi/
