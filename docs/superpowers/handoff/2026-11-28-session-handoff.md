# Session handoff — 2026-11-28

Read this first when continuing in a new session. Branch `renewal`. At writing, the last commit
is `982ec24` (the board spec). Owner language: Korean (reply in Korean; repo docs stay English
unless the owner's material is Korean, as in the spec below).

The previous handoff, [`2026-11-16-session-handoff.md`](2026-11-16-session-handoff.md), still
holds open items (the `config/.env` sync path and the FX conversion design). Neither was touched
this session.

## 1. What this session did

**Why.** The owner pasted a market note about the 2026-11 semiconductor sell-off (Burry closing
Nasdaq-100 puts, NDX -20% from its peak, VIX term structure, ATR%, HY spreads, 5/20/60/120-day
moving averages). They asked for new indicators and charts in MoneyView. The goal, in their words:
avoid periods when short or tail risk is too large, and still follow trends like AI.
"많은 데이터를 보는 게 중요하다. 판단은 내가 내린다."

**Design approved (2026-11-28):**
[`docs/superpowers/specs/2026-11-28-board-and-ticker-workbench-design.md`](../specs/2026-11-28-board-and-ticker-workbench-design.md)
(Korean, committed `982ec24`).
- **`/board`:** a new tab of saved tile boards (tickers and indicators), synced between PCs as a
  new records-sync kind.
- **Double-click on a ticker tile:** opens `/detail/[ticker]`, which grows these additions:
  - MA 5/20/60/120 overlays, Bollinger bands and event lines;
  - a sub-chart (ATR% / realized vol / RSI / volume);
  - a trend-state line;
  - a market volatility panel;
  - news with a ko/en/all filter, search, refresh and a "이벤트로 기록" button.
- **Owner decisions** (spec §5):
  - Events made from news stay global: no ticker field, no schema or sync change.
  - News is kept 90 days for tickers on any board, 7 days for the rest.
  - Nothing renders a buy/sell verdict. Only states are shown.
- **Designer's calls the owner can still change** (spec §8):
  - theme tiles reuse the existing theme indices;
  - any yfinance ticker can go on a tile;
  - news priority: viewed ticker, then board tickers, then the rest;
  - boards sync whole-board last-writer-wins;
  - a default "시장 온도" board.
- **Unverified:** `^VVIX` and `^MOVE` through yfinance. Check before building (spec §6.1).
- **Rough mockups:** `.superpowers/brainstorm/1278-1795819628/content/layout.html` (gitignored,
  local only).

## 2. Order the owner set ("순차적으로")

1. ~~Commit the spec~~ (done, `982ec24`).
2. ~~Top nav cleanup~~ (done, see §3).
3. **Loading vs no-data state.** When the server first starts, every page must say which of
   these it is in: loading / no data received yet / fetch failed (reason) / stale (as-of date).
   Today an empty screen made the owner think the stock data was lost. Root-cause first: which
   pages render empty while the backend is still filling caches. Use
   `superpowers:systematic-debugging`. It is not designed yet; it may take the light path if it is
   one component.
   - **Phase 1 so far:** Market Overview shows `market.emptyTitle` ("시장 데이터가 없습니다 /
     FastAPI 백엔드가 실행 중인지 확인하십시오") for both "backend not up yet" and "empty
     response" (`InstrumentsPanel.tsx:30-31`, server fetch in `app/page.tsx`).
   - **Background caches:** the backend fills caches in background tasks at startup
     (`main.py` lifespan: stock_prewarm, signal, risk, news cycles).
   - **Asked the owner (no answer yet):** which screen, what text, and whether it filled by itself
     or needed a reload. Reproduce before fixing.
4. **Board project.** Next: `superpowers:writing-plans` on the spec, then HARNESS stages 2-9.
   Spec §7 gives the task order: calc module, volatility data, `/detail` indicators, news, board
   storage and sync, then the `/board` page.

## 3. Top nav cleanup — done (owner-approved inventory, 2026-11-28)

- **Owner's words:** "상단 네비바에 필요없는 아이콘이 너무 많고 중복된 기능 같다. 수직 네비바를
  펼치는 부분 말고는 다 없애자." Later: remove "Powered by FastAPI & Next.js", keep the language
  toggle where it was, and remove the Next.js and TanStack corner icons.
- **Result** (`apps/web/components/ui/TopNav.tsx`):
  - the bar holds the logo, the current page name (`topnav-current`, now at every width), ☰ and
    the language toggle (unchanged position);
  - the 11-icon row is gone, along with `LABEL*`;
  - the i18n keys `topnav.primary` and `topnav.poweredBy` are removed.
- **Corner icons:** `next.config.ts` sets `devIndicators: false`, and `AppProvider.tsx` no longer
  renders `ReactQueryDevtools`. The `@tanstack/react-query-devtools` dependency stays in
  package.json, unused.
- **Tests:**
  - `topnav.spec.ts`: icon-row tests removed. New test "no page icon row". The language-toggle
    test now checks `topnav-current` instead of the removed 주 메뉴 nav. The "Powered by"
    assertion is inverted.
  - `risk-records.spec.ts:170` and `events-page.spec.ts:38` navigate through ☰.
  - **RED shown:** the original TopNav gives 11 links, where the test expects 0.
  - **Mutation shown:** re-adding the caption fails the panel test. The file was restored and
    checked with `cmp`.
  - **Area specs:** 52 passed.
  - **Full Playwright:** 1017 passed, 6 failed, 26 skipped. The 6 failures came from specs the
    inventory missed (ERROR-LOG 2026-11-28): `cases`, `decisions`, `valuation`, `i18n`. After
    the fix those four files pass (86). **The full suite has not been re-run since.** Re-run it
    first next session.
  - **Not owner-approved in advance:** the six later test edits, the caption inversion and the
    two adapted tests in `topnav.spec.ts`. They were made under the owner's "do everything and
    push" (2026-11-28). Confirm with the owner at acceptance.
- **Side effect:** the owner's `next dev` on port 3000 was stopped to run Playwright (Next allows one
  dev server per directory). Restart it with `scripts/start_local.ps1` or the desktop shortcut.

## 4. Working rules (unchanged, for a fresh session)

- Follow `guideline/HARNESS.md`.
  - Owner gates: design (stage 1), existing-test inventory (stage 3), acceptance (stage 8).
  - Never edit an existing test assertion without approval.
  - Opus plans and verifies; Haiku or Sonnet subagents write code, one task each, sized to about
    100k tokens.
- Mutation-verify every new test (`guideline/sop/test-verification.md`).
- **Never** `git stash` or `checkout --`. Never read `config/.env`.
- Run one Playwright run at a time (ports 3101/8110).
- Design tokens only (`apps/web/tokens/moneyview.tokens.json`, `DESIGN.md`). Korean copy uses
  합니다체. Every page in `ONE_SCREEN_ROUTES` fits 1280×720.
- Between tasks: a short done/next summary. Report any subagent hand-back over 70k tokens.
