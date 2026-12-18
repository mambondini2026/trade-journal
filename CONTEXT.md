# Trade Journal Web App — Project Context

- **Live URL:** `https://mambondini2026.github.io/trade-journal/`
- **GitHub Repo:** `https://github.com/mambondini2026/trade-journal.git`
- **Main File:** `index.html` (single-file vanilla HTML5, CSS3, and JavaScript web app with zero build tools or external frameworks).

## 1. Tech Stack & Backend (Supabase)
- **SDK:** `@supabase/supabase-js@2` loaded via CDN.
- **Project URL:** `https://xyhkjgwxsgbedqrmrxeb.supabase.co`
- **Publishable (Anon) Key:** `sb_publishable_DNeoVmEMx4HEX4MFO1293w_uclJzaVX`
- **Auth:** Supabase Email/Password sign-in (`ashleighcee8@gmail.com`). Login screen hides the journal until authenticated; Sign Out is inside the Settings modal.
- **Database (`public.trades`):** Protected by Row-Level Security (`user_id = auth.uid()`). Columns:
  - `id` (text, primary key — timestamp string)
  - `user_id` (uuid, defaults to `auth.uid()`)
  - `date` (text, `YYYY-MM-DD`)
  - `pair` (text, uppercase symbol)
  - `direction` (text, `'Long'` or `'Short'`)
  - `setup_quality` (text, `'A+'`, `'A'`, or `'B'`)
  - `rr` (numeric, planned risk-to-reward ratio `1:X`)
  - `pnl` (numeric, net dollar profit/loss)
  - `notes` (text, optional multi-line confluence, management and mindset notes)
  - `chart_url` (text, optional TradingView snapshot URL)
  - `screenshot_url` (text, optional public image URL from Supabase Storage)
  - `account_type` (text, not null, default `'live'`, check `'live'` or `'demo'`; legacy rows without a value are treated as `'live'`)
  - `created_at` & `updated_at` (timestamptz)
- **Database (`public.trade_comments`):** Protected by Row-Level Security (`user_id = auth.uid()`). Columns:
  - `id` (uuid primary key, default `gen_random_uuid()`)
  - `trade_id` (text not null, references `public.trades(id)` on delete cascade)
  - `user_id` (uuid not null, defaults to `auth.uid()`, references `auth.users(id)` on delete cascade)
  - `phase` (text not null, `'before'` or `'after'`)
  - `body` (text not null)
  - `created_at` (timestamptz not null, default `now()`)
- **Storage Bucket (`trade-charts`):** Public bucket with RLS policies allowing authenticated users to upload, read, and delete full-resolution chart screenshots under `${user.id}/${Date.now()}.${ext}`.

### Required migration for existing Supabase projects
Run once in the Supabase SQL editor before using the new features:

```sql
alter table public.trades
  add column if not exists account_type text not null default 'live'
  check (account_type in ('live', 'demo'));

create table if not exists public.trade_comments (
  id uuid primary key default gen_random_uuid(),
  trade_id text not null references public.trades (id) on delete cascade,
  user_id uuid not null default auth.uid()
    references auth.users (id) on delete cascade,
  phase text not null check (phase in ('before', 'after')),
  body text not null,
  created_at timestamptz not null default now()
);

grant select, insert, update, delete on table public.trade_comments
  to authenticated;

alter table public.trade_comments enable row level security;

drop policy if exists "own trade comments" on public.trade_comments;
drop policy if exists "Users can manage their own trade comments" on public.trade_comments;

create policy "Users can manage their own trade comments"
  on public.trade_comments
  for all to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);
```

