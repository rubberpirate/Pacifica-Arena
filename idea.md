# Pacifica Prediction Arena + Prop Challenge Hub

> **Track:** Track 3 — Social & Gamification
> **Hackathon:** Pacifica Hackathon (Mar 16 – Apr 16, 2026)
> **Submission Deadline:** April 16, 2026
> **Prize Target:** Track Winner ($2,000 + 14,000 pts) → Grand Prize ($5,000 + 30,000 pts)
> **Complexity:** High (frontend-first MVP feasible in 6 days)
> **Required:** Must use Pacifica API + Builder Code

---

## Overview

**Pacifica Prediction Arena** is a gamified social layer built directly on Pacifica perpetuals. It transforms on-chain trading into a competitive, shareable sport by combining **prediction markets**, **prop-style funded challenges**, and a **copy-trading marketplace** — all settled against Pacifica's live REST/WebSocket mark price feed.

This is not a standalone chain. All execution happens on Pacifica's real perp infrastructure. The Builder Code earns the team a fee on every copied/executed trade. The AI Cobot layer generates differentiating intelligence (crowd vs. agent divergence) that no competitor can match without Elfa AI + mark price fusion.

---

## Problem Statement

Crypto exchanges struggle to retain non-technical users and attract new traders organically. Current gaps:

- Prediction markets exist off-chain but aren't tied to live perpetual price feeds
- Copy-trading is passive and doesn't reward competitive performance
- Prop-firm challenges are siloed from social/community features
- No unified product wraps AI intelligence + human competition in one arena

**Prediction Arena unifies all four gaps into one viral, community-driven product.**

---

## Core Features

### 🎯 Prediction Markets
- Users create or join binary prediction markets: *"Will BTC hit $110k by April 30?"*
- Markets are **settled automatically** against Pacifica's live mark price — no external oracle needed
- Anyone can create a market; small creation fee (held in escrow on backend) prevents spam
- Resolution runs in the backend on a schedule, polling `GET /api/v1/markets` for mark price

### 🏆 Prop-Style Funded Challenges
- Deposit small collateral → compete in **weekly performance leagues**
- Leaderboards rank by risk-adjusted return (Sharpe-style scoring) using trade history from Pacifica API
- Top traders receive "funding": bonus points, boosted rewards, or virtual capital for next round
- Multiple league tiers (Bronze → Diamond) to onboard all skill levels

### 📋 Copy-Trading Marketplace
- Follow top predictors or challenge winners with one click
- **Pacifica Builder Code** auto-copies their Pacifica positions in real time, proportionally scaled
- User must one-time approve Builder Code via signed payload (`POST /api/v1/account/builder_codes/approve`)
- Followers pay a small performance fee to the trader they copy
- Traders build a reputation score and follower base
- The team's Builder Code earns a fee on every copied execution

### 🎖️ Gamification Layer
- NFT badges for milestone achievements (First Win, 10x Return, Prediction Streak)
- Tournament brackets with elimination rounds
- Social sharing: auto-generated performance cards for Twitter/Telegram
- Referral system powered by Pacifica's referral code endpoint (`POST /api/v1/referral/user/code/claim`)

### 🔐 Onboarding (Privy)
- **Privy-powered** wallet connect — no seed phrase required for new users
- Social login (Google, Twitter) → Privy creates embedded wallet automatically
- First prediction free (sponsored gas or zero-gas on Solana/Pacifica)
- Builder Code approval flow embedded seamlessly in onboarding

---

## 🤖 Cobot Autonomous Predictor (AI Layer)

> *The AI-powered prediction aggregator pattern that drove agentic depth in ETHGlobal prediction winners and the Seedify Prediction Markets Hackathon.*

This layer introduces **AI Prediction Agents** — autonomous bots that compete alongside human traders, generate real-time intelligence, and can be deployed or followed by users.

### AI Prediction Agents — Decision Loop

