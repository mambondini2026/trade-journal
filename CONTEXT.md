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
- **Mobile-First UI:** Max-width `480px` centered, dark theme, `48px` minimum tap targets, `16px` input font sizes to prevent mobile auto-zoom, and inline SVG PWA manifest/icons.
- **Live / Demo Account Mode Switcher:**
  - Segmented `Live` | `Demo` pill in the top header bar, persisted in `localStorage` under `trade_journal_account_mode_v1` (defaults to `'live'`). `Live` has an emerald active state; `Demo` has an amber/purple active state plus a subtle page tint and a visible `Demo account mode — not live money` banner.
  - Globally filters every view and calculation by the active `account_type` (legacy/missing values count as `'live'`): Log daily stats/cards, All-Time Setup Performance, All-Time Performance by Pair, Calendar monthly strip and heatmap, and the Review feed/counts.
  - Discipline guardrails count the max-trades-per-day limit separately per account type, so Demo trades never trigger Live warnings or vice versa.
  - Quick-Log form and Edit modal include a compact `Account: Live / Demo` selector. New trades default to the active header mode; saving a trade for the other account type switches the header mode so the saved trade remains visible.
  - JSON and CSV exports include `account_type` (`account_type` key in JSON; `Account Type` column in CSV).
- **Discipline Guardrails:** Configured in the Settings modal (saved in `localStorage` under `daily_trade_journal_settings_v2`):
  - **Max Trades Per Day:** Default `3`, counted per account type. Counter turns amber at `2/3` with a warning banner, turns red at `3/3` with a limit-reached banner, and triggers a `confirm()` dialog if logging past that account's daily limit.
  - **Default Risk-to-Reward Target:** Default `1:3` (`3`).
- **Quick-Log Form (Collapsible on Mobile):**
  - Starts collapsed on mobile so daily stats and logged trades are visible immediately (auto-expands when editing a trade).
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
- **Analytics, Calendar & Review Views:**
  - **Log Tab:** Daily summary bar (`Trades X/3`, `Net P&L`, `Win Rate`, `Avg R:R`), daily trade cards, Daily Reflection journal, All-Time Setup Performance (`A+`, `A`, `B`), All-Time Performance by Pair (sorted by Net P&L), and JSON/CSV export buttons.
  - **Calendar Tab:** Monthly summary strip (`Monthly Net P&L`, `Win Rate`, `Total Trades`, `Green vs. Red Days`) plus an interactive monthly heatmap grid (tapping any day opens that date in the Log tab).
  - **Review Tab:** Third top tab (`Log` | `Calendar` | `Review`) with notes/pair/comment-body keyword search, filter chips (`All`, `With Notes`, `Wins`, `Losses`, `A+`, `A`, `B`, `Needs Post-Review`), and a newest-first trade study feed showing date, pair, direction/setup badges, R:R, color-coded P&L, prominent multi-line notes or a no-notes placeholder, inline Before/After comment previews and badges, a `💬 Pre (n) · Post (m)` summary button, chart thumbnail/link, and the `📝 Note` quick button. `Needs Post-Review` shows only trades with zero `after` comments.

## 3. Guidelines for Future AI Updates
1. Keep everything inside the single `index.html` file unless explicitly asked to split files.
2. Preserve all existing Supabase credentials, table column names, RLS policies, and backwards compatibility with existing trade rows.
3. Escape all user-entered text before rendering HTML to prevent XSS.
4. After editing `index.html`, remind the user to test locally and push changes to `origin main` on GitHub so GitHub Pages updates automatically.
5. Any future trade schema change must be reflected in `rowToTrade()` / `tradeToRow()` and the SQL comments in `index.html`; keep `trade_comments` embedded in the backup/export considerations if comment export is added later.