## 2. Core Features & Discipline Rules
- **Mobile-First Fintech UI:** Max-width `480px` centered dark theme with a fixed sky-blue accent (`#38bdf8`), `48px` minimum tap targets, `16px` input font sizes to prevent mobile auto-zoom, inline SVG PWA manifest/icons, and all numeric figures (P&L, win rates, trade counters, R:R, calendar values) rendered with `font-variant-numeric: tabular-nums`.
  - **Palette:** page background `#090d16`, cards `#111827` / `#161f33`, hairline borders `rgba(255,255,255,0.08)`, primary text `#f8fafc`, secondary `#94a3b8`, Live & wins emerald `#10b981`, losses rose `#f43f5e`, Demo & warnings amber `#f59e0b`, break-even slate `#64748b`.
  - **Top Header:** compact bar with app title, `Live | Demo` segmented toggle (emerald active for Live; amber active plus subtle amber page tint for Demo), compact sync pill, and Settings icon button.
  - **Bottom Navigation (`nav.bottom-nav`):** fixed bottom bar with `Log`, `Calendar`, and `Review` tabs (inline SVG icons + labels, active indicator, `env(safe-area-inset-bottom)` padding). `body` bottom padding clears the bar so content is never hidden. A prominent floating **Quick-Log** button (`#fabLog`) expands/switches to the Quick-Log form from any tab.
  - **Live / Demo Account Mode Switcher:**
  - Segmented `Live` | `Demo` pill in the top header bar, persisted in `localStorage` under `trade_journal_account_mode_v1` (defaults to `'live'`). `Live` has an emerald active state; `Demo` has an amber active state plus a subtle page tint and a visible `Demo account mode — not live money` banner.
  - Globally filters every view and calculation by the active `account_type` (legacy/missing values count as `'live'`): Log daily stats/cards, All-Time Setup Performance, All-Time Performance by Pair, Calendar monthly strip and heatmap, and the Review feed/counts.
  - Discipline guardrails count the max-trades-per-day limit separately per account type, so Demo trades never trigger Live warnings or vice versa.
  - Quick-Log form and Edit modal include a compact `Account: Live / Demo` selector. New trades default to the active header mode; saving a trade for the other account type switches the header mode so the saved trade remains visible.
  - JSON and CSV exports include `account_type` (`account_type` key in JSON; `Account Type` column in CSV).
- **Discipline Guardrails:** Configured in the Settings modal (saved in `localStorage` under `daily_trade_journal_settings_v2`):
  - **Max Trades Per Day:** Default `3`, counted per account type. Counter turns amber at `2/3` with a warning banner, turns red at `3/3` with a limit-reached banner, and triggers a `confirm()` dialog if logging past that account's daily limit.
  - **Default Risk-to-Reward Target:** Default `1:3` (`3`).
- **Quick-Log Form (Collapsible on Mobile):**
  - Starts collapsed so daily stats and logged trades are visible immediately (auto-expands when editing a trade). The prominent floating `#fabLog` quick-toggle button and the in-card expand toggle open/collapse it from any tab.
  - 4-column quick-tap grid of 12 correlated indicator pairs (`EURUSD`, `GBPUSD`, `AUDUSD`, `NZDUSD`, `EURJPY`, `GBPJPY`, `US500`, `US100`, `XAUUSD`, `XAGUSD`, `BTCUSD`, `ETHUSD`) plus custom text input and compact `Account: Live / Demo` selector.
  - `Long`/`Short` toggle, `A+`/`A`/`B` setup quality pills, `R:R` presets (`1`–`5`), `+/-` sign toggle + `BE $0` breakeven button for P&L, optional TradingView URL, and full-resolution screenshot upload with a full-screen tap-to-zoom lightbox modal.
  - Multi-line notes textarea (`#notes-input`, 16px font) with one-tap Confluence/Mindset chips (`+ SMT`, `+ Engulfing`, `+ FVG`, `+ Sweep`, `+ Killzone`, `+ Followed Plan`, `+ Early Exit`, `+ FOMO`) that append tags separated by ` • `.
  - Optional **Before-Trade Comment (Pre-Trade Thesis)** textarea (`#beforeCommentInput`, separate from general notes). When a new trade is saved with a non-empty thesis, a row is inserted into `public.trade_comments` with `phase: 'before'` right after the trade saves. The field is hidden while editing an existing trade; comments are managed from the trade card modal.
  - Full Edit and Delete support (deleting a trade also removes its files from the `trade-charts` bucket and cascades its comments).
- **Setup Comments (`public.trade_comments`):**
  - Comments are fetched alongside trades ordered by `created_at ASC` and mapped in memory by `trade_id`. Inserts (`phase: 'before' | 'after'`, `body`, `trade_id`, `user_id`) and individual deletes update the UI immediately with inline error handling.
  - Every Log and Review trade card has a compact `💬 Pre (n) · Post (m)` summary button, styled distinctly when comments exist.
  - Clicking it opens the mobile-friendly **Setup Comments** bottom-sheet modal showing: a `Before Trade (Thesis)` / `After Trade (Review)` phase toggle, a textarea + `Add Comment` button, and two labeled chronological sections (`BEFORE TRADE` / `AFTER TRADE`) with each comment's timestamp (`MMM D, HH:mm`), body text, and `×` delete button. The modal defaults to `after` when a before-trade comment already exists, otherwise `before`.