```
Every N minutes (configurable):
  1. Poll Pacifica mark price: GET https://api.pacifica.fi/api/v1/markets
     → Returns mark_price, funding_rate, volume for BTC/ETH/SOL etc.
  2. Subscribe via WebSocket: wss://ws.pacifica.fi
     → Subscribe to mark_price and funding_rate channels for real-time data
  3. Query Elfa AI sentiment API
     → Social volume, smart money flow, on-chain signal scores
  4. Scan open prediction markets in DB
  5. Score each market: confidence × expected edge
     (weighted: price momentum 40%, funding rate signal 30%, social sentiment 30%)
  6. If confidence > user-set threshold:
       → Auto-suggest (Suggest Mode) OR
       → Auto-enter within risk caps (Semi-Auto) OR
       → Execute autonomously (Full Auto)
  7. For Full Auto in challenge mode:
       → Place trade via POST /api/v1/orders/create_market with Builder Code
  8. Log reasoning in plain English in DB
```

### Three Agent Modes

| Mode | Behaviour | Who Controls |
|---|---|---|
| **Suggest Mode** | Agent surfaces opportunities, user approves each | User |
| **Semi-Auto** | Agent enters within user-defined risk caps, notifies after | Shared |
| **Full Auto** | Agent competes in challenges and prediction markets autonomously | Agent |

### Arena AI Insights Dashboard

A real-time **"smart money vs. crowd"** intelligence layer overlaid on every prediction market:

