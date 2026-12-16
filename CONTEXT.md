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
  - `created_at` & `updated_at` (timestamptz)
- **Storage Bucket (`trade-charts`):** Public bucket with RLS policies allowing authenticated users to upload, read, and delete full-resolution chart screenshots under `${user.id}/${Date.now()}.${ext}`.

## 2. Core Features & Discipline Rules
- **Mobile-First UI:** Max-width `480px` centered, dark theme, `48px` minimum tap targets, `16px` input font sizes to prevent mobile auto-zoom, and inline SVG PWA manifest/icons.
- **Discipline Guardrails:** Configured in the Settings modal (saved in `localStorage` under `daily_trade_journal_settings_v2`):
  - **Max Trades Per Day:** Default `3`. Counter turns amber at `2/3` with a warning banner, turns red at `3/3` with a limit-reached banner, and triggers a `confirm()` dialog if logging past the daily limit.
  - **Default Risk-to-Reward Target:** Default `1:3` (`3`).
- **Quick-Log Form (Collapsible on Mobile):**
  - Starts collapsed on mobile so daily stats and logged trades are visible immediately (auto-expands when editing a trade).
  - 4-column quick-tap grid of 12 correlated indicator pairs (`EURUSD`, `GBPUSD`, `AUDUSD`, `NZDUSD`, `EURJPY`, `GBPJPY`, `US500`, `US100`, `XAUUSD`, `XAGUSD`, `BTCUSD`, `ETHUSD`) plus custom text input.
  - `Long`/`Short` toggle, `A+`/`A`/`B` setup quality pills, `R:R` presets (`1`–`5`), `+/-` sign toggle + `BE $0` breakeven button for P&L, optional TradingView URL, and full-resolution screenshot upload with a full-screen tap-to-zoom lightbox modal.
  - Multi-line notes textarea (`#notes-input`, 16px font) with one-tap Confluence/Mindset chips (`+ SMT`, `+ Engulfing`, `+ FVG`, `+ Sweep`, `+ Killzone`, `+ Followed Plan`, `+ Early Exit`, `+ FOMO`) that append tags separated by ` • `.
  - Full Edit and Delete support (deleting a trade also removes its file from the `trade-charts` bucket).
- **Quick Note Modal:** Every trade card in the Log and Review tabs has a `📝 Note` button opening a mobile bottom-sheet with the trade summary, the same note chips, and a multi-line textarea. Saving updates only the trade's `notes` column in Supabase (`public.trades`), updates local state, and re-renders without opening the full edit form. Notes render escaped with `white-space: pre-wrap`.
- **Analytics, Calendar & Review Views:**
  - **Log Tab:** Daily summary bar (`Trades X/3`, `Net P&L`, `Win Rate`, `Avg R:R`), daily trade cards, Daily Reflection journal, All-Time Setup Performance (`A+`, `A`, `B`), All-Time Performance by Pair (sorted by Net P&L), and JSON/CSV export buttons.
  - **Calendar Tab:** Monthly summary strip (`Monthly Net P&L`, `Win Rate`, `Total Trades`, `Green vs. Red Days`) plus an interactive monthly heatmap grid (tapping any day opens that date in the Log tab).
  - **Review Tab:** Third top tab (`Log` | `Calendar` | `Review`) with notes/pair search, filter chips (`All`, `With Notes`, `Wins`, `Losses`, `A+`, `A`, `B`), and a newest-first trade study feed showing date, pair, direction/setup badges, R:R, color-coded P&L, prominent multi-line notes or a no-notes placeholder, chart thumbnail/link, and the `📝 Note` quick button.

## 3. Guidelines for Future AI Updates
1. Keep everything inside the single `index.html` file unless explicitly asked to split files.
2. Preserve all existing Supabase credentials, table column names, RLS policies, and backwards compatibility with existing trade rows.
3. Escape all user-entered text before rendering HTML to prevent XSS.
4. After editing `index.html`, remind the user to test locally and push changes to `origin main` on GitHub so GitHub Pages updates automatically.