- **Quick Note Modal:** Every trade card in the Log and Review tabs has a `📝 Note` button opening a mobile bottom-sheet with the trade summary, the same note chips, and a multi-line textarea. Saving updates only the trade's `notes` column in Supabase (`public.trades`), updates local state, and re-renders without opening the full edit form. Notes render escaped with `white-space: pre-wrap`.
- **Trade Cards:** Shared card renderer (`renderTradeCardHTML`) used in Log, Review, and the Day Drawer: a 3px color-coded left accent border (emerald win, rose loss, slate break-even `$0`), header row with pair + LONG/SHORT badge + setup pill + date/time + bold tabular P&L, R:R chip, a compact metadata row with tag pills parsed from `notes` (`SMT`, `Engulfing`, `FVG`, `Sweep`, `Killzone`, `Followed Plan`, `Early Exit`, `FOMO`) alongside the `💬 Pre (X) · Post (Y)` comments button, screenshot thumbnail preview, and Edit / Note / Delete actions.
- **Analytics, Calendar & Review Views:**
  - **Log Tab:** KPI strip (`Net P&L`, `Win Rate`, `Trades X/3` with discipline progress bar, `Avg R:R`; 2x2 grid on mobile, 4-across on wider screens), daily trade cards, Daily Reflection journal, horizontal win-rate bar lists for All-Time Setup Performance (`A+`, `A`, `B`), All-Time Performance by Pair (sorted by Net P&L), and **Confluence & Mindset Tag Performance** (per-tag win rate, trade count, net P&L parsed from `notes` and filtered by the active Live/Demo mode). Each row shows Win Rate %, Trade Count, and Net P&L. JSON/CSV export buttons remain at the bottom.
  - **Calendar Tab:** Monthly summary strip (`Monthly Net P&L`, `Win Rate`, `Total Trades`, `Green vs. Red Days`) plus an interactive monthly heatmap grid whose day cells carry profit/loss intensity tints. Tapping a day with trades opens a slide-up **Day Drawer** bottom sheet with that day's summary stats, every trade card (screenshots, notes, Pre/Post setup comments), and a button to jump to that date in the Log tab.
  - **Review Tab:** Third bottom tab (`Log` | `Calendar` | `Review`) with notes/pair/comment-body keyword search, filter chips (`All`, `With Notes`, `Wins`, `Losses`, `A+`, `A`, `B`, `Needs Post-Review`), and a newest-first trade study feed showing date, pair, direction/setup badges, R:R, color-coded P&L, prominent multi-line notes or a no-notes placeholder, inline Before/After comment previews and badges, a `💬 Pre (n) · Post (m)` summary button, chart thumbnail/link, and the `📝 Note` quick button. `Needs Post-Review` shows only trades with zero `after` comments.
  - **Day Drawer:** `#dayDrawer` overlay/bottom sheet rendered from `renderDayDrawer()` / `openDayDrawer(iso)` / `closeDayDrawer()`, sharing the trade-card renderer (`variant: 'drawer'`) and the same modal focus-trap/Escape/backdrop-close handling as the other sheets.

## 3. Offline-First Architecture
- **Service Worker (`sw.js`):** Root-level sibling file registered from `index.html` with relative paths (`navigator.serviceWorker.register('./sw.js', { scope: './' })`) so it works on GitHub Pages project sites such as `/trade-journal/`.
  - `CACHE_NAME = 'trade-journal-v2'` (bumped for the dark fintech UI redesign; bump it whenever the shell/cache strategy changes).
  - **Install** pre-caches the app shell (`./`, `./index.html`), optional assets (`./manifest.json`, `./icon-192.png`, `./icon-512.png` — ignored when absent, since the manifest/icons are generated at runtime), and the `@supabase/supabase-js@2` CDN script (opaque `no-cors` cache).
  - **Fetch strategy:** `./index.html` and navigations use **network-first with cache fallback** (online updates deploy immediately, offline opens the cached shell); the Supabase CDN script and other static assets use **cache-first**. Supabase API/Auth/Storage traffic (`*.supabase.co`) is never intercepted.
  - **Activate** deletes all old `trade-journal-*` caches and calls `clients.claim()`; `skipWaiting()` on install.