- **AI Confidence Score** (0–100) on each open market, updated every 30 seconds
- **Crowd vs. Agent divergence bar**: when agents lean heavily one way and the crowd leans the other side, this is highlighted as a contrarian signal
- **Funding rate correlation heatmap**: shows which prediction markets correlate with live Pacifica perp funding rates (from the API's funding rate data)
- **Agent P&L rankings** alongside human trader rankings — two parallel leaderboards

```
┌────────────────────────────────────────────────────────┐
│  BTC > $110k by Apr 30?                                │
│                                                        │
│  👥 Crowd:   68% YES  ████████████░░░░░░  32% NO      │
│  🤖 Agents:  31% YES  ██████░░░░░░░░░░░░  69% NO      │
│                                                        │
│  AI Confidence: 74/100  ⚡ Contrarian signal detected  │
│  Funding Rate: BTC perp -0.8bps/hr → Bearish bias     │
└────────────────────────────────────────────────────────┘
```

### Agent-to-Agent Copy Trading

Top Arena agents become **followable "influencer agents"** with their own profiles and follower counts:

- Users browse agent profiles: win rate, ROI, Sharpe, prediction streak
- One click → **Builder Code auto-replicates** that agent's prediction market positions proportionally
- Agent creators earn a **follower fee** (small % of copied positions' winnings)
- Two-sided marketplace: agents compete to attract followers, users pick the best agents

**Fee flow:**

```
Agent wins prediction market / challenge trade
         │
         ▼
Followers share proportional win
         │
         ├──► 5% performance fee to agent creator
         └──► Builder Program fee to team (on every order execution)
              (charged via builder_code in POST /api/v1/orders/create_market)
```

---

## Architecture

```
┌───────────────────────────────────────────────────────────┐
│                  React / Next.js 14 Frontend               │
│  Prediction UI │ Leaderboards │ Profile │ Copy-Trade UI   │
└──────────────────────┬──────────────────┬─────────────────┘
                       │                  │
┌──────────────────────▼──────────────────▼─────────────────┐
│                   Backend API (Node.js / Next.js Routes)   │
│  Market Creation │ Settlement Engine │ Score Engine        │
│  Builder Code Proxy │ Agent Orchestrator API              │
└──────────────────────┬──────────────────┬─────────────────┘
                       │                  │
          ┌────────────▼──────┐  ┌────────▼──────────────────┐
          │  Pacifica REST API │  │  Pacifica WebSocket API   │
          │  (mark price,      │  │  (real-time tick data,    │
          │   trade history,   │  │   order updates)          │
          │   order execution) │  └───────────────────────────┘
          │  https://api.      │
          │  pacifica.fi/api/v1│
          └────────────────────┘
                  │
          ┌───────▼──────────────────────────────────────────┐
          │           Python Cobot Agent Service              │
          │  (asyncio loop: mark price + Elfa AI → scoring   │
          │   → suggestion / auto-execution via REST API)    │
          └──────────────────────────────────────────────────┘
                  │
          ┌───────▼──────────────────────────────────────────┐
          │              Elfa AI Social Intelligence          │
          │  (sentiment scores, smart money, social volume)  │
          └──────────────────────────────────────────────────┘
                  │
┌─────────────────▼────────────────────────────────────────────┐
│                      Privy Auth Layer                         │
│     Embedded Wallets  │  Social Login  │  Key Management     │
└───────────────────────────────────────────────────────────────┘
                  │
┌─────────────────▼────────────────────────────────────────────┐
│                   PostgreSQL (Supabase)                       │
│  markets │ positions │ users │ challenges │ agents │ scores  │
└───────────────────────────────────────────────────────────────┘
```

---

## Tech Stack

| Component | Technology | Notes |
|---|---|---|
| **Frontend** | React / Next.js 14 (App Router) | Deploy on Vercel |
| **Styling** | Tailwind CSS + shadcn/ui | Dark mode, component library |
| **Authentication** | Privy | Embedded wallets + social login |
| **Mark Price / Settlement** | Pacifica REST API (`GET /api/v1/markets`) | Mainnet: `https://api.pacifica.fi/api/v1` |
| **Real-time Price** | Pacifica WebSocket API (`wss://ws.pacifica.fi`) | Tick-level updates |
| **Order Execution** | Pacifica REST API (`POST /api/v1/orders/create_market`) | Requires signature per signing spec |
| **Copy-Trade & Agent Execution** | Pacifica Builder Code | `builder_code` param in all order requests |
| **Request Signing** | Ed25519 / Pacifica signing spec | Timestamps in ms, alphabetically sorted JSON |
| **Backend** | Node.js + Next.js API routes | Or Express microservice |
| **Cobot Agent Framework** | Python + asyncio (+ optional LangChain) | Async loop consuming Pacifica + Elfa AI |
| **AI Sentiment Signals** | Elfa AI API | Social volume, smart money, on-chain signals |
| **Database** | PostgreSQL (Supabase) | Markets, positions, users, leaderboards |
| **NFT Badges** | Metaplex (Solana) or off-chain metadata | Milestone achievements |
| **Referral** | Pacifica referral API + Fuul | `POST /api/v1/referral/user/code/claim` |

### Key API Endpoints to Use

| Purpose | Endpoint |
|---|---|
| Get mark prices (settlement) | `GET https://api.pacifica.fi/api/v1/markets` |
| Place market order (challenge / agent) | `POST https://api.pacifica.fi/api/v1/orders/create_market` |
| Place limit order | `POST https://api.pacifica.fi/api/v1/orders/create` |
| Get account trade history | `GET https://api.pacifica.fi/api/v1/trades/history?account=...` |
| Approve Builder Code (one-time) | `POST https://api.pacifica.fi/api/v1/account/builder_codes/approve` |
| Revoke Builder Code | `POST https://api.pacifica.fi/api/v1/account/builder_codes/revoke` |
| Check Builder approvals | `GET https://api.pacifica.fi/api/v1/account/builder_codes/approvals?account=...` |
| Builder leaderboard | `GET https://api.pacifica.fi/api/v1/leaderboard/builder_code?builder_code=...` |
| Builder trade history | `GET https://api.pacifica.fi/api/v1/builder/trades?builder_code=...` |
| Claim referral code | `POST https://api.pacifica.fi/api/v1/referral/user/code/claim` |
| WebSocket real-time feed | `wss://ws.pacifica.fi` (channels: mark_price, funding_rate, order updates) |

### Builder Code — Critical Implementation Notes

> The Builder Code is the team's **revenue mechanism** and a **judging criterion**. Every copy-trade and agent execution must include the builder code.

1. **User must approve once**: Sign `approve_builder_code` payload → `POST /api/v1/account/builder_codes/approve`
2. **Signed payload format** (data to sign before flattening):
   ```json
   {
     "timestamp": <ms>,
     "expiry_window": 5000,
     "type": "approve_builder_code",
     "data": { "builder_code": "ARENA01", "max_fee_rate": "0.001" }
   }
   ```
3. **All JSON keys must be recursively sorted alphabetically** before signing
4. **Include `builder_code` in every order**:
   ```json
   {
     "timestamp": <ms>, "expiry_window": 30000,
     "type": "create_market_order",
     "data": {
       "amount": "0.1", "builder_code": "ARENA01",
       "reduce_only": false, "side": "bid",
       "slippage_percent": "0.5", "symbol": "BTC"
     }
   }
   ```
5. Testnet URL: `https://test-api.pacifica.fi/api/v1` (use code "Pacifica")

---

## User Flow

```
New User Arrives
      │
      ▼
Social Login via Privy → Embedded wallet created
      │
      ▼
One-time Builder Code approval (sign + POST to Pacifica)
      │
      ▼
Browse Active Prediction Markets (AI Insights Dashboard visible)
      │
      ├── Join existing market ("BTC hits $110k?")
      │         │
      │         ▼
      │   Deposit stake → Position recorded in DB
      │         │
      │         ▼
      │   Settlement engine polls Pacifica mark price every 30s
      │   → Market resolves automatically → Winners paid out
      │
      ├── Enter Weekly Challenge League
      │         │
      │         ▼
      │   Trade on Pacifica → Builder Code tracks volume
      │         │
      │         ▼
      │   Leaderboard ranking → Top traders earn funding boost
      │         │
      │         ▼
      │   Others copy-trade top performers via Builder Code
      │
      └── Enable Cobot Agent
                │
                ▼
          Set risk caps + mode (Suggest / Semi-Auto / Full Auto)
                │
                ▼
          Agent polls mark price + Elfa AI → scores markets
                │
                ▼
          Agent suggestions shown in dashboard OR auto-executes
```

---

## Implementation Roadmap

### Day 1: Foundation
- [ ] Next.js 14 project setup with Privy auth (embedded wallets, social login)
- [ ] Supabase PostgreSQL: schema for `users`, `markets`, `positions`, `challenges`, `agents`, `scores`
- [ ] Pacifica REST API integration: polling `GET /api/v1/markets` for mark price
- [ ] WebSocket connection to Pacifica for real-time price feed
- [ ] Builder Code signing utility (Ed25519 + recursive alphabetical sort)
- [ ] Builder Code approval flow UI (one-time user sign-in flow)

### Day 2–3: Core Features
- [ ] Prediction market create/join UI (binary markets, stake deposit)
- [ ] Settlement engine: cron/scheduler polls Pacifica mark price → auto-resolves markets
- [ ] Challenge league entry + performance scoring (Sharpe ratio using trade history API)
- [ ] Leaderboard component: dual view (human + agent), real-time updates via WebSocket
- [ ] Copy-trade flow: follow trader → trades proxied with Builder Code
- [ ] Trade history fetching: `GET /api/v1/trades/history?account=...&builder_code=...`

### Day 4: Cobot Agent Layer
- [ ] Python asyncio agent loop: poll mark price + Elfa AI social sentiment every 60s
- [ ] AI confidence scorer: weighted (price momentum, funding rate, social) → 0–100 score per market
- [ ] Arena AI Insights Dashboard: crowd vs. agent divergence bar, funding rate heatmap
- [ ] Agent mode settings UI (Suggest / Semi-Auto / Full Auto) + risk cap controls
- [ ] Agent profile pages (win rate, ROI, follower count, P&L graph)
- [ ] Agent-to-agent copy routing: follow agent → Builder Code replicates positions

### Day 5: Social + NFT + Copy-Trading Polish
- [ ] Agent-to-agent copy fee split logic (5% to creator, Builder fee to team)
- [ ] NFT badge minting for achievements (Metaplex or off-chain metadata)
- [ ] Auto-generated OG share cards (performance screenshots for Twitter/Telegram)
- [ ] Referral system: `POST /api/v1/referral/user/code/claim` + Fuul integration
- [ ] Agent creator follower economy UI

### Day 6: Polish + Demo
- [ ] Responsive mobile-friendly UI (Tailwind responsive breakpoints)
- [ ] Demo: live AI Insights Dashboard with seeded markets + agent decisions running
- [ ] End-to-end test: Agent Full Auto → Builder Code execution → follower receives win
- [ ] Testnet validation: all order flows on `test-api.pacifica.fi`
- [ ] Demo video recording + documentation writeup

---

## Scoring & Economics

| Action | Points / Reward |
|---|---|
| Correct prediction | +100 pts × stake multiplier |
| Top 10% in weekly challenge | +500 pts + "Funded" status |
| Copy-trade a winner | Proportional PnL share |
| Refer a new user | +200 pts + Fuul referral reward |
| NFT badge earned | Cosmetic + leaderboard flair |
| Agent creator with followers | 5% of followers' winnings |

---

## Why This Project Wins

- ✅ **Track 3 alignment**: Leaderboards + copy trading + competitions — exactly the judging brief
- ✅ Prediction markets trend from ETHGlobal winners — now on a live perp DEX with real settlement
- ✅ Prop-firm gamification is the #1 retention mechanic in 2026 trading apps
- ✅ **Cobot Autonomous Predictor** = replicates the AI prediction aggregator that won Seedify Prediction Markets Hackathon
- ✅ **AI Insights Dashboard** (crowd vs. agent heatmap) = instant visual differentiation for judges
- ✅ **Agent-to-Agent Copy Trading** = agentic depth ETHGlobal prediction winners were praised for
- ✅ **Builder Code deeply integrated** = team earns fees + judges see API mastery
- ✅ **Privy onboarding** = frictionless, no seed phrase — social login to playing in 60 seconds
- ✅ **Elfa AI** sponsor tool integration = social intelligence layer, extra judging points
- ✅ **Fuul** sponsor tool integration = referral economy OOTB
- ✅ Social virality drives organic user acquisition — judges love growth mechanics
- ✅ All 4 judging criteria covered: Innovation, Technical Execution, UX, Potential Impact

---

## Known Constraints & Mitigations

| Constraint | Mitigation |
|---|---|
| Builder Code requires contact with Pacifica team | Apply day 1 via ops@pacifica.fi or Discord |
| Signing implementation is non-trivial (recursive sort + Ed25519) | Build shared utility on Day 1, test on Testnet |
| On-chain settlement = complex | Use DB escrow + Pacifica mark price for off-chain settlement (simpler, still valid) |
| NFT minting complexity | Defer to off-chain badge metadata if Metaplex integration too slow |
| Elfa AI API quota | Cache sentiment results for 5 min, rate-limit agent queries |
| WebSocket reconnection handling | Implement exponential backoff + fallback to REST polling |

---

## Sponsor Tool Usage

| Sponsor | How We Use It |
|---|---|
| **Privy** | Embedded wallet creation, social login, key management for signing |
| **Elfa AI** | Social sentiment signals for Cobot agent scoring |
| **Fuul** | Referral code economy, user acquisition tracking |
| **Rhinofi** | Potential bridging for deposits if cross-chain needed |