- **`localStorage` Keys:**
  - `trade_journal_cached_user_v1` — lightweight cached session profile `{ id, email }`. Saved on every successful login/session refresh. Used to unlock the journal instantly when offline or when Supabase auth/network fails or times out (`AUTH_TIMEOUT_MS = 5000`). **Cleared only when the user explicitly taps Sign Out.**
  - `trade_journal_cache_trades_v1` — latest `trades` snapshot `{ userId, updatedAt, trades: [...] }`, scoped to `user.id`. Loaded on startup so Log, Calendar and Review render instantly before Supabase responds.
  - `trade_journal_cache_comments_v1` — latest `trade_comments` snapshot `{ userId, updatedAt, comments: [...] }`, scoped to `user.id`.
  - `trade_journal_sync_queue_v1` — persistent offline mutation queue (array of ops). Each op carries `id`, `type`, `userId`, `tradeId`, `createdAt` and payload.
- **Offline Startup & Auth Bypass:**
  - On load, if `trade_journal_cached_user_v1` exists, the journal unlocks immediately from the local snapshot (`restoreCachedSession`) and the header pill shows `🟠 Offline (X pending)` until Supabase verifies the real session.
  - If `navigator.onLine === false`, or `getSession()` fails/times out, the cached user stays signed in and all tabs work from cached data. If Supabase later confirms a valid session (via auth state change, the `online` event, or a manual pill tap), the cached profile refreshes and the queue/data reconcile.
  - When online with a valid session, the session is verified, the cached profile refreshed, and data re-fetched from Supabase to reconcile state (pending queue is flushed first if present). If that refresh fails while the browser still reports online, `syncDegraded` keeps the pill honest (`🟠 Offline (0 pending)`) until a refresh succeeds.
- **Sync Queue Operation Types:**
  - `upsert_trade` — create/edit trade, or note edits. Coalesced in place by `tradeId` so a trade's upsert stays ahead of its comment ops.
  - `delete_trade` — deletes the row on sync and cleans up the storage screenshot if it had one; supersedes pending ops for that trade.
  - `add_comment` — inserts a `trade_comments` row with a client-generated UUID (`genUuid()`) and original timestamp; idempotent `upsert` on sync.
  - `delete_comment` — deletes the comment; if the comment only exists as a pending `add_comment`, that op is simply dropped.
- **Offline Mutation Behaviour:**
  - All creates/edits/deletes (trades, quick notes, inline notes, before/after setup comments) update local state immediately, persist the local snapshot, enqueue an op, and show a subtle `⏳ Pending Sync` badge on the trade card (both Log and Review cards check `isTradePending(tradeId)`).
  - A Supabase write that fails due to a network error is treated like an offline write (local save + enqueue) instead of failing the save.
  - **Screenshots offline:** selecting an image while offline/cached-mode shows a notice that full-res cloud screenshot uploads need an internet connection and skips the attach; the trade and text notes still save. If connectivity drops during upload, the trade saves without the new screenshot and the failure is surfaced via toast.
  - **Sync Status Pill (`#syncPill`, header):** `🟢 Synced`, `🟠 Offline (X pending)`, or `🔄 Syncing...`. Tapping it triggers `manualSync()`: from a cached offline session it first retries session verification (`verifyCachedSession`), then flushes pending ops and reconciles from Supabase; tapping while truly offline shows a toast that changes will sync on reconnect.
  - **Automatic Sync:** `window` `online` event calls `resumeAfterOnline()` → verifies the cached session if needed, then flushes the queue (`flushSyncQueue`) and re-fetches fresh `trades` and `trade_comments` via `reloadTrades()` to reconcile; `offline` event updates the pill and toasts. A queued change that fails with a non-network error is dropped with a toast so it cannot block the queue.
  - Signing out clears `trade_journal_cached_user_v1` and locks the journal; queued ops/caches remain keyed by `userId` so they only apply to the same account on next login.

## 4. Guidelines for Future AI Updates
1. Keep the app logic inside the single `index.html` file; the only sibling app file is `sw.js` (and `CONTEXT.md`).
2. Preserve all existing Supabase credentials, table column names, RLS policies, and backwards compatibility with existing trade rows.
3. Escape all user-entered text before rendering HTML to prevent XSS.
4. After editing `index.html`, remind the user to test locally and push changes to `origin main` on GitHub so GitHub Pages updates automatically.
5. Any future trade schema change must be reflected in `rowToTrade()` / `tradeToRow()` and the SQL comments in `index.html`; keep `trade_comments` embedded in the backup/export considerations if comment export is added later.
6. Any new offline mutation path must update local state, save the local snapshot (`saveLocalSnapshot()`), and enqueue an op for sync; keep pending badges and the sync pill accurate. Bump `CACHE_NAME` in `sw.js` when the shell asset list or caching strategy changes.
