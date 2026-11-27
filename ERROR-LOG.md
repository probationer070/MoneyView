# Error Log

Purpose: capture notable or recurring build, lint, test, and runtime failures so the same issue is not rediscovered from scratch.

Use this file when `guideline/sop/build-error-resolver.md` calls for a concise error record.

Template:

```text
Date:
Command:
Failure:
Root cause:
Fix:
Files changed:
Prevention:
```

**If an entry records a defect as unfixed, and it is fixed later, amend its `Fix:` line.**
Add the detail in a new paragraph by all means, but the `Fix:` line itself has to change,
because that line is what anyone asking "what is still broken?" reads. On 2026-08-06 a sweep
of this file reported three live defects that had all been fixed — one of them months
earlier. Each carried an accurate resolution paragraph further down, and each still opened
with "Not fixed". The record was wrong, not the code, and re-reading the entry could not
reveal that; only checking the code did.

An entry states what was true when it was written. Nothing updates it on its own.

## 2026-11-28: removing the top-nav icon row broke six specs the test inventory missed

Date: 2026-11-28
Command: full `npx playwright test` after the top-nav cleanup (1017 passed, 6 failed, 26 skipped)
Failure: `cases.spec.ts:11`, `decisions.spec.ts:10`, `valuation.spec.ts:12` ("the sidebar links to it") and `i18n.spec.ts:4,17,52` (nav relabel / Korean default / hydration) could not find their page link in the top bar.
Root cause: the stage-3 inventory was built by grepping for the nav's accessible name ("Primary", `#app-topnav`). These six specs reach the icon links with a page-wide `page.getByRole("link", { name })`, which names no nav, so the grep missed them.
Fix: the three "links to it" checks open ☰ and look for the link in `#app-nav-panel`; the i18n checks read `topnav-current` ("Market" / "시장"). The four files pass (86 passed). The full suite was not re-run after the fix.
Files changed: `apps/web/tests/e2e/{cases,decisions,valuation,i18n}.spec.ts`.
Prevention: when removing UI that tests locate by role and name, inventory by the element's accessible NAMES too (here every `nav.*` label in en/ko), not only by its container selector; or run the full suite before presenting the inventory.

## 2026-11-16: metric history gave 0.8% CRP to a caller already told assumptions were missing

Date: 2026-11-16
Command: `pytest tests/api/test_s2b_assumptions.py` (written during S2b of the WACC/Ke live-premia plan)
Failure: `yahoo_metric_history` for a non-mature reporter returned `country_risk_premium` 0.8 although the request had resolved "assumptions missing" (no CRP on file).
Root cause: after S2a, `country_risk_premium_for(currency, None)` treats `None` as "not passed" and re-reads the DB, so a `None` meaning "already resolved, and missing" was replaced by a second lookup's value.
Fix: 74ff9d4 makes the history path pass the CRP it resolved and return null for a non-mature reporter when none is on file (0.0 stays for USD/CAD/EUR reporters); test `test_history_crp_is_null_not_a_default`, with its mutation in `test_s2b_assumptions_mutations.py`.
Files changed: `apps/api/services/corporate_statement_metrics.py`, `tests/api/test_s2b_assumptions.py`, `tests/api/test_s2b_assumptions_mutations.py`.
Prevention: a helper whose `None` argument means "resolve it yourself" must not be fed a `None` that means "resolved and missing"; pass the resolver result object, not a bare optional value.

## 2026-11-16: normalize was undone by a stale debounced weight draft

Date: 2026-11-16
Command: `npx playwright test tests/e2e/portfolio-watchlist.spec.ts` (full run, and `--repeat-each=10` on "weight editing and sync or import controls are visible and actionable")
Failure: the "Normalized saved stock weights to 100.0% invested." message was replaced by "Saved allocation for AAPL." in about 3 of 10 runs; the test failed at line 308 waiting for the normalized message. The persisted AAPL weight went back to 35%.
Root cause: the allocation auto-save effect reads `debouncedWeightDraftsKey` (450 ms debounce of `weightDrafts`). After a save the effect deletes the ticker from `weightDrafts`, but the debounced copy still holds the old draft "35" for up to 450 ms. If Normalize To 100% ran inside that window it persisted weight 1.0. The watchlist change re-ran the effect, which compared the stale "35" with the new weight and persisted 35% again, overwriting the message.
Fix: the effect skips a debounced draft unless it still equals the current draft (`weightDraftsRef.current[stock.ticker] === rawDraft`). The ref is updated each render, so `weightDrafts` is not added to the effect deps. Mutation check: removing the guard makes the new regression test fail 9 of 10 runs on a stale save of weight 0.35; with the guard, 10 of 10 pass, and the existing test passes 10 of 10.
Files changed: apps/web/app/portfolio/page.tsx, apps/web/tests/e2e/portfolio-watchlist.spec.ts (new test "normalize is not undone by a stale debounced weight draft"), apps/web/tests/e2e/helpers/portfolioPageMock.ts (optional `watchlistSaves` stat)
Prevention: an auto-save keyed on a debounced copy must check the value is still the current draft before persisting.

## 2026-11-16: font.spec width check on "Market overview" coincided at weight 500

Date: 2026-11-16
Command: `npx playwright test` (full Playwright run)
Failure: tests/e2e/font.spec.ts: `Math.abs(r.latinHost - r.latinPre) > 2` got 0.0156 (Host Grotesk and Pretendard 500 measured 302.77 vs 302.78 px for "Market overview").
Root cause: Host Grotesk is uniwidth, so its width is the same at every weight. In Chromium 147 (playwright chromium-1243, installed 2026-11-03) Pretendard 500 happens to measure the same width for that one sample. The fonts render correctly; the single sample could not tell them apart.
Fix: the discriminator compares a second sample, "Hamburgefonstiv 0123", measured in Host Grotesk and Pretendard (429.05 vs 415.80 px). The "Market overview" measurements used by the other assertions are unchanged. Mutation check: pointing the host sample at the Pretendard font fails line 38 with received 0.
Files changed: apps/web/tests/e2e/font.spec.ts
Prevention: font-identity checks compare more than one sample or glyph shape, not one coincidental width.

## 2026-11-15: the top nav's current-page underline was a box-shadow (paper-sweep failed on every route)

Date: 2026-11-15
Command: `npx playwright test` (full suite, after the nav/portfolio redesign)
Failure: `paper-sweep.spec.ts` "only token colours, redesign radii, no shadows" failed on all 10 routes: `a.group.flex.h-8 box-shadow: ... rgb(250, 54, 0) 0px -2px 0px 0px inset`.
Root cause: db0b781 drew the current page's 2px brand underline in `TopNav.tsx` with `shadow-[inset_0_-2px_0_var(--brand)]`. The design forbids shadows; the task's spec list ran topnav but not paper-sweep, which is the check that knows the rule.
Fix: 6636fd9 draws it as `border-b-2` (brand on the current link, transparent on the others); the topnav assertion checks border-bottom colour and `box-shadow: none`.
Files changed: `apps/web/components/ui/TopNav.tsx`, `apps/web/tests/e2e/topnav.spec.ts`.
Prevention: a change to a shared surface (`components/ui/**`) runs the full suite (HARNESS test scope); for a visual change to the top bar, run `paper-sweep.spec.ts` with the task's specs.

## 2026-11-15: refresh-idle-state test used a code that now has reader wording

Date: 2026-11-15
Command: playwright refresh-idle-state.spec.ts
Failure: "an engine refusal without reader wording shows the server's message, not its code" expected the server message but received the reader sentence.
Root cause: 54796f8 gave every engine refusal code a reader sentence, including `wacc_not_above_growth`, the code this test used as its "no reader wording" example, and refresh-idle-state was not in that commit's spec run.
Fix: the test mocks an uncatalogued code, `unlisted_engine_code`. Confirmed it fails when `unlisted_engine_code` is given a reader sentence in the en `valuation.refusal.*` catalog and passes without it.
Files changed: apps/web/tests/e2e/refresh-idle-state.spec.ts
Prevention: when adding catalog entries, grep tests/e2e for the codes being added.

## 2026-11-03: risk candidates crashed on pandas 3 (read-only correlation matrix)

Date: 2026-11-03
Command: pytest tests/core_finance/test_risk_decks.py
Failure: test_candidate_not_its_own_partner_when_bands_overlap raised "ValueError: assignment destination is read-only" in decks.candidates (any candidate whose ticker is also a partner hit it).
Root cause: pandas 3.0.5 copy-on-write makes DataFrame.to_numpy() return a read-only view; candidates() then assigned NaN into a slice of it. Introduced with the vectorised correlations in 2a8f365.
Fix: to_numpy(copy=True) so the matrix is writable. Confirmed the test fails without it and passes with it.
Files changed: packages/core_finance/risk_signals/decks.py
Prevention: never write into the result of to_numpy()/.values on pandas 3; copy first.

## 2026-11-03: scrolled holdings tiles covered the side panel's title and Close button

Date: 2026-11-03 (owner report, Portfolio > Watchlist Holdings panel, card view).
Command: scrolling the holdings side panel.
Failure: tiles scrolled up over the sticky panel header, so the title and, at narrower widths, the Close (X) button could not be clicked.
Root cause: the sticky header had no z-index. Positioned elements with `z-index: auto` paint in DOM order, so every later positioned tile (and the tile grid's own `sticky z-10` group header and `z-10` Remove buttons) painted over it.
Fix: the header is `z-20`, above every `z-10` inside the panel body and below the panel's own `z-30`. Test: `tests/e2e/portfolio-tile-grid.spec.ts` "the holdings panel header stays on top and clickable while the card body scrolls under it", which fails at the title hit-test when `z-20` is removed (the first version tested only the Close button, which sits right of the last tile column, and passed with the bug present).
Files changed: `apps/web/app/portfolio/components/SidePanel.tsx`, `apps/web/tests/e2e/portfolio-tile-grid.spec.ts`.
Prevention: a sticky bar over scrolling content gets an explicit z-index above anything positioned in that content. A hit-test checks a point the content actually passes under.

## 2026-11-03: the DCF's WACC breakdown carried the country risk premium as 0.8 (shown as 80%)

Date: 2026-11-03 (found while wiring P4 of `docs/superpowers/specs/2026-11-02-corporate-explainers-plan.md`).
Command: reading `apps/api/routes/corporate.py`. All four DCF routes passed `KOREA_COUNTRY_RISK_PREMIUM` (0.8, a percent) as `country_risk_premium`, beside `equity_risk_premium=0.055` (a fraction). `tests/api/test_corporate_dcf_bridge.py` passes 0.008.
Failure: the full report's `wacc_breakdown.country_risk_premium` was 0.8. The Raw data tab multiplies every breakdown rate by 100, so it printed the premium as 80.0%. The DCF value itself was unaffected: it uses `metrics.wacc`, not the breakdown.
Root cause: a percent constant passed where the callee and its tests use fractions.
Fix: the DCF builders resolve each ticker's own premium as `metrics.crp / 100` when the caller passes none, and the routes pass none. Test: `tests/api/test_country_risk_premium.py::test_the_dcf_breakdown_carries_the_tickers_own_premium_as_a_fraction`, which fails if the `/ 100` is dropped.
Files changed: `apps/api/routes/corporate.py`, `apps/api/services/corporate_dcf.py`, `tests/api/test_country_risk_premium.py`.
Prevention: a rate parameter names its unit, or takes a fraction like its neighbours. Percent constants (`*_PREMIUM = 0.8`) are converted where they are passed.

## 2026-11-03: TSM's 5-year DCF compares a Taiwan-dollar value with a US-dollar price

Date: 2026-11-03 (found in the P4 measurement, plan §6.5).
Command: `p4_measure.py` against a copy of the database: TSM's DCF value was 4,500.14 against a price of 405.15.
Failure: TSM reports in TWD (`corporate_quote_facts.financial_currency`) and trades as a USD ADR. The DCF's FCFF and per-share bridge appear to stay in TWD while the price is in USD, so the gap is roughly the exchange rate rather than a valuation.
Root cause: confirmed. Nothing in the app converts currencies. `fair_value.py` already refused a statement currency that differs from the price currency (`currency_mismatch`). The 5-year DCF routes, the bulk report and the comparison table had no such check. Five of the 13 affected tickers showed a mixed value: TSM at 11x its price, ASML at 0.32x, TGB at 0.38x, CCJ at 0.76x, and TRP negative. The other eight were already refused for other reasons.
Fix: Fixed 2026-11-03 by refusing these tickers, not by converting them.
- `statement_currency_mismatch` (`corporate_statement_metrics.py`) names the two currencies when they differ.
- The single, report and stream DCF routes answer 422 `currency_mismatch`.
- The bulk report skips the ticker with that reason.
- The comparison row gets `dcf_refusal` and `implied_return_refusal` set to `currency_mismatch`, with no value.
- The screen shows the sentence in the reader's language. This also fixed every DCF refusal in the header showing in English in Korean mode (`DcfRefusalError.readerTextIn`).

Converting the values would need FX rates and ADR ratios (TSM: 1 ADR = 5 shares) and is not done. Stored comparison snapshots keep their old rows until the comparison is refreshed. The Sensitivity tab's refusal text is still English (its runs are cached without a locale).
Files changed: `apps/api/services/corporate_statement_metrics.py`, `corporate_dcf.py`, `corporate_comparison.py`, `apps/api/routes/corporate.py`, `apps/web/lib/dcfRefusal.ts`, `apps/web/app/corporate/page.tsx`, `lib/i18n/messages/{en,ko}.ts`, `tests/api/test_currency_mismatch.py`, `apps/web/tests/e2e/corporate-guide.spec.ts`.
Prevention: a per-share value is compared with a price only in the price's currency. Any new valuation surface calls `statement_currency_mismatch` first, as these four do.

## 2026-11-02: the Corporate page never kept the metrics it loaded (latestLoadedMetrics stayed null)

Date: 2026-11-02 (found while wiring P3 of `docs/superpowers/specs/2026-11-02-corporate-explainers-plan.md`).
Command: a Playwright probe logging `latestLoadedMetrics` on /corporate with a mocked `/corporate/metrics/AAPL`: the response arrived twice, and the state stayed `null` on every render.
Failure: `setLatestLoadedMetrics` was given an updater that read `hydratingTickerRef.current`. React runs updaters at the next render, after the fetch's `finally` had already cleared the ref. With `current` still null, the updater returned null.

So nothing read from `latestLoadedMetrics` ever worked on a first load: the growth/ROIC metric metadata, and now the WACC's own beta and Ke. The assumptions themselves were unaffected, because `setAssumptions` does not read the ref. No error was raised.
Root cause: a ref read inside a state updater observes the ref's value at render time, not at the time of the call.
Fix: `page.tsx` reads the ref into `stillHydrating` before calling `setLatestLoadedMetrics`. The test "statement metrics: the card shows the backend's Ke and beta" (`corporate-guide.spec.ts`) fails when the old updater is restored.
Files changed: `apps/web/app/corporate/page.tsx`, `apps/web/tests/e2e/corporate-guide.spec.ts`.
Prevention: never read a ref (or anything mutable) inside a `setState` updater to decide what to keep. Read it at the call site, then close over the value.

## 2026-11-02: Corporate diagnostics presented fixed example values as this company's analysis

Date: 2026-11-02 (found while planning the tab explanations, `docs/superpowers/specs/2026-11-02-corporate-explainers-plan.md` §3).
Command: code reading of `apps/web/app/corporate/page.tsx:797-836`, plus a Python re-implementation of `solveImpliedMarketReturn` at index levels 100 and 6800 (both give a market IRR of 8.264% and ERP 4.064%).
Failure: four diagnostic elements were drawn as company analysis but are identical for every company:
- the regional hurdle bars and their "revenue weight" (46/22/12/20);
- the "Operating" beta bar (0.75 + reinvestment/100, about 0.75 everywhere);
- the WACC U-curve (a fixed quadratic whose minimum sits at 40.8% debt for every company);
- the matrix's Peer A/B/C points.

The "Industry" beta bar is the company's own unlevered beta. The "market-implied ERP" does not move with the S&P 500, because the cash flows scale with the index level and it cancels out. No error was raised; the tooltips described all of these as real measurements.
Root cause: placeholder chart data from an early design was kept, and its descriptive text was written for the intended model rather than the code.
Fix: Partly fixed (P1-P2, 2026-11-02).
- Each example element now carries an "예시값 / Example" badge saying what is fixed. The Operating bar is drawn grey.
- The guide, chart help and calculation details say what each value really is.
- The matrix gains the growth reference line and four named quadrants.

P3 (2026-11-02): the Ke card, the beta card and the hurdle chart's "Beta x ERP" now use the WACC's own beta and Ke, from new `/metrics` fields `levered_beta` and `cost_of_equity`. The implied ERP stays as a labelled reference.

P4 (2026-11-03): the matrix's comparison points are up to four same-sector watchlist companies, from their own metrics. The country risk premium follows the reporting currency (USD, CAD, EUR 0%; otherwise 0.8%). The U-curve is removed, and the chart is renamed "Bottom-up Beta". What remains labelled "예시값": the regional hurdle bars and the Operating beta bar.
Files changed: `app/corporate/page.tsx`, `buildCalculationDetails.ts`, `valueQuadrant.ts`, `components/{CorporateGuide,CorporatePageTabs,CorporateComparisonTable,CorporateDiagnosticsSection}.tsx`, `components/graphs/{ExampleBadge,HurdleRateDecompositionGraph,BetaWaccCurveGraph,ValueDriverMatrixGraph,shared}.ts(x)`, `lib/i18n/messages/{en,ko}.ts`, `tests/e2e/corporate-guide.spec.ts`.
Prevention: a chart value that is not computed from the selected company carries `illustrative: true` and an example badge. Explanatory text is checked against the code, never the design doc.

## 2026-11-02: a negative Damodaran fair value was shown as a price (BA -0.51x, CRWV -0.82x)

Date: 2026-11-02 (found by the stage 0 audit, `docs/reports/2026-11-fair-value-audit.md`).
Command: `python -m pytest tests/api/test_fair_value.py -k "at_or_below_zero"` before the fix: `value_per_share` was -12.345 and `gap_pct` was computed against it.
Failure: 11 watchlist tickers (BA, CRWV, DLR, EQIX, FLNC, FSLY, MSTR, MXL, SGML, TLN, U) value a share below zero in their fair-value case. `fair_value_summary` passed the number through, so the corporate header and the valuation tab printed a negative "fair value" and a gap of over -100% to the price, which reads as a target.
Root cause: `_value_per_share` treated any number the case produced as a price. A value per share at or below zero says the operating value after reinvestment does not cover net debt and other claims; it is a refusal, not a price.
Fix: `_value_per_share` returns `(None, "non_positive_value: …")` at or below zero; the summary carries it as `value_note`, `gap_pct` becomes null, and the floor (conservative case) gets the same rule. The header line and the valuation tab show "산출 불가" with the reason; the case itself stays open and unchanged in the Cases tab. Mutations shown to fail: no refusal, zero kept, the floor unfiltered, a note on every value; on the screen, the block or the line ignoring the note, and the block dropping the reason.
Files changed: `apps/api/services/fair_value.py`, `apps/web/lib/fairValue.ts`, `apps/web/app/valuation/components/FairValueBlock.tsx`, `apps/web/components/valuation/FairValueLine.tsx`, `lib/i18n/messages/{en,ko}.ts`, `tests/api/test_fair_value.py`, `tests/e2e/{valuation,corporate-one-screen}.spec.ts`, `tests/e2e/helpers/{fairValueMock,corporatePageMock}.ts`. Plan: `docs/superpowers/specs/2026-11-01-fair-value-refusal-outlier-plan.md` §11.
Prevention: a per-share value is only a price when it is positive. Any new surface that prints a model's value per share checks the sign first, as `corporate_dcf` already does with `non_positive_fcff`.

## 2026-11-02: Simulation Lab valuation showed a dollar quote as rounded won ($187.42 read "187원")

Date: 2026-11-02 (owner report 2026-11-01: the valuation tab's current price "is in won and hard to calculate with").
Command: `npx playwright test tests/e2e/monte-carlo-model.spec.ts -g "valuation engine"` before the fix: price 187.42 came back as `current_price` 187; price 10 with EPS 0.50 gave a fair value of 5 instead of 9.55.
Failure: the price lookup (`/api/v1/stock/{ticker}/price`) returns the ticker's own quote, which is dollars for every ticker in the universe. `page.tsx` stored `Math.round(data.price)`, every summary figure was `toFixed(0)`, and the tab labelled all of it 원 / KRW. A $187.42 quote read "187원". Separately, `valuation-core.ts` floored EPS at 1, a guard sized for won (EPS 3,500): in dollars it rewrote the P/E of every stock with EPS under $1 (price 10, EPS 0.50 ran at P/E 10, not 20).
Root cause: the tab was built for a won-denominated example (`KRW-STOCK`, 50,000 / 3,500) and kept won formatting and won-sized guards after the lookup started filling in USD quotes.
Fix: the valuation tab is dollars (owner, 2026-11-01; supersedes D8 for this tab): `lib/usdFormat.ts` (`usd`, `formatUsdRange`, two decimals), cents kept in the lookup and in every summary and histogram figure, EPS floor 0.01, dollar defaults (SAMPLE, 50.00 / 3.50, same P/E 14.3), USD input suffix. `krw()` and `formatKrwRange()` had no other caller and were removed with their tests. Path, Distribution and Risk stay in won. Mutations shown to fail: lookup `Math.round(price)`, EPS floor 1, and the zero-sign check in `usd`.
Files changed: `apps/web/app/monte-carlo/lib/usdFormat.ts` (new), `lib/valuation-core.ts`, `lib/krwFormat.ts`, `components/CorporateValuationSection.tsx`, `page.tsx`, `lib/i18n/messages/{en,ko}.ts`, `tests/e2e/monte-carlo-{model,one-screen,motion}.spec.ts`, `tests/e2e/simulation-lab-price-autofill.spec.ts` (default 50000 → 50). Spec: `docs/superpowers/specs/2026-11-01-mc-valuation-usd-design.md`.
Prevention: a figure's unit is decided by where the number comes from, not by the example it was first built with. A guard constant (a floor, a min, a step) is sized for its unit; changing the unit means re-reading every constant in the path.

## 2026-11-01: no events on any chart on the second PC (a lazily imported package was never installed)

Date: 2026-11-01 (owner report: events such as rate decisions and the Iran strikes showed on one PC only, and turning the categories on did nothing).
Command: an in-process `GET /api/v1/market/events` on a copy of the database: 200 with 104 events under the `moneyview` conda env, 500 under an env without `exchange_calendars`.
Failure: the second PC's environment predated `exchange_calendars>=4.13` in pyproject.toml. The event rules import it lazily, so the API started and every `/market/events` request failed; no event drew on any chart, whatever the category toggles said. The launcher's preflight imported only uvicorn, fastapi, httpx, pydantic and `apps.api.main`, so it reported the environment complete and never ran its auto-install.
Root cause: a dependency check that tested the startup imports, not the declared dependencies.
Fix: `scripts/check_backend_deps.py` checks the Python version, imports the API, and verifies every package in `[project].dependencies` is installed, raising "No module named ..." (which the launcher's auto-install acts on). `start_local.ps1` runs it from the repository root for both its checks. Verified: passes in the `moneyview` env; a missing package yields the message the auto-install matches; `start_local.ps1 -CheckOnly` passes from another directory. The second PC needs `uv pip install -e ".[dev]"` (or the launcher's next start) once.
Files changed: `scripts/check_backend_deps.py`, `scripts/start_local.ps1`.
Prevention: the preflight follows pyproject.toml, so a newly declared dependency is checked without editing the launcher. Also found: the "18 environment failures" reported for months by full pytest runs (market events, event rules, regime, records-sync routes) were the same missing package in the base Python 3.11 used to run them; all 90 pass under the `moneyview` env.

## 2026-10-26: a Playwright run pointed the owner's running app at the dead e2e API port

Date: 2026-10-26 (found while inspecting /alerts in a fresh browser: "System Boot Failure").
Command: `curl http://localhost:3000/api/runtime/backend-port` returned `{"port":8110}` while the real API was healthy on :8000.
Failure: a Playwright run started while the owner's MoneyView was running (it then failed: "Another next dev server is already running") had already rewritten `data/cache/moneyview_port.json` to 8110. Any fresh page load of the running app looked for the API on :8110 and showed "System Boot Failure" after 30 s.
Root cause: `tests/e2e/start-playwright-api.ps1` wrote the e2e port into the same port file the launcher writes for the real app, and never restored it.
Fix: the harness no longer writes the file; `start-playwright-web.ps1` sets `API_BASE_URL_INTERNAL` (SSR) beside `NEXT_PUBLIC_API_BASE_URL` (client), so the e2e web server never consults it. The file was restored to 8000 by hand.
Files changed: `apps/web/tests/e2e/start-playwright-api.ps1`, `apps/web/tests/e2e/start-playwright-web.ps1`.
Prevention: test harnesses must not write files the running app reads. No automated test: the failure needs the owner's app and a Playwright run at once.

## 2026-10-26: the /alerts report panel scrolled sideways and cut off the left of every section

Date: 2026-10-26 (owner report with screenshot).
Command: in the browser, `records-report` had scrollWidth 1317 against clientWidth 491 on `/alerts/risk/22`.
Failure: the report panel could scroll horizontally by 826 px; once scrolled, the heading, chart and tables all lost their left part, with empty space on the right.
Root cause: `ReportTable` wraps each table in `overflow-x-auto`, but the wrapper was not positioned. DeltaBadge's sr-only text is `position:absolute`, so its containing block was the `relative` report panel; the wrapper's overflow did not clip those spans, and their static positions across the 1432 px theme table widened the panel's scrollable area.
Fix: the wrapper is `relative overflow-x-auto`. Measured live after the change: scrollWidth 491 = clientWidth.
Files changed: `apps/web/components/risk/RecordReport.tsx`, `apps/web/tests/e2e/risk-reports.spec.ts`.
Prevention: `a wide report table scrolls inside itself, not the whole report panel` asserts scrollWidth <= clientWidth. Any overflow wrapper that holds sr-only or other absolute children needs to be positioned.

## 2026-10-26: the /alerts records page showed no records (movers range over the cap)

Date: 2026-10-26 (owner report: "현재 위험신호 기록이 보여지지 않는데?").
Command: `curl "http://127.0.0.1:8000/api/v1/risk/movers?from=2016-01-04"` returned 422 `{"detail":"range_too_long"}`; the API log showed the page repeating that request.
Failure: `/alerts` showed its load-error state instead of the records table. The page loads alerts, surge events and movers together and shows nothing if any of the three fails; movers always failed.
Root cause: the page asks for every movers day since 2016-01-04, and `MOVERS_MAX_DAYS` was 2600. Spec 2026-10-20 §4 estimated the range as "at most 2,600 trading days", but it already held 2714 evaluated days (2016-01-04 to 2026-10-19). Before the backfill completed only live days were visible, so the request fit; once backfill rows became visible it was over the cap. Mocked e2e data never reached the cap.
Fix: `MOVERS_MAX_DAYS = 5200` in `apps/api/routes/risk.py` (about 2016 to 2036). A running app needs a restart to pick it up.
Files changed: `apps/api/routes/risk.py`, `tests/api/risk/test_routes.py`.
Prevention: `test_movers_cap_covers_the_records_page_range_for_five_more_years` counts weekdays from 2016-01-04 to five years ahead and fails if the cap is below it (mutation: cap back to 2600 fails it); `test_movers_range_limit` now reads the constant. A size cap set from an estimate needs a test against the real range, not the estimate.

## 2026-10-26: market indices stopped refreshing while the watchlist bars kept advancing

Date: 2026-10-26 (detail follow-ups; found while checking why the why-it-moved card's S&P 500 read "—").
Command: read-only query on `data/processed/moneyview.db`: `SELECT ticker, MAX(date) FROM indices GROUP BY ticker`.
Failure: every row in `indices` (^GSPC, ^DJI, ^IXIC, ^KS200, ^VIX, GC=F, CL=F, NG=F, KRW=X, BTC-USD) ended on 2026-09-29, while `stocks` ran to 2026-10-19. ^TNX and SOXX, added to the overview on 2026-10-17, had never been stored. No error was raised anywhere: the detail card showed market "—" for every recent day, and the overview served three-week-old closes until someone opened "/".
Root cause: indices were refreshed only on read (`MarketDataService.get_stock_ohlcv` when "/" loads). The `index_bars` data class was declared in `acquisition/registry.py` but nothing scheduled it; the hourly risk cycle swept `equity_bars` for the watchlist and benchmarks only. Same class as the 2026-09-29 news stall: a data class whose only trigger is a page visit.
Fix: `sweep_indices` in `apps/api/services/risk/sweep.py` acquires every `MARKET_INDICES` ticker as `index_bars`, and `risk/schedule.run_once` runs it after the bar sweep in its own try. The first cycle on an existing DB backfills each index once (14 paced requests), then deltas.
Files changed: `apps/api/services/risk/sweep.py`, `apps/api/services/risk/schedule.py`, `tests/api/risk/test_sweep.py`, `tests/api/risk/test_schedule.py`.
Prevention: `test_index_sweep_refreshes_every_market_index_into_indices` (catches the sweep recording `equity_bars` or covering a subset) and `test_run_once_order` (catches the step dropped from the cycle), each mutation-checked. A data class declared in the registry needs a scheduled trigger, not only a page.

## 2026-10-25: risk/news sweep state and acquisition_state misreported after a block

Date: 2026-10-25 (news history final fix wave; found by the whole-branch review with scratch scripts).
Command: `python -m pytest tests/api/risk/test_news.py tests/api/acquisition/test_runner.py tests/api/test_news_pacing.py tests/api/news_feed/test_daily.py -q`.
Failure: three false states. (a) An alert-ticker sweep (`sweep_news(include_topics=False)`) wrote `news_swept_at` and `news_last_sweep_failed`, so it moved the macro 12 h timer and could clear the macro failure flag. (b) A Google block during a macro sweep left `news_last_sweep_failed` unchanged, so the alert card's `feed_failed` note missed the block. (c) `acquire_point_in_time` recorded a pacer refusal (block or daily cap, nothing sent) as a FAILED check with `last_checked_at=now`: the tile read "no recent news, last checked HH:MM" and the ticker was skipped as fresh for the hour. The daily sweep's `_forget_blocked_check` undid (c) by rewinding the check time, which also rewound an English success when only the Korean feed was blocked.
Root cause: the sweep wrote macro-only state on every path, and its block branch returned before any state write; the runner treated every fetch exception as an ask.
Fix: 1f9a59c. Only a topics sweep writes the two keys, and a blocked topics sweep sets the flag to "1". New `ProviderRefused` (`apps/api/services/acquisition/errors.py`), base of `NewsBlocked` and `NewsStopped`: the runner records nothing for it and re-raises; `acquire_news_batch` and the daily sweep catch the block around the call; `_forget_blocked_check` deleted.
Files changed: `apps/api/services/risk/news.py`, `apps/api/services/acquisition/errors.py`, `apps/api/services/acquisition/runner.py`, `apps/api/services/news_feed/pacer.py`, `apps/api/services/news_feed/daily.py`, `apps/api/routes/news.py`, tests.
Prevention: tests `test_ticker_only_sweep_leaves_macro_state_alone`, `test_blocked_macro_sweep_sets_the_failure_flag`, `test_a_refused_fetch_records_no_check_and_reaches_the_caller`, `test_blocked_ticker_is_asked_again_once_the_block_lifts`, `test_korean_block_keeps_the_english_check`, each mutation-checked. A state record means "asked"; a refusal before sending must not write one.

## 2026-10-25: the daily news sweep stamped every ticker with the pass start time

Date: 2026-10-25 (news history final fix wave; found by the whole-branch review).
Command: `python -m pytest tests/api/news_feed/test_daily.py -q`.
Failure: `run_daily_sweep(now)` passed the pass start `now` to every `acquire_point_in_time`, so a ticker fetched three hours into the pass got `last_checked_at` three hours early, and Refresh fetched it again right after the sweep (breaks N-D13, the hour of skipping after a sweep).
Root cause: one timestamp used for two jobs: the session day (correctly fixed at pass start) and each ticker's check time.
Fix: 1f9a59c. `run_daily_sweep(now, *, watchlist=None, clock=None)`; the session day stays `session_day(now)`, each ticker is acquired with `now=clock()` (default `datetime.now(UTC)`).
Files changed: `apps/api/services/news_feed/daily.py`, `tests/api/news_feed/test_daily.py`.
Prevention: `test_each_ticker_is_stamped_with_its_own_fetch_time` (mutation `now=clock()` -> `now=now` fails it). A loop that runs for hours needs a clock, not a captured `now`.

## 2026-10-25: alert tickers queued while the queue drained were lost

Date: 2026-10-25 (news history final fix wave; found by the whole-branch review with a scratch script).
Command: `python -m pytest tests/api/news_feed/test_daily.py -q`.
Failure: `drain_alert_queue` read the queue once, swept for minutes, then wrote back what was left of its stale copy (or deleted the key). A ticker the risk cycle queued during the sweep vanished, so its news was never fetched for the alert.
Root cause: an unguarded read-modify-write spanning a long sweep, with a second writer (`queue_alert_tickers`) in another thread.
Fix: 1f9a59c. The drain re-reads the queue at the end and removes only the tickers it attempted; both read-modify-writes run under one module `threading.Lock` (not held during the sweep).
Files changed: `apps/api/services/news_feed/daily.py`, `tests/api/news_feed/test_daily.py`.
Prevention: `test_ticker_queued_while_the_queue_drains_survives` and `test_concurrent_enqueues_are_not_lost`, both mutation-checked.

## 2026-10-25: an interactive news request waited out a bulk request's 20-60 s gap

Date: 2026-10-25 (news history final fix wave; found by the whole-branch review in a scaled timing run, where a 4-ticker refresh took about 8x longer).
Command: `python -m pytest tests/api/news_feed/test_pacer.py -q`.
Failure: `Pacer.request` took the send slot (`_busy=True`) before `_send`, and `_send` slept the whole bulk gap holding it. An interactive request arriving mid-gap waited the rest of the gap, and between two interactive requests of one batch a woken bulk thread took the slot and slept a full gap again. Spec 5.3 says an interactive request goes before waiting bulk requests and waits only its own 3-8 s gap.
Root cause: the gap wait was inside the critical section, so priority was only decided before the wait, never during it.
Fix: 1f9a59c. The slot is held only for the fetch. A request waits for its gap on the condition in a loop that re-checks STOP, the block/cap, the slot, interactive priority (a bulk request yields while an interactive one waits) and the gap from `news_last_request_at`. The same change adds `pacer.STOP`: the lifespan sets it on shutdown and any waiting request ends with `NewsStopped`, which the runner, sweeps and loop pass through without marking anything.
Files changed: `apps/api/services/news_feed/pacer.py`, `apps/api/services/news_feed/loop.py`, `apps/api/main.py`, `tests/conftest.py`, tests.
Prevention: `test_interactive_overtakes_a_bulk_request_waiting_its_gap` (real time, shrunk gaps) and `test_stop_flag_wakes_a_request_waiting_its_gap`, mutation-checked. Never sleep while holding a slot that a higher-priority waiter needs.

## 2026-10-25: the news publisher backfill flag broke an exact-key cleanup test, caught only by the full suite

Date: 2026-10-25 (news history Task 6 full gate).
Command: `python -m pytest -q`.
Failure: `tests/api/test_watchlist_cleanup_run.py::test_a_cleanup_deletes_only_the_tickers_deep_history_marker` asserted the exact set of `risk_state` keys and got an extra `news_publisher_backfill_done`. It passes at the branch base.
Root cause: d55c68a's `db.py` migration writes that flag on every fresh DB, and the test compared the whole key set instead of the keys it plants.
Fix: the test discards that one key before comparing; the cleanup behaviour it checks is unchanged.
Files changed: `tests/api/test_watchlist_cleanup_run.py`.
Prevention: a test of "deletes only X" should compare the keys it planted, not the whole table; the per-task affected-test run missed it because no news file imports this test.

## 2026-10-25: stock news stopped at 2026-09-29 (no scheduled stock sweep)

Date: 2026-10-25 (news history spec, N-D1). Cause checked against the real DB (opened read-only) and the git history.
Command: not a command; visible in the data. `acquisition_state` rows for data class `news`: 143, all `ok`, `last_success_at` between 2026-09-29T15:06 and 15:08 UTC (one grid-wide refresh, two minutes). `news` rows with a ticker end at `published_date` 2026-09-29. Newer rows (to 2026-10-20) are all topic or theme rows from the risk sweep.
Failure: stock news stayed at 2026-09-29 with no on-screen sign.
Root cause: stock news was refreshed only when the portfolio grid called `POST /news/acquire` (a person opening the grid), and nothing ever ran it on a schedule. The last grid refresh was 2026-09-29. The hourly `risk_cycle` (6e1b52a, 2026-10-19) swept topic, theme and Korean news and the tickers of new alerts, never the whole watchlist, so it did not restart stock news. This is the news half of the 2026-10-19 "no scheduled sweep" entry below; it was fixed for bars and for risk news but not for the per-stock feed. `routes/news.py` and `risk/schedule.py` have no commit that removed a stock sweep; none ever existed. Not confirmed: why the grid was not refreshed after 2026-09-29 (not opened, or opened and failed). The API log has no 429/503 from Google (its only news failures are test fakes), so a Google block is not the cause.
Fix: f237506 adds `news_feed/loop.py` (started in the app lifespan), which sweeps the whole watchlist daily after 21:00 UTC through the pacer; the risk cycle now only queues alert tickers (`news_feed/daily.py`).
Files changed: `apps/api/services/news_feed/loop.py`, `apps/api/services/news_feed/daily.py`, `apps/api/services/risk/schedule.py`, `apps/api/main.py`.
Prevention: `GET /api/v1/news/status` reports the sweep progress (`daily.done`, `remaining`, `complete`). Check it, not the grid, when asking whether news is current.

## 2026-10-25: the publish time was discarded and the publisher hidden behind source "Google News"

Date: 2026-10-25 (news history spec, N-D3 and N-D4). Defect pre-existing on renewal; fixed on feat/news-history.
Command: not a command; found reading `StockNewsCrawler` while designing past-date search.
Failure: the stored article carried only a date, so a news window could not be ordered by time. Every Google row had `source = "Google News"` and the publisher stayed in the headline as a ` - Publisher` suffix, so the source shown was the aggregator, not the outlet.
Root cause: `StockNewsCrawler._normalize_date` reduced `pubDate` to a date and dropped the time, and the crawler wrote the constant `Google News` as `source` without splitting the title suffix. It also kept 10 of the ~100 items each request returned.
Fix: 4277589 keeps all items, stores `published_at` (NULL for the 07:00/08:00 GMT placeholder times) and the publisher in `source` with the suffix stripped, and routes every Google request through the pacer; d55c68a makes the one-time backfill skip empty parts. Existing rows were backfilled once (flag `news_publisher_backfill_done`).
Files changed: `apps/api/services/news_feed/rss.py`, `apps/api/services/webscrap/Crawler/StockNewsCrawler.py`, `apps/api/services/db.py`, `apps/api/models/schema_parts/news.py`, `apps/api/services/acquisition/store.py`.
Prevention: `tests/api/news_feed/test_rss.py` and `test_migration.py` assert the time, publisher and suffix handling. A field the feed supplies is kept, not reduced at the door.

## 2026-10-25: a missing pubDate was saved as today's date

Date: 2026-10-25 (news history spec, N-D3). Defect pre-existing on renewal; fixed on feat/news-history.
Command: not a command; found reading `StockNewsCrawler._normalize_date`.
Failure: an item whose feed entry had no `pubDate` was stored with today's date, so an undated article appeared as fresh news. Nothing raised.
Root cause: `_normalize_date` filled the current date when the field was empty. `RegulationCrawler` had the same fallback (`entry.published_date or datetime.now()...`).
Fix: 4277589 stores no date for a missing `pubDate` in the stock crawler; d55c68a makes Regulation keep no invented dates. An empty date is shown as undated.
Files changed: `apps/api/services/news_feed/rss.py`, `apps/api/services/webscrap/Crawler/StockNewsCrawler.py`, `apps/api/services/webscrap/Crawler/RegulationCrawler.py`.
Prevention: a parse failure leaves the field empty; it never substitutes a plausible value. `tests/api/test_regulation_crawler.py` and `tests/api/news_feed/test_rss.py` cover the missing-date case.

## 2026-10-25: the /alerts paper sweep read a colour halfway through a transition

Date: 2026-10-25 (full Playwright gate for fix/blocked-storage-followups). It also fails on renewal 6c45855, although it passed in the #76 gate.
Command: `npx playwright test tests/e2e/paper-sweep.spec.ts -g alerts`.
Failure: the test reported `button.inline-flex... color: rgb(90, 90, 88)` and border colours that are not tokens. The values changed between runs (rgb(116, 116, 114) on another run).
Root cause: the "Download CSV" button mounts disabled after `networkidle`, while the dev server is still compiling. It turns enabled once the mocked records load, and `transition-colors` (0.2 s) fades it from `--ink-disabled` to its enabled colours. Reduced motion does not stop `transition-colors`. The sweep sampled computed colours straight after `main` became visible and the fonts were ready, so it read a blended colour. Whether it lost that race depended on compile timing, not on the code.
Fix: before sampling, the sweep now waits for every finite `document.getAnimations()` to settle; infinite animations are skipped. Mutation-checked: an inline `#123456` span on /alerts still fails the sweep.
Files changed: `apps/web/tests/e2e/paper-sweep.spec.ts`.
Prevention: a computed-style test must wait for transitions to finish before it reads colours. `networkidle` says nothing about CSS transitions.

## 2026-10-25: blocked site storage still crashed /portfolio and the /detail workbenches

Date: 2026-10-25 (risk UI ③ follow-up sweep of every storage call site). Defect pre-existing on renewal; fixed on fix/blocked-storage-followups.
Command: a browser with site data blocked, opening `/portfolio` or `/detail/AAPL`.
Failure: `/portfolio` threw an uncaught `SecurityError` and rendered nothing. On `/detail`, the DCF and diagnostics workbenches fell back to their error boundaries ("DCF Diagnostics Error", "Corporate Diagnostics Missing"). The 2026-10-24 locale fix covered only the locale hook, and only "/" had a blocked-storage test.
Root cause: three files kept their own copies of the storage helpers: `app/portfolio/page.tsx`, `components/workbenches/DCFWorkbench.tsx` and `DiagnosticWorkbench.tsx`. Each read helper's catch block called `removeItem` without a guard, so a failed read threw a second time. Every write (`setItem`, including the portfolio date-filter persist effect) had no guard at all. The corporate page's own helpers in `corporateUtils.ts` were already guarded.
Fix: every `removeItem` and `setItem` in those helpers is guarded, matching `corporateUtils.ts`. Added `tests/e2e/blocked-storage.spec.ts`, which throws for every key and every method. Its mutation matrix catches each unguarded read path and the portfolio persist effect, plus the DCF write after a refresh. The diagnostics write and the portfolio calculation cache writes are not driven by the test.
Files changed: `apps/web/app/portfolio/page.tsx`, `apps/web/components/workbenches/DCFWorkbench.tsx`, `apps/web/components/workbenches/DiagnosticWorkbench.tsx`, `apps/web/tests/e2e/blocked-storage.spec.ts`, `apps/web/tests/e2e/helpers/corporatePageMock.ts`.
Prevention: when a storage defect is fixed, grep every `localStorage`/`sessionStorage` call site in `apps/web`, not only the one that crashed. A copied helper carries the same defect wherever it was pasted.

## 2026-10-24: blocked site storage crashed every page through the locale hook

Date: 2026-10-24 (risk UI final whole-branch review, I3). Defect pre-existing on renewal; fixed on feat/risk-ui.
Command: a browser with site data blocked (Chrome or Firefox "block all site data", some private or embedded contexts), opening any page, "/" included.
Failure: the `localStorage` accessor throws `SecurityError`. `useLocale`/`useT` read it during render, so every page threw and rendered nothing. `risk-panel.spec.ts` "auto-open every time when storage throws" passed anyway, because its storage stub let the locale key through ("Other keys (the locale) keep working"). The suite certified a guarantee that a real blocked-storage browser never got.
Root cause: `apps/web/lib/i18n/locale.ts` called `window.localStorage.getItem` in `getSnapshot` and `setItem` in `setLocale` without try/catch.
Fix: 1bc8406. The read falls back to null, so the locale comes from the browser language. A failed write is ignored and the listeners still fire, so the switch holds for the session. The panel spec's stub now throws for every key.
Files changed: `apps/web/lib/i18n/locale.ts`, `apps/web/tests/e2e/risk-panel.spec.ts`.
Prevention: the storage test throws for every key. A stub that exempts a key proves nothing about that key's readers.

## 2026-10-24: a records column label broke the i18n model test, caught only by the full suite

Date: 2026-10-24 (risk UI Task 7 full Playwright run; ruling U6). Introduced by 8fc1fcf on feat/risk-ui.
Command: `npx playwright test` (full suite) in apps/web.
Failure: `i18n-model.spec.ts:23` "every ko leaf and every label half is non-empty" failed on `pastMinus5 English half`. The run showed 796 passed and 1 failed.
Root cause: 8fc1fcf added `LABELS.pastMinus5 = ["기준 −5%", "vs −5%"]`. The English half has U+2212 and `%`, and English label halves must match `/^[A-Za-z0-9 .&/-]+$/`. Task 5 ran only its own specs, so the model test did not run until the full suite did. The test stops at its first failing label, so the fix uncovered two more breaks behind it. `rank1`..`rank5` (8fc1fcf) had the English "#1".."#5", and `#` is not allowed. `rsi` (20954be) had the Korean half "RSI", with no Hangul.
Fix: 1bc8406. `pastMinus5` English is now "Past -5 pct", `rank1`..`rank5` English is "No. 1".."No. 5", and `rsi` Korean is "RSI 지수". The regex is unchanged, since a test is never relaxed. The CSV header expectations in `records-csv-model.spec.ts` and `risk-records.spec.ts` follow these labels.
Files changed: `apps/web/lib/i18n/labels.ts`, `apps/web/tests/e2e/records-csv-model.spec.ts`, `apps/web/tests/e2e/risk-records.spec.ts`.
Prevention: a task that adds or edits a `LABELS` entry runs `i18n-model.spec.ts` with its own specs.

## 2026-10-19: an unsettled bar for today marks today covered, so the settled bar is never fetched

Date: 2026-10-19 (risk-engine final whole-branch review). Defect pre-existing on renewal; found by the final review, fixed on feat/risk-engine.
Command: a read-only probe calling `acquire("equity_bars", ...)` at 2026-10-16 15:00Z with a fetcher returning a priced 2026-10-15 bar and a NaN 2026-10-16 bar, then `plan_range` for 2026-10-17.
Failure: `covered_to` became 2026-10-16 although `stocks` held no row for that day. The next delta started at 2026-10-17, so the settled 2026-10-16 bar was never requested. A priced intraday bar for today was saved and counted the same way, freezing an intraday price as the close. No error was raised.
Root cause: `acquisition/runner.py` `acquire` computed `covered_to = max(row.date for row in rows)` over every fetched row. `_save_ohlcv_rows` drops rows with a NaN close, and nothing dropped a bar dated D before D+1 00:00 UTC (the settle time behind `_DAILY_UTC` in the registry).
Fix: eed9360. `acquire` now keeps only priced bars dated before `now`'s date, before saving and before computing coverage. When none remain it records the check as EMPTY without advancing coverage, as the empty path already did.
Files changed: `apps/api/services/acquisition/runner.py`, `tests/api/acquisition/test_runner.py`.
Prevention: the runner tests pin that a NaN bar for today is re-asked by the next delta, that a priced bar for today is not saved before it settles, that a NaN bar for a settled day is not counted, and that a fetch with only today's bar leaves coverage where it was.

## 2026-10-19: market proxy tickers enrolled for cache deletion by the watchlist cleanup

Date: 2026-10-19 (risk-engine plan, Task 1). Found 2026-10-18; defect pre-existing on renewal, fixed in 6d09195.
Command: not recorded (found by reading `cleanup_pending` and `_REFERENCE_QUERIES`, not from a failing command).
Failure: the market-overview proxy tickers stored in `stocks` (BOTZ, SKYY, XLE, ITA, CIBR, ICLN and the spread pairs) were enrolled in `cleanup_pending` on 2026-10-18 08:05Z. Their `stocks`, `news`, `corporate_quote_facts` and `acquisition_state` rows would have been deleted 30 days later and refetched on the next overview request, repeatedly. The benchmarks the risk engine adds (^SOX, RSP, SPY) take the same path. No error was raised.
Root cause: `watchlist_cleanup.py` `_REFERENCE_QUERIES` counted only watchlist, holdings, cases and the like as references. A ticker that only the market overview reads looked like an unreferenced cache entry.
Fix: 6d09195 counts the SPREAD_PAIRS tickers and the risk benchmarks as referenced. TSL, 143860.KS and ^KS11 are not referenced by any code path and are still cleaned after the grace period (owner to confirm).
Files changed: `apps/api/services/watchlist_cleanup.py`, `apps/api/services/risk/constants.py`, `tests/api/test_watchlist_cleanup_references.py`.
Prevention: `tests/api/test_watchlist_cleanup_references.py` pins that these tickers are never enrolled. Any new ticker class stored in `stocks` that is not on the watchlist must be added to the reference queries.

## 2026-10-19: daily bars and news stall after the watchlist's last refresh (no scheduled sweep)

Date: 2026-10-19 (risk-engine plan, Task 1).
Command: not recorded (found while planning the risk engine; the stall was visible in the data, not from a command).
Failure: daily bars for existing watchlist tickers and all news stopped at 2026-09-29 with no on-screen staleness signal.
Root cause: no scheduled sweep exists. Bars refresh only when a screen reads the ticker, and news only on a detail click. `acquisition/runner.py` `schedule_acquisition` says the registry warmer "arrives with the later phases".
Fix: 6e7c23f adds `sweep_bars` (with ad272a4 and 2a8f365 following up), 4a25d05 adds `sweep_news`, and 6e1b52a calls both from the hourly `risk_cycle` started in the app lifespan.
Files changed: `apps/api/services/risk/sweep.py`, `apps/api/services/risk/news.py`, `apps/api/services/risk/schedule.py`, `apps/api/main.py`.
Prevention: `risk_daily.bars_coverage` and `/latest.data` expose coverage.

## 2026-10-18: Monte Carlo charts overflow their frames at 390 on every tab (feat/monte-carlo-one-screen)

Date: 2026-10-18 (final-review capture of the Monte Carlo one-screen branch). Introduced on this branch, fixed in 3585d30.
Command: `DESIGN_CAPTURE=monte-carlo-one-screen npx playwright test design-capture monte-carlo-one-screen`, viewing `monte-carlo-*-after-390.png`.
Failure: at 390x844 after a run, each chart drew past its frame over the next card on all five tabs. The "no page scroll" test passed because the page itself did not scroll.
Root cause: below lg the result column is the scroll container, but the ScanReveal host and body and the chart sections stayed `min-h-0 flex-1`, so they shrank to the leftover height while each chart kept its `min-height`.
Fix: 3585d30 makes the shrink lg-only (`lg:min-h-0 lg:flex-1`) so each card takes its content height below lg. The 1280x720 layout is unchanged.
Files changed: `apps/web/app/monte-carlo/components/{PathSimulation,Risk,ReturnDistribution,CorporateValuation,CorrelationModel}Section.tsx`, `apps/web/tests/e2e/monte-carlo-one-screen.spec.ts`.
Prevention: the 390 "after a run" case now asserts each chart surface's bottom is inside its frame; it failed on all five tabs before the fix and on the path tab when the path classes were reverted.

## 2026-10-18: efficient frontier axes and tooltip mis-format (CorrelationModelSection, pre-existing on renewal)

Date: 2026-10-18 (final review of the Monte Carlo one-screen branch). Pre-existing on renewal, fixed in 3585d30.
Command: not recorded (found by reading the capture and the code).
Failure: the frontier ticks read "6%, 7.5%, 9.00%, 10.500%" (decimals growing along the axis), and the tooltip showed risk and return as raw numbers such as `5.0000` with no percent sign. No error was raised.
Root cause: `tickFormatter={fmtPctTick}` received recharts' `(value, index)`, so the tick index became `decimals`. The tooltip compared `name === "risk" || name === "return"`, but the axes carry translated names, so that branch never ran.
Fix: 3585d30 uses `(v) => fmtPctTick(Number(v), 1)` and branches on `item.dataKey`.
Files changed: `apps/web/app/monte-carlo/components/CorrelationModelSection.tsx`, `apps/web/tests/e2e/monte-carlo-one-screen.spec.ts`.
Prevention: two tests pin one decimal format on both axes and a percent sign for risk and return in the tooltip; each failed when its old code was restored.

## 2026-10-15: dev performance headers and the saved label read data keys in English (i18n-model, f1ce93e)

Date: 2026-10-15 (final review of the design-system branch, M9). The defect is in f1ce93e; d35a1f4 fixed it.
Command: not recorded (reported in the final review of the design-system branch). No test covered those labels.
Failure: the English headers of the dev performance tables read `total_ms`, `self_ms`, `db_ms`, and the saved-estimate label read `saved (est)`. The Korean side was correct, so a Korean reader saw nothing wrong.
Root cause: f1ce93e's `LABELS` entries (`totalMs`, `selfMs`, `dbMs`, `saved`) used the API's data keys as their English text. The i18n catalog's second column is the English label, and the model passed the key through.
Fix: d35a1f4 sets the English labels to "Total ms", "Self ms", "DB ms" and "Est. saved". The data keys are unchanged, so the figures and their sources are the same.
Files changed: `apps/web/lib/i18n/labels.ts`.
Prevention: none automated yet. A test that pins the English column of `LABELS` to a readable label would catch a key-style value; it is a follow-up in `guideline/sop/todo.md`.

## 2026-10-15: detail-page down-day candles (Task 13 recurrence of the 2026-10-14 market defect); prevention: TVChart's up colour no longer falls back to the accent

Date: 2026-10-15 (final review of the design-system branch, I1 of the final-fix round).
Command: `cd apps/web && npx playwright test tests/e2e/tvchart-up-colour.spec.ts --workers=1` (run with `candleUpColour` mutated back to `upColor ?? colorAccent`: the first test fails with `"var(--down)"` received for `"var(--up)"`).
Failure: a chart that passed `colorAccent="var(--down)"` and no `upColor` painted its up candles and wicks in `--down`. The detail chart hit this on a down day (Task 13) before `detailChartColours` began passing `upColor`; the market chart had the same defect on 2026-10-14. No test caught it, and the mismatch was only visible on screen.
Root cause: `TVChart` computed the up colour as `upColor ?? colorAccent`. The accent is the day's line colour, so on a down day it became the up candle colour too.
Fix: the up colour is its own value, `candleUpColour` in `apps/web/lib/candleColours.ts`, which returns `upColor ?? "var(--up)"`. `colorAccent` now colours the line and the volume fallback only. Callers that pass `upColor` (market, detail, portfolio StockDetailModal) render as before. `SpreadsSection` and `OHLCVChartCard` callers that pass no `upColor` now get `--up` where they used to get `colorAccent`, which was `--up` on every path they take.
Files changed: `apps/web/lib/candleColours.ts` (new), `apps/web/components/charts/TVChart.tsx`, `apps/web/tests/e2e/tvchart-up-colour.spec.ts` (new).
Prevention: `tvchart-up-colour.spec.ts` pins the up colour under an accent of `--down`. The colour choice lives in a pure function so the test does not need a page. Any new chart prop that sets a series colour needs its own default, not a fallback to the accent.

## 2026-10-15: after a ticker switch the verdict, strip, company-line price and full report showed the previous ticker's DCF

Date: 2026-10-15 (final review of the corporate one-screen plan). The defect predates this branch: the old tile at a3ec630 read the same page state.
Command: `cd apps/web && npx playwright test tests/e2e/corporate-one-screen.spec.ts -g "a ticker switch" --workers=2`
Failure: after Refresh DCF on AAPL, a switch to MSFT through Company Search left the verdict block on `data-state="valued"` with AAPL's intrinsic value, the strip showed AAPL's DCF, and the company line read "Microsoft · ... · $210.4". Selecting MSFT from a comparison row opened the Intrinsic DCF modal headed "MSFT" with AAPL's $240.5, and its Raw data tab reported "Full report loaded for AAPL (mockdcf001)".
Root cause: `dcfStreamResult` is page state with no ticker scope. `selectTicker` changes `assumptions` but does not clear the stream result, so `dcfDisplayData` (`dcfStreamResult ?? cache for the ticker`) kept AAPL's result. The verdict, the strip, the company-line price and the modal all read `dcfData`. `dcfFullReport` had the same gap, and Load Full Report posted the previously requested snapshot, which was AAPL's.
Fix: the stream result and the full report are used only when their own `ticker` equals the current ticker (`sourceDataTicker`). Otherwise the page falls back to the cache for the current ticker, or to null. Load Full Report posts the current ticker's snapshot.
Files changed: `apps/web/app/corporate/page.tsx`, `apps/web/tests/e2e/corporate-one-screen.spec.ts` (`a ticker switch`).
Prevention: every per-ticker DCF value shown on the page must carry its ticker and be gated by the current one. The `a ticker switch` tests read the verdict, the strip, the company line and the Raw data full-report status after both a search switch and a comparison-row switch. A new page state that holds a per-ticker result needs the same gate.

## 2026-10-15: DCF and sensitivity sent inputs up to 250 ms old after hydration, a slider move or a ticker switch

Date: 2026-10-15 (Task 11 fix round 1 of the corporate one-screen plan, before commit).
Command: `cd apps/web && npx playwright test tests/e2e/corporate-one-screen.spec.ts -g "uses the inputs on screen" --workers=2`
Failure: with the AAPL metrics response held and then released with esg_penalty 41, fcff 150 and reinvestment 60 (the seed was 32, 109 and 44), the assumption table showed 41.0 and 60.0%, but Refresh DCF sent esg_penalty 32, fcff 109 and reinvestment 44 in its stream request, and the sensitivity tab's Calculate sent the same old values. The test freezes the clock after boot, so only a read of the inputs at click time can reach a request; the old values came from the debounced copy. A Refresh made within 250 ms of a hydration, a slider edit or a ticker switch sent the previous inputs, and after a ticker switch the previous ticker.
Root cause: `activeDcfSnapshot` was built from `useDebounce(assumptions, 250)`. The debounce is from 25e9e33 (2026-04-08). Since 114231f (2026-04-21) that snapshot is the one Refresh DCF sends and the sensitivity tab receives. `assumptions` changes at once when metrics hydrate (`fromApiMetrics`), when a slider moves and when the ticker changes, but the snapshot kept the old values for up to 250 ms. The stale-DCF check compared against the same debounced copy, so it did not flag the gap either. The debounced copy is still right for the metrics save; only the DCF snapshot used it wrongly.
Fix: `snapshotOf(assumptions)` in `corporateUtils.ts` is the one mapping from assumptions to DCF inputs. The page's snapshot memo, Refresh DCF and the stale check read `assumptions` through it, and the modal receives the same snapshot. The debounce stays for the metrics save. The sensitivity tab's Current row shows a dash while the page's DCF is stale (second commit of the round).
Files changed: `apps/web/app/corporate/corporateUtils.ts`, `apps/web/app/corporate/page.tsx`, `apps/web/tests/e2e/helpers/corporatePageMock.ts` (`holdAaplMetrics`, `aaplMetricsPatch` options), `apps/web/tests/e2e/corporate-one-screen.spec.ts` (two hydration tests), `apps/web/tests/e2e/corporate-model.spec.ts` (`snapshotOf` unit test).
Prevention: the hydration tests hold the metrics response, release it with values that differ from the seed, and pause the clock before the release, so any read through the debounce fails them. The sensitivity twin covers the other consumer of the snapshot. The `snapshotOf` unit test pins the mapping field by field, so a dropped field fails it. Any new consumer of the DCF inputs must read `snapshotOf(assumptions)`, not a debounced or cached copy.

## 2026-10-14: lower tab bar widened the corporate page to 456 px at 375-390 px

Date: 2026-10-14 (Task 6 of the corporate one-screen plan, before commit).
Command: `cd apps/web && npx playwright test tests/e2e/corporate-viewport.spec.ts tests/e2e/high-risk-render-regression.spec.ts tests/e2e/responsive-accessibility.spec.ts --workers=2`
Failure: three overflow checks failed at 375 and 390 px (`scrollWidth` 416 to 423 against a 375 or 390 viewport). The page's `main` was 456 px wide on every lower tab, including Core Diagnostics, which was the first tab to fail.
Root cause: the tab strip (`Tabs`, a `flex` row with `overflow-x-auto`) has a min-content width equal to its three labels laid out in one row, about 392 px. A block's intrinsic width includes its children's min-content contribution, and `overflow-x-auto` does not remove that contribution, so the strip widened `main`. Task 5's grid arrangement had hidden this. The comparison table inside the `max-h-80 overflow-y-auto` wrapper had the same effect once a table was loaded.
Fix: `[contain:inline-size]` on the tab strip (`CorporateLowerTabs.tsx`) and on the comparison scroll wrapper (`TargetStockComparisonSection.tsx`). Containment makes the strip's intrinsic inline size zero, so it takes the container width and scrolls its labels inside itself. With the fix, `main` is 390 px wide and the strip has `scrollWidth` 392 with `clientWidth` 326.
Files changed: `apps/web/app/corporate/components/CorporateLowerTabs.tsx`, `apps/web/app/corporate/components/TargetStockComparisonSection.tsx`.
Prevention: the 375 and 390 px overflow specs run on every lower tab (`corporate-viewport`, `high-risk-render-regression`, `responsive-accessibility`). Root fix for the shell: `components/ui/AppShell.tsx` gives the shell root and `main` `w-full min-w-0`, because `body` is a centred flex row and a content-sized shell let any child's min-content widen the whole page. Any new block that contains a `flex` row with `overflow-x-auto`, or a table in a scroll wrapper, needs `[contain:inline-size]` or `min-w-0` plus a width constraint above it, and a 390 px check on the tab it sits in.

## 2026-10-14: corporate first screen overflowed a 390 px viewport after the dense state

Date: 2026-10-14 (Task 5 of the corporate one-screen plan, before commit).
Command: `npx playwright test --workers=2` (full suite), first run with the new first screen.
Failure: `high-risk-render-regression.spec.ts:118` ("corporate diagnostics and comparison chart panels stay rendered after dense state changes") failed. At 390 px after Refresh DCF and a custom comparison, `document.documentElement.scrollWidth` was 740 px and the page was about 1089 px wide. The change had moved the diagnostics and comparison sections out of their grid into a block stack. A second attempt, a single-column grid wrapper, made `corporate-viewport.spec.ts:23` and `responsive-accessibility.spec.ts:79` fail (diagnostics panels 34 px wide).
Root cause: `body` is a flex row with `justify-center`, so the app shell takes its min-content width. A block child contributes its full min-content width (the comparison table and the 983 px recharts wrapper), while a grid whose tracks are `minmax(0, 1fr)` does not. The lower stack had lost the grid that protected it. A single-column grid wrapper was not enough: `TargetStockComparisonSection` carries `col-span-6`, which created implicit columns.
Fix: restored the HEAD arrangement of the lower stack, `<section className="grid grid-cols-1 gap-4 xl:grid-cols-6">` with a `div.space-y-4 xl:col-span-4` around `CorporateDiagnosticsSection` and `TargetStockComparisonSection` as the direct child. The three affected specs and the full suite then passed (396 passed, 8 skipped).
Files changed: apps/web/app/corporate/page.tsx.
Prevention: moving a section out of a grid into a block stack changes min-content propagation, and fixed-width charts or wide tables then widen the whole page. After any layout move on a page with charts, check the 390 px spec (`high-risk-render-regression.spec.ts`) after a dense state, not only the initial render.

## 2026-10-14: market overview candles took the day's direction colour for every up candle

Date: 2026-10-14
Command: `npx playwright test tests/e2e/candle-direction.spec.ts` (new test, DS Task 9 fix round 1)
Failure: in the S&P 500 detail dialog on `/`, up candles were painted in the colour of that day's index change. On a down day every up candle was blue, so up and down candles could not be told apart. The new two-sided test counted 0 up-coloured pixels.
Root cause: `components/market/MarketOverviewClient.tsx` passed `colorAccent={chartColor}` (the day-change sign colour, meant for line series) and no `upColor`; `TVChart` falls back to `colorAccent` for the up-candle colour. Present since 5fdd826 (2026-04-17). `candle-colour.spec.ts` only asserted `up + down > 50` and its fixture has no down bars, so neither a swap nor this could fail it.
Fix: `upColor="var(--up)"` passed explicitly (efec33b). New `tests/e2e/candle-direction.spec.ts` with a mixed up/down series asserts up > 50 and down > 50 separately; reverting the fix makes it fail (up received 0), checked by the controller.
Files changed: apps/web/components/market/MarketOverviewClient.tsx, apps/web/tests/e2e/candle-direction.spec.ts
Prevention: a colour test must use data that exercises every colour it claims to check, and count each colour separately; a sum of two colours cannot detect one replacing the other.

## 2026-10-13: chart hover cursor filled with an undefined variable

Date: 2026-10-13
Command: `npm run design:baseline` (unknownVar check, Task 3 of the design-system plan)
Failure: `lib/chartConfig.ts` gave the Recharts tooltip cursor `fill: "var(--bg-muted)"`. No
`--bg-muted` was ever defined, so the fill was invalid at computed-value time and the cursor
fell back to whatever the SVG inherited. No error, no warning.
Root cause: a token name typed from memory; nothing compared `var(--x)` references with the
defined set.
Fix: `var(--surface-muted)`, the muted ground the cursor was meant to use.
Files changed: apps/web/lib/chartConfig.ts, apps/web/eslint-rules/no-raw-design-values.mjs
Prevention: the lint rule's `unknownVar` check reports any `var(--x)` that
app/tokens.generated.css does not define (Task 14 makes it an error).

## 2026-09-29: a 404 on the backend-port lookup failed the whole boot

Date: 2026-09-29
Command: `run MoneyView` (scripts/start_local.ps1 -> `next dev --port 3000`)
Failure: every GET /api/runtime/backend-port returned 404 (about 40 ms of application code, i.e. Next's
not-found render, so the route was absent from that server's route table). AppProvider treated a failed
lookup as fatal, retried for 30 s and showed "System Boot Failure" -- while the API was up and serving
on :8000, the route's own fallback port.
Root cause: two parts. (1) The route handler has not changed since 2026-04 and serves 200 on every
fresh `next dev` tried (plain, lowercase `c:` path, `/` requested first), so the 404 came from that
server's state -- most likely the Turbopack dev cache in apps/web/.next/dev (last reset 2026-09-12);
its trace was overwritten before it could be read, so this is the likeliest cause, not a proven one.
(2) Boot depended on that one lookup with no fallback, so a transient route glitch became a total outage.
Fix: cleared apps/web/.next/dev (regenerated on the next start). Port resolution moved to
apps/web/lib/backendPortDiscovery.resolveBackendPort: a non-OK, thrown or malformed lookup falls back to
8000 and the health check decides; each retry looks the port up again (commit a64ae1f).
Files changed: apps/web/lib/backendPortDiscovery.ts, apps/web/components/providers/AppProvider.tsx,
apps/web/tests/e2e/backend-port-discovery.spec.ts
Prevention: a boot-path lookup with a known default must fall back to it, not fail; pinned by
backend-port-discovery.spec.ts (the old no-fallback behaviour fails 2 of its tests). If the 404 recurs,
read apps/web/.next/dev/trace before restarting -- a restart rebuilds the cache and destroys the evidence.

## 2026-09-26: the comparison DCF floors FCFF at $1B, inflating value for smaller companies

Date: 2026-09-26
Command: final review of the implied-return-spread branch (fresh reviewer)
Failure: `_dcf_snapshot` (apps/api/services/corporate_comparison.py) values the business on
`base_fcff = max(metrics.fcff, 1.0)`. `metrics.fcff` is in billions, so every company with FCFF
between 0 and $1B is valued as if it earned $1B. Its `dcf_value` and `dcf_implied_return` ("DCF value
vs price") are overstated, by 2x at $0.5B. The new implied return correctly uses the real FCFF, so
in that band the two columns in one row can disagree in sign. Example: fcff 0.5, market EV 12. PV at
WACC is 8.35 on the real path and 16.71 on the floored one, so the gap reads positive while the
implied return reads below WACC.
Root cause: the floor exists so a value is always on screen, and the band it distorts was never
bounded. It predates this branch.
Fix: removed in both valuation paths (metric v4): the comparison DCF (`_dcf_snapshot`) and the
single-ticker DCF (`_build_dcf_outputs`) now value the real FCFF, and a DCF exists only when every
forecast FCFF is positive (`packages/core_finance/dcf.fcff_path_is_admissible`, shared with the
implied return). Otherwise it refuses as non_positive_fcff: row/snapshot `dcf_refusal`, history
average excluded, decision log `figures_unavailable_reason`, 422 on the single-ticker routes, and
"Not valued" content in the UI. Spec docs/superpowers/specs/2026-09-26-dcf-fcff-floor-removal-design.md.
Pinned by `test_a_small_positive_fcff_is_valued_on_its_real_cash_flow` (rejects the restored floor)
and `test_the_dcf_gap_and_the_implied_return_agree_in_sign`.
Files changed: apps/api/models/schema_parts/corporate.py, apps/api/routes/corporate.py, apps/api/services/corporate_comparison.py, apps/api/services/corporate_dcf.py, apps/api/services/corporate_metrics_service.py, apps/api/services/db.py, apps/api/services/investment_decision.py, apps/web/app/corporate/components/CorporateComparisonTable.tsx, apps/web/app/corporate/components/TargetStockComparisonSection.tsx, apps/web/app/corporate/corporateDerivedViews.ts, apps/web/app/corporate/corporateTypes.ts, apps/web/app/corporate/corporateUtils.ts, apps/web/app/corporate/page.tsx, apps/web/app/portfolio/components/SnapshotHistoryModal.tsx, apps/web/app/portfolio/page.tsx, apps/web/app/portfolio/portfolioMetrics.ts, apps/web/components/workbenches/DCFWorkbench.tsx, apps/web/lib/dcfRefusal.ts, apps/web/tests/e2e/corporate-comparison-bridge.spec.ts, apps/web/tests/e2e/fixtures/shared.ts, apps/web/tests/e2e/helpers/corporatePageMock.ts, apps/web/tests/e2e/helpers/portfolioPageMock.ts, apps/web/tests/e2e/refresh-idle-state.spec.ts, apps/web/tests/e2e/snapshot-history-metric-version.spec.ts, packages/core_finance/__init__.py, packages/core_finance/dcf.py, packages/core_finance/expected_return.py, packages/core_finance/refusals.py, packages/shared-types/generated/portfolio.schema.json, packages/shared-types/generated/portfolio.ts, tests/api/test_bulk_dcf_isolation.py, tests/api/test_corporate_comparison.py, tests/api/test_corporate_dcf_bridge.py, tests/api/test_corporate_dcf_streaming.py, tests/api/test_investment_decision_record.py, tests/core_finance/test_dcf_admissibility.py.
Prevention: a placeholder that keeps a number on screen must say so on screen, or refuse; a silent
floor is a value presented as measured.

## 2026-09-26: the comparison "Spread" subtracted an annual rate from a one-off gap

Date: 2026-09-26
Command: `/corporate` comparison table "Spread" column; Portfolio "Expected vs Market"
Failure: `expected_return_spread = dcf_implied_return - market_expected_return`, i.e.
`(value / price - 1) - (rf + ERP)`. The first term has no time dimension; the second is per year.
A stock 9.7% below its DCF value read as a spread of 0 ("in line with the market"). Measured range
about -225.38 (AES) to over 6,550,000. Provenance: `docs/metrics/discount-rates-and-returns.md`'s
`expected_return_spread` entry, "Current state (2026-09-09)", a fresh live pull of 140 rows,
`portfolio_plus_benchmark` universe, real loaders. Price-sensitive: quote it with that date.
Root cause: neither input stated its unit, and "expected return" named both a horizonless gap and
an annual rate.
Fix: replaced by the market-implied return (the IRR at which the comparison DCF equals market EV)
minus WACC, with six ordered refusal codes; metric schema v3. The old column is retired, not read.
Spec docs/superpowers/specs/2026-09-26-implied-return-spread-design.md.
Files changed: apps/api/models/schema_parts/corporate.py, apps/api/services/corporate_comparison.py, apps/api/services/db.py, apps/web/app/corporate/components/CorporateComparisonTable.tsx, apps/web/app/corporate/components/TargetStockComparisonSection.tsx, apps/web/app/corporate/corporateDerivedViews.ts, apps/web/app/corporate/corporateTypes.ts, apps/web/app/corporate/page.tsx, apps/web/app/portfolio/components/SnapshotHistoryModal.tsx, apps/web/app/portfolio/components/StockDetailModal.tsx, apps/web/app/portfolio/page.tsx, apps/web/app/portfolio/portfolioMetrics.ts, apps/web/lib/impliedReturn.ts, apps/web/tests/e2e/corporate-comparison-bridge.spec.ts, apps/web/tests/e2e/fixtures/shared.ts, apps/web/tests/e2e/helpers/corporatePageMock.ts, apps/web/tests/e2e/helpers/portfolioPageMock.ts, apps/web/tests/e2e/portfolio-watchlist.spec.ts, apps/web/tests/e2e/refresh-idle-state.spec.ts, apps/web/tests/e2e/snapshot-history-metric-version.spec.ts, apps/web/tests/types/shared-types-contract.ts, packages/core_finance/__init__.py, packages/core_finance/expected_return.py, packages/shared-types/generated/portfolio.schema.json, packages/shared-types/generated/portfolio.ts, packages/shared-types/portfolio.ts, scripts/export_schema.py, tests/api/test_corporate_comparison.py, tests/core_finance/test_expected_return.py
Prevention: a metric that subtracts two returns states both units in its docs/metrics entry, and
this one is pinned by a sign-invariant test (the implied return beats WACC exactly when the DCF
beats the market) over a grid of inputs.

## 2026-09-18: the event filter's popover was clipped on the ticker detail page

Date: 2026-09-18
Command: Playwright task-C2-C3-C4 verification; `npx playwright test tests/e2e/detail-chart-stability.spec.ts`
Failure: on `/detail/<ticker>`, `EventFilter`'s popover rendered but its "All"/"None"/checkbox row was
unclickable -- Playwright reported the click intercepted by the page's `<main>` element. Caught by
detail-chart-stability.spec.ts once the ticker detail page's chart card started rendering the filter
in place of the old, popover-less toggle.
Root cause: the chart card's wrapping `<div>` in apps/web/app/detail/[ticker]/page.tsx carried
`overflow-hidden`. That never mattered for the old toggle, which had no popover, but it clipped any
absolutely positioned child -- including the filter's popover -- so its buttons were painted nowhere
a pointer could reach them.
Fix: removed `overflow-hidden` from that wrapper (commit 6239f2e).
tests/e2e/high-risk-render-regression.spec.ts still passes 2/2 with the class removed.
Files changed: apps/web/app/detail/[ticker]/page.tsx
Prevention: popovers rendered inside a chart card are now exercised by the event filter specs on all
three surfaces (the spreads section, the market overview modal, and the ticker detail page), so a
clipping ancestor on any of them fails a test instead of only being found by hand.

## 2026-09-14: a grid test asserted the absence of a banner that no longer exists

Date: 2026-09-14
Command: test-spec audit; grep for `grid-fallback-banner` across apps/web/app, components and lib
Failure: portfolio-tile-grid.spec.ts "the grid shows a group, not whatever had a weight" ended with
`expect(getByTestId("grid-fallback-banner")).toHaveCount(0)`. The fallback and its banner were
removed when grid membership moved to `group_name`, so that testid exists nowhere and the check
could never fail.
Root cause: the behaviour was deleted and the assertion about it was kept, reading as a guard.
Fix: replaced with an exact count of the grid's tiles (2, the group's members). Fails with
`Expected: 2, Received: 3` when the grid adds one tile outside the group -- a mutation that leaves
the test's existing REST1-absent check green. Separately removed
tests/api/test_corporate_companies_registry.py, a copy of the same-named test in
test_watchlist_resync.py whose only difference was a weaker `source in {portfolio, watchlist}`.
Files changed: apps/web/tests/e2e/portfolio-tile-grid.spec.ts,
tests/api/test_corporate_companies_registry.py (deleted)
Prevention: when a feature is removed, delete or rewrite the assertions that named it; an absence
check on a selector nothing renders is permanently true.

## 2026-09-14: the price-lookup-on-blur test waited 300ms for a lookup that could come later

Date: 2026-09-14
Command: follow-up to the test-spec audit; simulation-lab-price-autofill.spec.ts re-run against a
lookup triggered 800ms after typing, with no blur
Failure: "simulation lab keeps heavy runs idle on first load and only looks up price after user blur"
stayed green. It asserted zero lookups after a real `waitForTimeout(300)`, so any trigger slower
than that -- a debounced lookup-as-you-type, the obvious wrong implementation -- fired after the
check.
Root cause: an absence asserted after a guessed wait proves only that nothing happened in that
window.
Fix: the page runs on Playwright's fake clock for that stretch. Each "no lookup yet" check follows
`page.clock.runFor(60_000)`, which fires every pending page timer, then the clock resumes before
the blur. Now fails with "a price lookup ran from typing, before the field was left" (received 2).
The sibling corporate "stays idle until refresh" check was run against an auto-refresh 800ms after
load and does catch it, so it was left alone; a trigger delayed well past page load would still
slip by it.
Files changed: apps/web/tests/e2e/simulation-lab-price-autofill.spec.ts
Prevention: for "nothing happens until X", drive the clock past every pending timer instead of
waiting a fixed interval.

## 2026-09-14: a relative-strength test named a guarantee it never checked

Date: 2026-09-14
Command: test-spec audit; mutation run of tests/core_finance/test_relative_strength.py
Failure: `test_the_default_window_is_derived_from_the_module_constant_not_mirrored` asserted only
`DEFAULT_WINDOW_DAYS > 0` and that a dataclass holds a float. It passed with the constant changed
from 90 to 1. Its name promised protection against fixtures mirroring the window; it exercised no
fixture and no window.
Root cause: the test restated guidance from its docstring instead of testing a consequence of it.
Fix: removed it, and added `test_the_route_default_window_is_the_engine_default` to
tests/api/test_market_spreads.py. The default window is stated twice -- `Query(default=90)` on the
route and `window_days=DEFAULT_WINDOW_DAYS` on `build_spreads` -- and the new test fails if either
moves alone: `{90} == {1}` with the constant at 1, `{30} == {90}` with the route default at 30.
Files changed: tests/core_finance/test_relative_strength.py, tests/api/test_market_spreads.py
Prevention: a test whose name states a guarantee must fail when that guarantee is broken; a test
that only touches a constant's sign or type cannot.

## 2026-09-14: four Playwright tests stayed green with the behaviour they guard removed

Date: 2026-09-14
Command: test-spec audit; each test re-run against a source edit that removes what its name promises
Failure: all four passed against the broken implementation.
- portfolio-tile-grid.spec.ts "...never blanks the headlines": passed with `placeholderData` removed
  from the bulk-news query. It counted headlines right after each keystroke, before the 400ms
  debounce issued the new key, so the window where the grid blanks was never sampled.
- simulation-lab-price-autofill.spec.ts "ignores stale lookup responses": passed with BOTH the
  request abort and the stale-response guard removed. OLD was delayed 400ms and the field was
  checked the moment NEW landed -- before OLD could arrive.
- tab-state-persistence.spec.ts "a new session starts clean": passed with tab state moved to
  localStorage. A fresh browser context has empty localStorage too, so it could not tell them apart.
- high-risk-render-regression.spec.ts: two helpers could not fail. `expectScrollRegionContained`
  asserted `scrollWidth >= clientWidth`, true of every element, and passed with the allocation
  table's scrolling removed. `expectChartPanelRendered` walked every ancestor up to <body> for any
  svg, and passed with the Sector Allocation chart replaced by its empty state (it found the
  neighbouring chart or an icon).
Root cause: each check ran outside the condition it named -- too early (two), in a setup that
cannot express the difference (one), or over a scope wide enough to find something else (one).
Fix: the tile-grid test holds the new key's news request open and samples headlines across the
hold; the stale-lookup test holds OLD until NEW has landed, delivers it, then checks (and releases
in `finally`: a failure before the release left the route handler waiting and teardown hung for
44 minutes); the session test opens a second tab in the SAME context, which shares localStorage
but not sessionStorage, after a tile proves the restore effect ran; the scroll helper asserts the
table overflows and the region's overflow-x is auto/scroll; the chart helper scopes to the title's
own card and requires an `svg.recharts-surface`.
Verified: each now fails against the edit above ("headlines blanked while the news request was in
flight", stale "NEW price loaded" message gone, `"AAP"` restored in the new tab, overflow-x
`visible`, `no chart drawn inside the "Sector Allocation" panel`), and the stale-lookup test still
passes with only one of its two protections removed, since either alone is sufficient.
Files changed: apps/web/tests/e2e/portfolio-tile-grid.spec.ts,
apps/web/tests/e2e/simulation-lab-price-autofill.spec.ts,
apps/web/tests/e2e/tab-state-persistence.spec.ts,
apps/web/tests/e2e/high-risk-render-regression.spec.ts
Prevention: a check for something that must NOT happen needs the moment it would happen held open
or observed, not a check timed to land before it; a helper that searches must be bounded to the
thing named.

## 2026-09-13: a new section on a shared page broke two existing specs that no task gate ran

Date: 2026-09-13
Command: `npx playwright test` (full suite, run by the branch controller per
guideline/sop/finishing-a-development-branch before integration).
Failure: after Task 5 added a spreads section to `/`, the full suite failed
`market-overview.spec.ts` and `market-overview.live.spec.ts` with a strict-mode violation:
`expect(page.getByText("^GSPC")).toBeVisible()` resolved to 5 elements instead of 1, because
the new spread cards legitimately render `"BOTZ vs ^GSPC · 90d"`, `"CIBR vs ^GSPC · 90d"`,
and so on, and `getByText` is a substring match. The same output carried a second, quieter
defect: `market-overview.spec.ts` claims to render deterministically from shared dashboard
fixtures, but the elements it matched were real spread cards -- `mockMarketPageApi`'s
catch-all `route.continue()`s any endpoint it does not explicitly mock, and the spreads and
events endpoints added by this branch were not in its list, so that "deterministic" spec had
silently started fetching live data.
Root cause: two over-broad substring locators, plus a mock helper that was never updated to
cover endpoints added after it was written -- and, as the process cause, every per-task gate
in this plan ran only that task's own new spec, never the existing specs of the page it
changed, so a regression in a shared page surfaced only when the full suite ran.
Fix: `{ exact: true }` on the ticker locators in both specs; `mockMarketPageApi` now returns
deterministic empty responses for `/market/spreads` and `/market/events` ahead of its
catch-all; determinism is asserted on the response body itself (`page.waitForResponse`
registered before navigation, body equals `[]`) rather than on a DOM absence that can pass
before the fetch it is meant to rule out even lands.
Files changed: `apps/web/tests/e2e/market-overview.spec.ts`,
`apps/web/tests/e2e/market-overview.live.spec.ts`,
`apps/web/tests/e2e/helpers/marketPageMock.ts`.
Prevention: when a task changes a shared page, run that page's existing specs as part of the
task's own gate, not only the spec the task added. A mock helper with a network-forwarding
catch-all needs every new endpoint added to it in the same change that starts calling that
endpoint from a component the helper's specs render.

## 2026-09-13: four assertions in one plan passed or failed on dates and timing, not behaviour

Date: 2026-09-13
Command: `python -m pytest tests/ -q`, `npx playwright test` (per-task and full-suite runs
during the theme-and-policy-spreads plan).
Failure: four separate assertions in the same plan were green or red because of a fixture
date or a timing assumption, not because of the behaviour they claimed to check. (1) Two
service-test fixtures dated 2026-01-05/06 aged out of the engine's 90-day trailing window
between when the plan was written and when it ran, so every row took the refused path and
`test_every_pair_carries_a_basis_naming_both_tickers` passed for the wrong reason --
`_refused()` embeds ticker names in its basis too, so the assertion held with the computed
path never exercised. (2) The Task 3 route-test fixtures carried the same exposure, for the
same reason. (3) An event fixture dated 2026-02-28 was used against a mocked series spanning
2026-06-15..2026-09-11; `eventCoordinate` correctly draws nothing for an event outside the
loaded range, so the test would have FAILED AGAINST A CORRECT IMPLEMENTATION. (4) A
`toHaveCount(0)` absence check on the spreads section was satisfied the instant nothing had
rendered YET -- the `/market/spreads` fetch lands 2-3 seconds after the index cards -- so it
passed on a cold server and only failed once repeated with `--repeat-each=5` on a warm one.
Root cause: in each case the plan's author wrote a fixture date or an assertion without
reasoning about the date range or timing of the data it had to fall inside. This traces to
the plan text, not to the implementers who executed it -- the ledger for this branch records
each of the four as the plan author's own error, caught during execution.
Fix: (1) and (2) inject a reference date (`today: date | None = None`, defaulting to
`date.today()`) into the service and route functions under test, so fixtures assert their
own in-window membership instead of depending on the wall clock. (3) the event fixture uses a
date derived from the mocked series' own first bar, with a comment explaining why. (4) the
DOM absence check was replaced with a `page.waitForResponse` registered before navigation,
asserting the response body equals `[]` -- a check that cannot pass before the fetch happens.
Files changed: `apps/api/services/market_spreads.py` and `tests/api/test_market_spreads.py`,
`apps/web/tests/e2e/market-spreads.spec.ts`, `apps/web/tests/e2e/helpers/marketPageMock.ts`,
`apps/web/tests/e2e/market-overview.spec.ts`.
Prevention: a fixture date must be checked against the range of the data it has to fall
inside, and an absence assertion must be anchored to the completion of the event it rules
out, never to the absence of evidence at the moment the assertion runs. The mutation matrix
caught three of the four on its own; the fourth (the absence check) needed a cold single
invocation specifically because a warm, repeated run hid it -- a mutation that only fails
warm is not yet verified.

## 2026-09-13: every /detail/<ticker> page rendered "No data available for UNDEFINED"

Date: 2026-09-13
Command: npx playwright test tests/e2e/detail-chart-stability.spec.ts (first red run, which
failed for this reason instead of the one it was written for)
Failure: /detail/AAPL -- and every other ticker -- fetched `/detail/UNDEFINED/ohlcv` and
rendered "No data available for UNDEFINED". The web server logged a sync-dynamic-API warning;
nothing reached the browser. Pre-existing on `renewal`, not introduced by the event-line work.
Root cause: in Next.js 16 a page's `params` is a Promise. The page typed it as a plain object,
so the compiler accepted `params.ticker`, which is undefined at runtime.
Fix: `await params` before reading the ticker. It is the app's only dynamic route.
Files changed: apps/web/app/detail/[ticker]/page.tsx,
apps/web/tests/e2e/detail-chart-stability.spec.ts
Prevention: the spec waits for either the chart or the no-data message, then asserts no
"UNDEFINED" -- in that order, because the absence check alone passes before anything renders.
Mutation: reading `params.ticker` synchronously fails it with "the page read no ticker from its
route".

## 2026-09-13: the detail chart was rebuilt, discarding zoom, when event lines arrived or toggled

Date: 2026-09-13
Command: Opus review of PR #34; confirmed with npx playwright test
tests/e2e/detail-chart-stability.spec.ts
Failure: on /detail/<ticker> the chart was torn down and recreated when the events request
resolved and on every click of the "Market events" toggle, snapping any zoom or pan back to the
full history. Measured: all 7 canvases replaced (`{"marked":0,"total":7}`). The toggle's own
comments claimed the opposite -- that it repaints without a rebuild -- and every event-line test
passed, because they all ran in the portfolio modal.
Root cause: `TVChart`'s setup effect depends on `lineSeriesData` by identity, and both `TVChart`
and `OHLCVChartCard` defaulted it to a `[]` literal, a new array per render. The portfolio modal
passes a memoised series, so it never saw a new identity; the detail page passes none. Once the
card owned the toggle state and fetched events, it re-rendered on both.
Fix: default to a shared stable empty (`NO_LINE_SERIES`, and `NO_EVENTS` for `events`).
Files changed: apps/web/components/charts/TVChart.tsx,
apps/web/components/charts/OHLCVChartCard.tsx, apps/web/tests/e2e/detail-chart-stability.spec.ts
Prevention: the spec marks the canvases and requires the marker to survive events arriving and
the toggle flipping. Mutation: reverting the card's default to `[]` fails it with
`{"marked":0,"total":7}`. A test of a prop's effect has to run on a caller that omits the prop,
not only on one that memoises it.
The spreads section (theme-policy-spreads) had the same defect: `SpreadCard` passes no line
series, so each spread chart was rebuilt on every click of its toggle, while the existing ink-diff
test passed. Fixed by the same default; market-spreads.spec.ts "a spread chart is not rebuilt"
fails with `{"marked":0,"total":7}` when `TVChart`'s default is reverted to `[]`.

## 2026-09-13: event lines on the monthly chart sat between months, or were not drawn

Date: 2026-09-13
Command: Opus review of PR #34; confirmed with npx playwright test
tests/e2e/event-coordinate.spec.ts tests/e2e/market-event-lines.spec.ts
Failure: on the portfolio modal's Monthly view, a 28 Feb event was drawn between the February
and March candles (pure test: 15, expected 10), and an event in the newest month after that
month's first trading day was not drawn at all (null) -- the most recent event, the one a reader
is most likely to look for. Only daily charts had been tested, although monthly was in the
request.
Root cause: `aggregateMonthlyBars` dates each monthly candle by its month's first trading day,
and `eventCoordinate` applied the daily rule (exact bar, else midway between the bracketing
bars, else outside the range) to those dates.
Fix: `eventCoordinate` takes a granularity; with "month" it returns the candle for the event's
month. The modal passes it from its Daily/Monthly toggle through `OHLCVChartCard` and `TVChart`.
Files changed: apps/web/components/charts/primitives/EventLinesPrimitive.ts,
apps/web/components/charts/TVChart.tsx, apps/web/components/charts/OHLCVChartCard.tsx,
apps/web/app/portfolio/components/StockDetailModal.tsx, apps/web/tests/e2e/event-coordinate.spec.ts,
apps/web/tests/e2e/market-event-lines.spec.ts
Prevention: four mutations caught -- the modal not passing the granularity, `TVChart`
hardcoding "day", the month rule covering only the newest month (28 Feb at 314.5px vs the
February candle at 156px), and matching on the year. Every chart mode the request names gets a
test.
The Market Overview index modal (theme-policy-spreads) had the same defect: the API's
`_aggregate_monthly_bars` also dates by first trading day. It now passes the granularity from its
Daily/Monthly toggle; market-spreads.spec.ts fails with "10 Mar=262.5 March candle=328" when it
does not.

## 2026-09-13: the Iran event cited a page about a different strike

Date: 2026-09-13
Command: Opus review of PR #34
Failure: `market_events.json` gave the 28 Feb 2026 start of Operation Epic Fury a `source` of
`https://en.wikipedia.org/wiki/July_2026_United_States_strikes_against_Iran` -- a page about
the July strikes. The loader's "every event has a source" rule was satisfied by a citation that
does not support the date, which is worse than no source: it looks checked. The note also
carried WTI figures that no cited page contains, and "7 May and 7 Jul strike waves" that could
not be confirmed.
Root cause: the source URL was recorded without being fetched and checked against the claim it
backs. The WTI figures came from the local database's `CL=F` closes and were written as if from
the source.
Fix: source is now `https://en.wikipedia.org/wiki/Timeline_of_the_2026_Iran_war`, fetched
2026-09-13; it states "20:38 UTC -- US president Donald Trump gives the order to proceed with
Operation Epic Fury" (27 Feb) and "At 06:35 UTC, CENTCOM announced that it 'and partner forces'
had begun airstrikes against Iran" (28 Feb). The note attributes the WTI figures to the local
database, and the unconfirmed later-strike dates are removed.
Files changed: apps/api/services/market_events.json, guideline/sop/todo.md
Prevention: a source is fetched and the specific claim found on it before it is committed. The
loader can only check that a source exists, not that it says anything. Added 2026-09-14:
`test_no_committed_source_names_a_different_month_or_year_than_its_event` rejects a source whose
URL names a month or year other than its event's, or that is not https. It fails on the July
link that shipped; it still cannot confirm what a page says.

## 2026-09-12: the grid filter offered "total", which meant everything except the total

Date: 2026-09-12
Command: none -- reported from use: "having both ALL and total is confusing because their
meaning isn't clear".
Failure: worse than unclear, the label named the opposite of its effect. The filter rendered
each group's stored name verbatim, so the option read "total" while filtering to
`group_name = 'total'` -- which is `UNFOLLOWED_GROUP`, the group unfollowing moves a stock
INTO. On the live database that is 136 of 143 rows: choosing "total" showed everything the
reader does NOT follow, next to an "All" option that did show all 143. Two adjacent options
whose labels were near-synonyms, one of them inverted.
Root cause: the dropdown mapped a storage identifier straight onto a user-facing label --
`group.replace(/_/g, " ")` with a single special case for `custom`. `custom` had been given
a real label ("Followed") precisely because its stored name says nothing to a reader; `total`
needed the same treatment and did not get it. A group name is an internal key, and rendering
one raw makes the UI inherit whatever the seed file happened to call it.
Fix: `groupLabel(group, followedGroup, unfollowedGroup)` in `StockTileGrid.tsx` -- "Followed",
"Not followed", "All". The stored group names are untouched: renaming `total` would mean
migrating `stock_targets.json` and every stored row, and `UNFOLLOWED_GROUP` is the contract
the follow/unfollow round-trip depends on. The label was the defect. The hardcoded `"custom"`
in the grid went with it, so the followed group is now named in one place and passed in.
Files changed: `apps/web/app/portfolio/components/StockTileGrid.tsx`,
`apps/web/app/portfolio/page.tsx`, `apps/web/tests/e2e/portfolio-tile-grid.spec.ts`.
Prevention: the test asserts the WHOLE option list -- `["Followed", "Not followed", "All"]` --
rather than the presence of "Not followed". The defect was two options that failed to
distinguish themselves from each other, and a presence check cannot see that; only the full
list can. Mutation-verified by restoring the bare-group-name label. **A stored identifier is
not a label. If one group needed a hand-written name because its key reads as nonsense to a
user, every group did.**

## 2026-09-12: the watchlist bootstrap runs once, so a second machine never receives a new ticker

Date: 2026-09-12
Command: none -- reported from use. `SPCX` and the rest of the `custom` group were missing
from the watchlist on a second PC, and that machine's watchlist read as "insufficient".
Failure: silent, and it reads as a missing file rather than a stale table. All 8 `custom`
tickers (CRCL, IAUM, MP, NRG, SCCO, SLV, SNDK, SPCX) *are* committed in
`apps/api/services/webscrap/stock_targets.json`, so the seed was never absent. The second
machine had simply bootstrapped its watchlist before those tickers were added to the seed,
and nothing ever reconsidered the table afterwards. The separate "insufficient" symptom is
a different branch: with no JSON reachable, `load_watchlist_seed` falls back to the 5
`DEFAULT_WATCHLIST_ITEMS`.
Root cause: `ensure_watchlist_bootstrapped` is one-shot by construction --
`SELECT COUNT(*) FROM watchlist` returns early on any row at all, and `_has_watchlist_state`
returns early once `dataset_metadata` holds `watchlist_state`. Both guards exist to stop the
seed from overwriting user curation, and both are correct for that purpose. Neither leaves
any path by which a ticker added to the seed later can arrive. The gap is structural, not a
regression: it opens the first time a machine is set up and never closes.
Fix: `merge_missing_watchlist_items` (`apps/api/services/watchlist_seed.py`) inserts seed
tickers the table lacks with `INSERT OR IGNORE`, which the `UNIQUE` constraint on
`watchlist.ticker` turns into a genuine no-op for rows that already exist -- so `weight`,
`group_name` and `name` curated on that machine are never touched, and a ticker present in
the DB but absent from the seed is never deleted. It is called from
`GET /portfolio/watchlist`, which the portfolio page already hits on every load, so the
other machine self-heals without any startup wiring. `resync_watchlist_from_json` is left
exactly as it was: it remains the deliberate full replace, and it `DELETE`s the table, which
is precisely why it could not be used for this.
Files changed: `apps/api/services/watchlist_seed.py`, `apps/api/routes/portfolio.py`,
`tests/api/test_watchlist_merge.py`.
Prevention: the additive merge was chosen over auto-resync specifically so machine-local
curation survives, and that property is the one under test. Mutation-verified: an
`INSERT OR REPLACE` merge fails `test_an_existing_rows_weight_and_group_survive_the_merge`
at the stored-row assertion (`('Apple Inc.', ..., 'custom', 0.1)` against
`('My Apple', ..., 'manual', 0.9)`), and a merge that `DELETE`s first fails
`test_a_db_ticker_absent_from_the_seed_is_never_deleted`. More generally: **a guard that
prevents overwriting is not the same as a guard that prevents arriving, and a one-shot
bootstrap silently becomes a permanent ceiling on what a machine can ever learn.**

## 2026-09-12: a tile comment asserted the header row was free, and the delta badge was under the button

Date: 2026-09-12
Command: none -- visible in the portfolio grid.
Failure: silent and visual. `StockTile`'s follow button is absolutely positioned at
`right-1 top-1` (`h-7 w-7`), and `DeltaBadge` is right-aligned into the same corner by the
header row's `justify-between`. The badge rendered underneath the button.
Root cause: not the positioning -- the code's own comment. It stated the button was
"positioned over the tile's top-right corner, which the header row leaves free", and the
header row does not leave it free. The claim was false when written and is the reason the
overlap was not obvious to anyone reading the file: the comment answered the question a
reader would otherwise have asked.
Fix: two parts, and the second was found while verifying the first. `w-full` on the tile
button, because a `<button>` is fit-content sized and the card was therefore only as wide as
its content -- so the follow control, positioned against the CELL, sat in the gap to the
right of a short card rather than on it (measured: a 182px card in a 382px cell, the control
168px clear of it). Card width must not depend on how long today's headline is. Then `pr-6`
(24px) on the header row reserves the button's footprint -- the button spans 4-32px from the
tile's right edge and content starts 12px in (`p-3`), so 24px clears it with margin. The comment now says what is actually true and points at the padding that makes it
so. The button stays absolute and stays a DOM *sibling* of the tile: the tile is itself a
`<button>`, a nested button is invalid HTML that browsers reparent, and
`tests/e2e/portfolio-tile-grid.spec.ts` asserts the tile holds only phrasing content.
Files changed: `apps/web/app/portfolio/components/StockTile.tsx` (`w-full` and `pr-6`),
`apps/web/components/ui/DeltaBadge.tsx` (a `data-testid` so the badge is addressable),
`apps/web/tests/e2e/portfolio-tile-grid.spec.ts`.
Prevention: the new test compares the two elements' `boundingBox()` rectangles for
intersection. Mutation-verified by removing the `pr-6`. A test asserting both elements are
merely *visible* passes with them stacked exactly on top of each other, which is the state
being fixed -- so for an overlap defect, visibility is not an assertion about anything.
**A comment that explains why a layout is safe is a claim, and it can be the thing that is
wrong.**

The first version of that test was itself worthless, and only the mutation run revealed it.
It passed with the `pr-6` removed. Measured cause: the tile is a `<button>`, so it is
**fit-content sized** and fills its grid cell only when its content demands the full width.
Against the mock's short headlines ("AAPL headline one") the tile is 182px inside a 382px
cell, so the follow control -- positioned against the CELL, not the tile -- sits 168px to
the *right* of the card, nowhere near the badge. Boxes measured on the pristine source:
`cellRight=734 tileRight=537 badgeRight=500 buttonLeft=702`. With one realistically long
headline the tile fills its cell (`tileRight=734`), the badge lands at 697 against a button
at 702, and removing the `pr-6` then moves the badge to 721 and the test fails as it should.
The test now carries that long headline and **asserts the precondition** -- that the tile
fills its cell -- so a future fixture whose content is too short fails loudly instead of
going quiet. Two lessons: an overlap test needs the geometry that makes the overlap
reachable, not merely both elements on the page; and a mocked fixture's content dimensions
are part of what it is asserting, even when the assertion never mentions them.

That fit-content sizing was itself the second defect, and it is **fixed** here rather than
noted: a tile whose content was short did not fill its cell, so its `+` rendered outside the
card in the gap between cards, and the overlap this entry is about was reachable only once a
headline happened to be long enough. `w-full` pins every card to its cell and makes the
control's placement independent of content length. It was filed as noted-not-fixed on first
writing because it changes the width of every tile in the grid; that was raised and the
change was asked for.

The overlap test's precondition assertion is now what protects it: with `w-full` removed the
test fails with "the tile must fill its grid cell, or the follow control is not over the card
at all" (expected 734, received 534). So the two fixes guard each other -- remove the padding
and the boxes intersect; remove the width and the precondition fires. Neither can be dropped
quietly.

## 2026-09-12: the snapshot backup's microsecond stamp does not make its name unique

Date: 2026-09-12
Command: `python -m pytest tests/scripts/test_reset_snapshots.py::test_a_second_reset_does_not_overwrite_the_first_backup`,
which failed once in a full-suite run and passed in isolation and on a re-run.
Failure: silent, and it is the 2026-09-04 loss reopened. `scripts/reset_snapshots.py::_back_up`
named each backup with `datetime.now(timezone.utc).strftime("%Y%m%dT%H%M%S_%f")`. Two backups
taken close together received the SAME name, and the second overwrote the first -- so a caller
was told a copy had been taken while the copy it was meant to protect was destroyed.
Root cause: `%f` is only as fine as the clock behind it. On Windows
`time.get_clock_info("time").resolution` is 0.015625 s, so microseconds in that format string
are decorative. Measured on the developer machine: 20,000 consecutive `datetime.now()` calls
returned **79 distinct values** (~253 calls per tick, minimum observed tick 309 us), and two
back-to-back `_back_up` calls collided in **9 of 30 trials**. The 2026-09-04 entry records the
same loss and this timestamp was the fix for it; the fix did not hold on this platform.
Fix: `_claim_backup_path` reserves the name with `os.open(..., O_CREAT | O_EXCL)` and appends
`-1`, `-2` ... until the claim succeeds, so uniqueness is enforced rather than hoped for.
O_EXCL rather than an `exists()` check, because check-then-create leaves a window for a
concurrent claim. The empty file it leaves is handed to sqlite3, which initialises it in place
-- verified that both backups still come back 233 KB with their rows and `quick_check = ok`.
Files changed: `scripts/reset_snapshots.py`, `tests/scripts/test_reset_snapshots.py`.
Prevention: the existing test caught this, but only about 30% of the time, and an intermittent
failure reads as a flake -- it was in fact dismissed as one twice in the session that found it,
and recorded as "unrelated, out of scope" in a commit message, a PR body and a handoff brief
before anyone read the assertion. The new test freezes the clock, so the collision is certain
rather than likely. **A test that fails intermittently is evidence of a real defect until its
assertion has actually been read; "flaky" is a conclusion, not a description.** More generally:
a uniqueness guarantee derived from a clock inherits that clock's granularity, which is a
platform property and not a property of the format string.

## 2026-09-10: terminal growth is clamped to WACC, so terminal value is 96% of most valuations

Date: 2026-09-10
Command: `POST /corporate/dcf/reports/bulk`, and every single-ticker DCF report.
Failure: two symptoms from one cause.

1. **Visible:** ~22% of the watchlist cannot be valued at all.
   `ValuationAssumptions.terminal_growth_rate` is bounded `le=0.1`
   (`apps/api/models/schema_parts/corporate.py:51`), and the derived rate exceeds it --
   9 of the first 40 watchlist tickers raise a `ValidationError`. ASM derives 0.1415,
   AMD 0.1364, ANET 0.1334, ARIS 0.1254, AXP 0.1055.
2. **Silent, and much larger:** for the tickers that DO value, terminal value is
   almost the entire answer. Measured over 18 reports that built successfully:
   **median terminal_value_share_pct 96.25%**, nine above 95%, highest ATEX at
   **98.92%**. The explicit multi-year projection contributes under 4% of the
   valuation, and every affected company receives essentially the same multiple.

Root cause: `apps/api/services/corporate_metrics_service.py:505`

    terminal_growth_rate = min(growth_rate, wacc - 0.005)

Gordon growth is `TV = FCFF x (1 + g) / (WACC - g)`, so the whole terminal value turns
on the spread `WACC - g`. The clamp above correctly prevents the MATHEMATICAL failure
-- at `g >= WACC` the denominator is zero or negative and the value explodes or goes
negative. It says nothing about whether `g` is economically possible.

Two consequences follow.

`g` is a growth rate assumed to hold FOREVER. Long-run nominal GDP is roughly 3-4%; a
firm growing faster than that in perpetuity eventually exceeds the whole economy, which
is what the model's `le=0.1` bound encodes. But the clamp is anchored to WACC rather
than to plausibility, so a company with a 14.65% WACC is handed 14.15% perpetual growth
-- mathematically safe, economically indefensible, and then refused by the model's own
bound. Symptom 1 is that refusal.

Worse, because the clamp pins `g` at exactly `WACC - 0.005` whenever company growth
exceeds that, the denominator becomes 0.005 for everyone it touches. Measured across 40
watchlist tickers, **the clamp binds for 23 of them**, and each gets a terminal value of
203x to 228x FCFF regardless of the business. Symptom 2 is that multiple.

The relationship between the two symptoms is worth stating plainly: the refusals are the
LUCKY cases. They fail loudly. The 23 that pass quietly report a fixed multiple wearing
a discounted-cash-flow's clothes.

Fix: fixed for the bulk and comparison paths only, 2026-09-11 (Task 4 of the
terminal-diagnostics-and-bounds plan). This `Command:` line names `POST
/corporate/dcf/reports/bulk` "and every single-ticker DCF report" -- only the first is
fixed. A `TERMINAL_GROWTH_CEILING = 0.03` (`packages/core_finance/terminal_growth.py`)
now sits between company growth and the `wacc - 0.005` safety margin in
`derive_terminal_growth`, consumed by `corporate_metrics_service.valuation_params_from_
metrics` (the bulk endpoint's only caller) and `corporate_comparison._dcf_snapshot` (the
comparison table); `wacc - 0.005` is kept, exactly as this entry asked, but only as the
secondary safety net, not the plausibility bound. Measured against this entry's own
18-report/96.25%-median baseline, through the bulk path: 25 of 25 sampled watchlist
reports now build (the 9-of-40 refusals this entry called "the lucky cases" mostly stop
happening), median `terminal_value_share_pct` falls to 75.33%, and the binding-constraint
distribution moves from 100% `wacc_safety` to `{ceiling: 20, company: 4, floor: 1}`.

**The three single-ticker DCF routes are still unfixed** (`apps/api/routes/corporate.py`
lines 301, 322, 376): each takes `terminal_growth_rate` straight from the request body,
and the web client (`apps/web/app/corporate/corporateUtils.ts:56`) fills it from company
growth clamped only to `[-0.1, 0.1]` -- no ceiling. Those reports still show close to
96% terminal share. A fix-round-1 review caught that the report builder's diagnostic
fields (`terminal_growth_binding_constraint`) were reconstructing an answer as if the
ceiling had applied on every path, when it had applied on the bulk path only -- so a
single-ticker report could show `constraint=ceiling` beside a spread that could only be
`wacc_safety`. `apps/api/services/corporate_dcf.py` now reports `None` for the
constraint whenever the reconstruction's rate does not match the rate that actually ran,
rather than naming a bound the number never passed through. Tracked as H8, reopened and
split -- see `guideline/sop/todo.md`.

Fix (single-ticker routes), 2026-09-24: `ValuationAssumptions.terminal_growth_rate` is
now optional. When it is omitted, `corporate_dcf._build_dcf_outputs` uses
`derive_terminal_growth(..., ceiling=TERMINAL_GROWTH_CEILING)`, which is the same
derivation the bulk path runs. A rate that is sent explicitly is still honoured,
bounded only by `wacc - 0.005` and the floor. The ceiling is deliberately not applied to
it, because it would silently overwrite a chosen value. The web client
(`corporateUtils.dcfRequestBody`) no longer sends the rate. Two Calculation Details rows in
`buildCalculationDetails.ts` described terminal growth as "growth clamped to backend
boundary". They now show the backend's `terminal_growth_used`, so the label and the
number come from the same place. Mutations, run in memory: (1) the omitted path computing
the rate as growth bounded only by the safety margin fails
`test_an_omitted_terminal_rate_is_derived_with_the_ceiling` (spread 0.005 vs 0.05) and both
params of `test_single_ticker_routes_derive_terminal_growth_when_the_body_omits_it`
(0.095 vs 0.03); (2) the ceiling applied to an explicit rate fails
`test_a_hand_set_terminal_rate_is_not_attributed_to_a_bound_it_never_passed`.
Files changed (this fix): apps/api/models/schema_parts/corporate.py,
apps/api/services/corporate_dcf.py, apps/web/app/corporate/corporateUtils.ts,
apps/web/app/corporate/buildCalculationDetails.ts, tests/api/test_terminal_diagnostics.py,
apps/web/tests/e2e/terminal-diagnostics.spec.ts.
Files changed: apps/api/services/corporate_metrics_service.py,
apps/api/services/corporate_comparison.py, apps/api/services/corporate_dcf.py,
packages/core_finance/terminal_growth.py (ceiling constant and floor-as-fourth-bound,
landed in an earlier task on this same plan), tests/api/test_terminal_diagnostics.py,
tests/api/test_corporate_comparison.py, tests/api/test_corporate_dcf_streaming.py.
Prevention: the guard that exists proves the hazard was understood -- someone knew `g`
approaching WACC destroys the model, and wrote a clamp for it. What was missing is that
a clamp expressed *relative to another input* has no opinion about magnitude. `wacc -
0.005` is a safe distance, not a plausible rate, and the two look identical in code.

The general form: **when a guard is written as a distance from another variable, it
bounds the arithmetic, not the meaning.** A second bound against an absolute, externally
justified limit is what makes the number defensible -- and here that second bound existed
(`le=0.1`), sat one layer away in the response model, and was reached only as an
exception rather than consulted as a constraint.

Detection is the other half, and the first version of this entry got it wrong. It said
nothing in the product surfaces `terminal_value_share_pct`. That is false, and the
correction matters more than the original claim: the figure IS displayed -- a "Terminal
Value Share" tile in `DcfCoreModulesGraph.tsx:52-61`, clickable into a calculation detail,
and per-cell in `DcfSensitivityTable.tsx:91`.

What is missing is a threshold. 96.25% and 60% render identically, as a plain percentage
with nothing marking one of them as a valuation resting almost entirely on a single
assumption. The number was on screen the whole time. Nobody had been given a reason to
read it as alarming, which is a different and more interesting failure than not showing it
at all -- **a figure can be fully visible and still not be information.**

## 2026-09-10: a relabelled publisher minted a duplicate article and collided a React key

Date: 2026-09-10
Command: opening the Portfolio tab (console error, `StockTileGrid.tsx:106`).
Failure: `Encountered two children with the same key,
https://news.google.com/rss/articles/CBMi8AF...`. React warns that non-unique keys
may duplicate or omit children.
Root cause: `NewsService._hash` and a second, independent copy of the same expression
in `acquisition/store.py` both hashed `headline + url`, and that hash is the `UNIQUE`
column the `INSERT OR IGNORE` dedup relies on. Google News rewrites the publisher
suffix between fetches, so one story arrived twice:

    id 376  "... Shares of American Express Company $AXP - MarketBeat"
    id 506  "... Shares of American Express Company $AXP - marketbeat.com"

Same ticker, same url, same date, different hash. Measured: 32 duplicated
`(ticker, url)` pairs across 11 tickers, 400 distinct urls in 432 rows, and **zero**
duplicate `(ticker, hash)` groups -- the constraint was working perfectly on the wrong
identity. `StockTile.tsx:105` then keyed each article on `article.url`, and two rows
sharing a url collided.

The reported stack pointed at `StockTileGrid.tsx:107`, where the key is
`stock.ticker` -- a ticker cannot be a url. That line is the owner boundary React
attributes the render to, not the site of the duplicate key. The real map is one
component down.

A second, latent defect sat in the same expression: the hash omitted the ticker
entirely, so one article naming two companies would have been stored for the first
ticker and silently dropped for the second. No such rows exist today, which is why it
had never surfaced.

Fix: fixed. `news_identity_hash(ticker, url)` is now the single identity, shared by
both write paths, and excludes the headline. `get_news_bulk` also collapses by url so
the 32 rows already stored stop reaching the tile without deleting any of the user's
data; it over-fetches first, because deduping after a `LIMIT` of exactly `per_ticker`
would return a short tile rather than a correct one. Verified against the live
database: 11 tickers held duplicates, 0 now serve one, and each still fills three
articles. No frontend change.
Files changed: `apps/api/services/news_service.py`,
`apps/api/services/acquisition/store.py`, `tests/api/test_news_article_identity.py`.
Prevention: `test_save_news_persists_and_dedupes_by_hash` already existed and passed
throughout. It saves the **same** article twice, so it can only ever exercise an exact
repeat -- the case that leaks needs the headline to vary while the url holds still. A
dedup test that never varies the volatile field tests the constraint, not the identity.
The general form: **when dedup is keyed on a hash, the test has to vary each field the
hash includes, one at a time.** Duplicated logic made it worse -- two copies of the
hash, free to drift, and fixing one would have left the other.

## 2026-09-10: every route 404ed on a dev server whose code was sound (unreproduced)

Date: 2026-09-10
Command: `npm run dev` in `apps/web` (Next.js 16.2.2, Turbopack).
Failure: `Ready in 4.2s`, then `GET / 404` repeatedly -- 2.2s on the first request,
then ~50ms. The app did not open at all.
Root cause: **not established.** By the time it was investigated the failure was gone.

Ruled out by inspection and by test: `app/page.tsx` and `app/layout.tsx` both present
and tracked; no `middleware.ts`; no `pages/` directory to conflict with `app/`; no
`basePath` or rewrites in `next.config.ts`; the `@/*` tsconfig alias resolves. Starting
from the repo root instead of `apps/web` fails differently -- `npx next dev` there tries
to download Next 16.3.4, and the reported log shows 16.2.2 -- so a wrong working
directory was not it either.

Verified working from both cache states: with the existing `.next` (200 on `/`,
`/portfolio`, `/corporate`) and after `rm -rf .next` forcing a full rebuild (200 on all
three). The cold rebuild's `GET / 200 in 4.1s` closely matches the reported
`GET / 404 in 2.2s`, so the server was doing real compilation work in both cases.

The one informative detail in the report: `application-code: 212ms` on a 404 means Next
compiled and rendered something -- the not-found boundary -- rather than failing to find
the app directory. The route manifest simply did not contain `/`, and the fast repeats
are a cached negative. That profile fits a stale or corrupt Turbopack cache in
`.next/dev`.
Fix: not fixed, because nothing was found to fix. `apps/web/.next` was deleted during
investigation, which is also the remedy for a corrupt Turbopack cache, so the symptom
may have been cleared as a side effect. That is a plausible cause, not a demonstrated
one, and this entry should not be read as saying the cause is known.
Files changed: none.
Prevention: the diagnostic that separates the two cases, if it recurs:
`cd apps/web && rm -rf .next && npm run dev`. If a cold build serves `/`, it was the
cache. If it still 404s, the next useful bit is whether `/portfolio` 404s too --
everything failing points at route discovery, `/` alone points at the root page.
Recorded despite being unresolved because a second occurrence with this entry in hand
is far cheaper to diagnose than a second occurrence without it.

## 2026-09-09: an unsettled bar became a $0.00 price for 136 of 139 watchlist tickers

Date: 2026-09-09
Command: opening the Portfolio tab's stock tile grid (`GET /portfolio/watchlist`).
Failure: every tile but three showed a price of `$0.0` and a delta of `-100%`. Pure
Storage rendered correctly, which made it look like a per-ticker data problem rather
than a systemic one.
Root cause: three defects in series, none of which is visible from either end alone.

1. The provider returns the *current* day's bar with a real volume and NaN for OHLC
   before the session settles. `StockOHLCV.close` is typed `float`, and NaN **is** a
   float, so the bar passed validation unchallenged and was persisted.
2. SQLite stores NaN as NULL. So the value that went in as NaN came back as None --
   the absence changed shape in transit, which is why a write-side `is not None`
   check would never have fired.
3. `market_data.py` read it back as `float(row["close"] or 0)`. `None or 0` is `0`,
   so absence became `0.0`, and `DeltaBadge.compute(0.0, 319.97)` scored it as a
   -100% collapse against the genuine prior close.

Pure Storage was not special: it is one of three tickers the bad run missed entirely,
so its newest bar was an older, priced one. The three survivors were the tell.

A fourth defect made this self-sustaining. `_rows_are_fresh` measured freshness from
the raw rows, so a priceless bar dated today made the cache look current and
suppressed the refetch that would have replaced it. The defect prevented its own
repair.

Fix: fixed. `_is_priced` gates on `math.isfinite` rather than `is not None`, because
the value is NaN at the write site and NULL only after the sqlite round trip -- a
None-only guard covers the read and misses the write. Applied at four points: bars
with no usable close are never persisted, are dropped on read rather than coerced,
are excluded from the freshness measurement, and an empty series now reports
`last_close: null` instead of `0.0`. The 138 pre-existing NULL rows were left in
place: the read guard makes them inert, and deleting a user's rows was not
necessary to fix the defect.
Files changed: `apps/api/services/market_data.py`,
`apps/api/routes/portfolio.py`, `apps/api/models/schema_parts/watchlist.py`,
`tests/api/test_priceless_bars.py`.
Prevention: the frontend was already correct -- `StockTile.tsx:18` says "A missing
close stays missing: a neutral dash, never a stand-in 0" and renders `-` for null.
The API was lying to a UI built to handle the truth, so no amount of frontend care
could have caught this. The lesson is narrower than "validate inputs": **a `float`
field does not reject NaN, and a storage round trip can change absence from NaN to
NULL.** Any guard written at one end must be checked at the other.

One test in this batch initially passed for the wrong reason. `_latest_row_date`
returns the first parseable row rather than the maximum, so it depends on
`_select_ohlcv_rows`' `ORDER BY date DESC`; an oldest-first fixture made the
freshness test pass while asserting nothing. It was caught only because the sibling
assertion -- that a *priced* newest bar still counts as fresh -- failed at the same
time. A single test would have shipped green and empty.

## 2026-09-09: CAPM relevers beta with a debt-to-capital weight instead of debt-to-equity

Date: 2026-09-09
Command: manual review while writing `docs/metrics/discount-rates-and-returns.md`'s
`capm_expected_return` entry -- reading `apps/api/services/corporate_comparison.py:1129-1131`
against `apps/api/services/corporate_statement_metrics.py:800-803,825-827,1053-1061`, then
re-measuring beta across a live 135-ticker pull under both the coded formula and the correct
substitution.
Failure: silent, a numeric defect with no exception. `capm_expected_return` is built from a
beta relevered with the wrong quantity for every company carrying any debt at all, not just
extreme cases.
Root cause: `debt_ratio` is defined at `apps/api/services/corporate_statement_metrics.py:802`
as `_bounded(latest_debt / (latest_debt + latest_equity) * 100, 0, 90)` -- `D/(D+E)`, a
debt-to-capital percentage. `apps/api/services/corporate_comparison.py:1130` does
`debt_to_equity = max(float(metrics.debt_ratio) / 100, 0.0)` and feeds it to the Hamada
relever formula at `:1131`, but `D/(D+E) != D/E` whenever any debt exists
(`D/E - D/(D+E) = D^2/(E(D+E)) > 0` for all `D, E > 0`), so the substitution understates the
leverage term for every levered company, growing with leverage -- not only past some
threshold. This codebase already has the correct conversion: `_statement_debt_to_equity`
(`corporate_statement_metrics.py:1053-1061`) converts on its fallback path as `dr/(100-dr)`
= D/E, against `corporate_comparison.py:1130`'s `dr/100` = D/(D+E). The round trip is
inconsistent by construction: `corporate_statement_metrics.py:825-827` **unlevers** with the
true D/E to produce `metrics.unlevered_beta`, and `corporate_comparison.py:1131` then
**relevers** that value with a capital weight, so it cannot recover the original levered beta.
Fix: 2026-09-24. `_levered_beta_from_metrics` now converts `debt_ratio` to D/E as
`dr / max(100 - dr, 1)`, the same conversion `_statement_debt_to_equity` uses when
unlevering. It then calls `packages/core_finance/beta.py`'s `relever_beta` instead of
repeating the formula by hand. `tests/api/test_corporate_comparison.py::
test_capm_relevers_beta_with_debt_to_equity_not_debt_to_capital` asserts the published
`capm_expected_return` for debt_ratio 60 (16.22%, worked out by hand). Reintroducing the
shipped `dr / 100` in memory fails it with 12.31. At first this fix left the tax
rates mismatched: unlevering used the company's own rate and relevering used
`DEFAULT_TAX_RATE = 0.21`. That was closed 2026-09-26:
- `CorporateMetrics.tax_rate` carries the statement rate the beta was unlevered with,
  and the relever uses it. 0.21 applies only when the rate is unknown.
- `test_a_statement_beta_round_trips_through_unlever_and_relever` pins the round trip
  (a 1.5 beta comes back 1.496 at 30%; it would be 1.557 at 21%).
- Three mutations are each caught: a flat rate again, the statement rate not carried,
  and a 0% fallback.
- Measured read-only on the real data: 78 of 123 companies' CAPM return moved by up to
  ±1.19pp (STEM and STX, at a 15% rate and 90% debt ratio, moved +1.19pp).
The remaining round-trip imprecision is small and deliberate: `debt_ratio` is capped at
90 (so D/E is capped at 9), and the unlevered beta is clamped to [0.4, 3.0]. Impact before the fix:
108 of 135 tickers get a different beta under the correct substitution, understating
`capm_expected_return` by up to 14.08pp (STX, STEM, SKYX, DOCN, all `debt_ratio` 90.00: coded
beta 0.6844 against a correct 3.2440), then BE 12.65pp, AES 11.26pp, ORCL 7.39pp.
Files changed: apps/api/services/corporate_comparison.py, tests/api/test_corporate_comparison.py,
docs/metrics/discount-rates-and-returns.md, docs/metrics/inventory.md (fix, 2026-09-24). Originally
none (record only); `docs/metrics/discount-rates-and-returns.md`'s
`capm_expected_return` entry documents this as the live behavior.
Prevention: the misleading local variable name `debt_to_equity` at
`corporate_comparison.py:1130` is what let this survive review -- it names the textbook
quantity while holding a different one. When a formula's input is a locally computed
intermediate rather than a passed-through named field, name it for what it actually holds,
not for the textbook symbol it stands in for. When the same codebase already has a correct
conversion for the same pair of raw values (here, `_statement_debt_to_equity`), a second call
site computing the "same" ratio a different way is worth a direct comparison before trusting
either.

## 2026-09-09: The ROIC audit displays a single year's inputs beside a multi-year-averaged output

Date: 2026-09-09
Command: manual review while writing `docs/metrics/fundamental-quality.md`'s `NOPAT` entry --
iterating `metric_audit_for_ticker` for every `DISTINCT ticker` in `corporate_statements` and
comparing `roic.value` to `100 * inputs_used["nopat"].value /
inputs_used["average_invested_capital"].value`.
Failure: silent, a display mismatch with no exception. Under the app's default
`recent_average` ROIC basis, the ROIC audit panel shows a NOPAT and an average-invested-capital
figure that do not divide to the ROIC value displayed beside them.
Root cause: `_select_roic_record` (`apps/api/services/corporate_statement_metrics.py:999-1009`)
returns `roic_records[-1]` -- the latest year -- for any non-`annual` basis. `roic_value`
(`packages/core_finance/corporate_statement_metrics.py:499-509`) returns `average(values[-3:])`
for `recent_average`, the app's default basis -- an average of up to three already-computed
yearly ratios. The audit emits that single latest-year record's `nopat` and
`average_invested_capital` (`apps/api/services/corporate_statement_metrics.py:1491,1497`)
beside the multi-year-averaged `roic` value, so the two figures shown side by side generally
cannot reproduce each other.
Fix: 2026-09-24. The audit now shows inputs that reproduce the ROIC it displays. The
single-year NOPAT, operating-income and invested-capital rows keep their values, but
their `source` ends `| FY<year> only`. Under an averaged basis the audit also lists one
`roic_fy<year>` row for each year averaged, and `final_roic_value`'s `source` reads
`Mean of the N yearly ROIC values above (<basis> basis)`. Both the value and those
rows come from one helper, `_averaged_roic_records`, so they cannot pick different
years. Tests in `tests/api/test_corporate_metric_audit.py`: the averaged-basis
test, parametrized over `recent_average` and `all_year_average`, and the annual-basis
test. Six in-memory mutations, each caught: rows listing every year; single-year rows
unlabelled; yearly rows dropped; the helper narrowed to two years; the value computed
from a different selection than the one listed (the mean check alone catches this,
12.8 vs 12.0); and yearly rows added under the annual basis. Impact before the fix:
102 of 135 tickers diverge by more than 0.5pp -- e.g. AAPL displays 60.69% ROIC where its own
displayed inputs imply 66.60%; ALGM displays 10.05% where its inputs imply -1.22%, a sign
flip. One partial mitigation already exists: the audit does carry a `final_roic_value` row
whose `source` reads `Computed from recent_average basis`
(`apps/api/services/corporate_statement_metrics.py:1498`), so the basis is disclosed in the
payload -- it is simply never reconciled with the NOPAT/invested-capital inputs displayed
above it.
Files changed: apps/api/services/corporate_statement_metrics.py,
tests/api/test_corporate_metric_audit.py, docs/metrics/fundamental-quality.md (fix,
2026-09-24). Originally none (record only); `docs/metrics/fundamental-quality.md`'s `NOPAT` entry
documents this as the live behavior.
Prevention: an audit view that displays "inputs" beside a "result" implies the inputs produce
the result; when a result is basis-dispatched (single year vs. multi-year average) but its
displayed inputs are selected by a different, single-year rule, that implication is false by
construction. A basis-aware audit should either select inputs consistent with the reported
basis, or label the displayed inputs as belonging to one specific year, distinct from the
reported figure's own basis.


## 2026-09-04: `openpyxl` missing from `pyproject.toml` blocks the API from booting on a clean checkout

Date: 2026-09-04
Command: `cd apps/web && npm.cmd run test:e2e` (the Playwright harness boots the API server
as a fixture before any spec runs).
Failure: `ModuleNotFoundError: No module named 'openpyxl'` raised while the API process
starts, which fails the harness's boot step and blocks the entire e2e suite -- not just
the one feature under test.
Root cause: `apps/api/services/industry_benchmark_store.py:17` does `import openpyxl` at
module scope, but `openpyxl` was never added to `dependencies` in `pyproject.toml`. On
the machine where this module was written, `openpyxl` happened to already be installed
(a transitive dependency of something else, or a leftover from manual testing), so the
import silently succeeded there and the gap was invisible. Any other clean checkout --
CI, a new contributor's machine, or a fresh venv -- installs only the declared
dependencies and fails at import time as soon as anything imports
`industry_benchmark_store`, including indirectly through the API app's route
registration.
Fix: added `"openpyxl"` to `dependencies` in `pyproject.toml`.
Files changed: `pyproject.toml`.
Prevention: a module-scope import of an undeclared package passes silently on whichever
one machine happens to already have it installed and fails everywhere else -- and
nothing in the test suite catches this class of bug, because the suite itself only ever
runs on that same machine. There is no test for "does a clean `pip install .` produce a
bootable app"; the only way this surfaces is someone actually trying a fresh checkout, as
this task's e2e harness boot did. When adding a new module-scope third-party import,
cross-check it against `pyproject.toml`'s `dependencies` list in the same change, since a
passing local test run cannot catch the omission.

## 2026-09-03: Corporate comparison snapshots accumulate a new version on every refresh click

Date: 2026-09-03
Command: manual inspection of `corporate_comparison_snapshots_v3` on the live database.
Failure: the live table held 8 versions of `snapshot_date = 2026-04-23`, seven of them
created within about three minutes of each other. `MSFT` and `IAUM` are byte-identical
across all 8; only the benchmark `^GSPC` moves, by pennies (`dcf_value` 6313.41 ->
6313.14 -> 6313.34 -> 6312.65 -> 6312.59). Nothing raised -- every write succeeded and
was individually correct -- so the only symptom was version bloat silently piling up on
every click of the same refresh button.
Root cause: `_snapshot_version_id` built the identity from `snapshot_taken_at`
(a wall-clock timestamp captured at the top of the request), concatenated with the
universe key. Two calls a minute apart differ only in that timestamp, so every refresh
minted a new primary-key value even when the day, universe, and CAPM assumptions were
identical -- there was no notion of "the same snapshot" to replace.
Fix: `_snapshot_version_id` now keys on INPUTS instead -- `snapshot_date`, `universe_key`,
the assumptions (in their STORED, rounded-percentage form, not the raw decimal argument,
so two equal runs cannot disagree over float noise), and `METRIC_SCHEMA_VERSION` -- with
no timestamp component. A rule comparing OUTPUT figures was considered and rejected: it
would have caught only 3 of the 8 live versions, defeated by the penny-level tick on
`^GSPC` that nobody was actually looking at. The write changed from `INSERT` to
`INSERT OR REPLACE` (the primary key is `(snapshot_version, ticker)`, so a second click
with unchanged assumptions now replaces the row in place instead of raising
`sqlite3.IntegrityError`), and a delete was added for any ticker that has left the
universe under a reused version, so a shrinking universe leaves no orphaned rows.
`snapshot_taken_at` is still recorded in its own column -- only the version *identifier*
dropped it.
Files changed: `apps/api/services/corporate_comparison.py`,
`tests/api/test_corporate_comparison.py`.
Prevention: when a dedupe/identity key is derived from data that includes both
"what changed" and "when it was observed," keying on the latter silently defeats the
former -- prefer keying on the narrowest set of inputs that actually make two writes
the same thing, verified by a test that repeats a write with unchanged inputs and
asserts the identity did not move (verified here by re-adding the timestamp component
and confirming `test_repeating_a_snapshot_with_unchanged_assumptions_does_not_add_a_version`
fails -- though on this Windows sandbox that specific test's own back-to-back calls can
land within one clock tick and coincidentally agree; two sibling tests in the same file,
one using assumptions an hour apart and one asserting the identity's format directly,
independently confirmed the mutation is caught).

## 2026-07-26: Full API suite fails intermittently with unrelated 429s

Date: 2026-07-26
Command: `python -m pytest tests/api -q`
Failure: Full-suite runs intermittently reported 3-5 failed instead of the documented
baseline of 1 failed (only `test_dev_monitor_foundation.py::test_market_data_emits_cache_and_provider_events`
is a known pre-existing failure). The extra failures landed on tests with no
relationship to the change under test -- e.g. `test_portfolio_attribution.py::test_post_report_export_returns_backend_static_content`
and `test_watchlist_resync.py::test_portfolio_preferences_round_trip_total_investment_amount` --
and both passed reliably when run in isolation. The failures themselves were plain
`AssertionError`s on status code (expected 200, got 429), with no log line in the
failing test's own output pointing at rate limiting; the only signal was a
`Global rate limit exceeded for testclient` warning emitted earlier in the same
session, from an unrelated test file.
Root cause: `apps/api/core/middleware.py:75` creates one process-wide
`limiter = RateLimiter(rate=10, capacity=50)` singleton, keyed by client IP.
Every `TestClient` instance in the whole pytest process reports the same IP
(`"testclient"`), so the token bucket is shared and never reset across tests
or files. `tests/conftest.py` had no fixture to reset it. Any test file that
adds enough real HTTP traffic (via `TestClient`) can deplete the shared budget
enough that later, unrelated tests intermittently get 429s instead of 200s --
timing-sensitive (token refill is wall-clock based), so the exact failing set
varied run to run. Route-specific "strict" sub-limiters
(`middleware.py:94-96`, attached lazily as `strict_<client_ip>_<path>` attributes
on the same `limiter` object) are separate `RateLimiter` instances with their
own `clients` dicts and needed clearing too.
Fix: Added an autouse `_reset_rate_limiter` fixture in `tests/conftest.py` that
clears `middleware.limiter.clients` and deletes every `strict_*` attribute on
`limiter` before and after each test. Test-only; `apps/api/core/middleware.py`
(the production rate limiter) was not changed.
Files changed: `tests/conftest.py`
Prevention: Any new test file that exercises HTTP endpoints through `TestClient`
now gets isolated rate-limiter state automatically (autouse, no per-file opt-in
needed). If a future middleware introduces another process-wide singleton keyed
by a fixed test identity (e.g. IP, session id), add a similar reset fixture
rather than working around symptoms by reducing request counts in individual
test files.

## 2026-07-26: Baseline criterion 3 can never pass — point-in-time cache events counted as unfinished spans

Date: 2026-07-26
Command: `python scripts/benchmark_scenarios.py tab_switch --iterations 3`
Failure: The generated baseline report stamps `criterion 3: FAIL` with `partial: True`
on every scenario that touches the cache, which is all of them. Criterion 3 ("no
orphans, no `partial` flags", spec §08.4) is meant to detect an undersized ring
buffer; here it fires on a healthy 918-event buffer with `orphans: 0` and
`truncated: false`. Because the runner previously hardcoded `partial=False`
(`scripts/benchmark_scenarios.py`, pre-fix), the report stamped criterion 3 PASS
unconditionally and this was invisible.
Root cause: `normalize_spans` (`apps/api/services/perf_analysis.py:106`) sets
`partial = event.duration_ms is None`, which is correct for an unpaired
`perf_timer` start event whose terminal was evicted, but wrong for **point-in-time
events that were never spans at all**. `cache.lookup` and `cache.hit` are emitted
once via `emit()` with no `duration_ms` and no `closes_span_id`, so every one of
them becomes a span flagged `partial`. Measured on a 3-iteration `tab_switch` run:
596 of 912 spans flagged partial, of which 592 were `cache.lookup`/`cache.hit` and
4 were `page_load.*` start events. A diagnostic confirmed the ring buffer is not
implicated: `terminals whose start is NOT in slice: 0` for both the cursor-sliced
window and the whole buffer, so nothing was evicted.
The same missing `duration_ms` is why `CacheRow.avg_miss_cost_ms` and
`estimated_time_saved_ms` are always 0.0 — one root cause, two symptoms.
Fix: Two fixes, both narrowing `partial` to its intended meaning:
1. `_span_from` now sets `partial = duration_ms is None and status == "start"`.
   `status="start"` is written at exactly the three start-event emit sites
   (`dev_monitor.perf_timer:461`, `middleware:114` api.request_start,
   `middleware:130` page_load), so it is a precise discriminator. The positive
   form was chosen over excluding a set of terminal statuses because
   `cache.lookup` turned out to carry `status="success"`, not `cache_miss` -- a
   `{cache_hit, cache_miss}` exclusion list would have missed 296 of 592 events.
   All ~8 existing `partial` tests still pass unchanged, since they assert on
   genuine unpaired start events.
2. `middleware.py` now sets `closes_span_id` on the `page_load.*` terminal, on
   both the complete and error paths, by capturing the page_load start event's id
   (`page_load_event_id`). It previously set it only on `api.request_complete`,
   so spec 03.3's pairing fix covered one emit convention and not the other --
   the exact failure mode 03.3 exists to prevent. Beyond `partial`, the unpaired
   page_load start meant its terminal became a *separate* span: `page_load.portfolio`
   reported 6 spans for 3 requests and double-counted its self time in the
   operation ranking the baseline report publishes (1815.3 ms across "6 calls",
   now 1919.6 ms across 3).
The remaining cause of `partial: True` is a separate and larger defect -- see the
entry below on unparented request-level spans.
Files changed: `apps/api/services/perf_analysis.py`, `apps/api/core/middleware.py`,
`scripts/benchmark_scenarios.py` (surfaces the flag instead of hardcoding it),
`tests/api/test_perf_capture.py` (3 regression tests).
Prevention: A success criterion whose inputs are hardcoded literals is not a
criterion. Any criterion the baseline report stamps must be derived from the
analysis DTO that the spec names as its source (§08.4 names `RequestWaterfall`
for criterion 3), so that a red result is reachable. Three of the five criteria
were stamped from hand-rolled or constant values before this was caught.

## 2026-07-26: Request-level spans are unparented, flattening every waterfall and invalidating criterion 2

Date: 2026-07-26
Command: `python scripts/benchmark_scenarios.py tab_switch --iterations 3`, then a
per-request root count via `normalize_spans` / `build_waterfall`.
Failure: For a single `GET /api/v1/portfolio/watchlist` request, **420 of 421 spans
are parent-less roots**: `cache.lookup` x139, `db.select_stocks` x139,
`cache.hit` x139, `db.select_watchlist` x2, and `api.request_start` x1. Only
`api.request_start` should be a root. Consequences:
- Baseline criterion 3 fails permanently via `_build_tree`
  (`perf_analysis.py:231`, `partial = partial or len(roots) > 1`), independently of
  the two `partial` causes fixed above.
- **Criterion 2 is not merely failing, it is meaningless — and reads as a
  flattering PASS.** With >1 root, `breakdown_by_scope` takes its
  `SYNTHETIC_ROOT_ID` branch (`perf_analysis.py:475-483`) and sets `total_ms` to the
  *sum of 420 unrelated root durations* instead of the request's real 587.3 ms.
  `unattributed_ms` is computed against that inflated denominator, so it reports
  0.0 / "PASS" while actually being uncomputable. A criterion that cannot go red is
  not a criterion.
- The dashboard's span-tree panel renders 420 flat siblings under a synthetic
  "(request)" node rather than a tree, and the report's "pct of request" column uses
  the same wrong denominator.
Root cause: spec 03.2 closes the automatic-parent gap by having `perf_timer` set the
`_current_span_id` contextvar, and `emit()` read it when an event has no explicit
`parent_id` (`dev_monitor.py:352`). But the request-level span — the one every other
span in a request should hang from — is emitted by `middleware.py:108` through raw
`emit_performance_event`, not `perf_timer`, so it never sets the contextvar. For the
whole request the ambient span id stays `None`, and every event emitted outside a
`perf_timer` block (all cache events, and `db.*` from `InstrumentedCursor`) is
therefore parented to nothing. The gap 03.2 identifies is closed for nested
`perf_timer` spans and left open at the request root.
Fix: Added `set_current_span_id`/`reset_current_span_id` to `dev_monitor.py`,
mirroring the existing `set_current_request_id`/`reset_current_request_id` pair, and
`middleware.py` now scopes the request span id across the request the same way
`middleware.py:83`/`:270` already scope the request id — set immediately after the
`api.request_start` event is emitted (so it does not parent itself), reset in the
same `finally`. Verified: a `/portfolio/watchlist` request went from 423 roots to
exactly 1, and `RequestWaterfall.partial` from `True` to `False`, so baseline
criterion 3 passes. Full suite unchanged at the same 6 pre-existing failures, 199
passed — the flat-to-nested change broke no existing test or fixture.
Files changed: `apps/api/core/dev_monitor.py`, `apps/api/core/middleware.py`,
`tests/api/test_perf_capture.py` (`test_request_waterfall_has_exactly_one_root`).
Prevention: The acceptance check in spec 03.10 is "an inner span's `parent_id`
equals the outer span's `id`" — satisfied by `perf_timer`-to-`perf_timer` nesting,
which is what the test asserts. It does not cover *directly emitted* events inside a
request, which is the majority of spans by count. A test asserting that a request's
waterfall has exactly one root would have caught this immediately.

## 2026-07-27: `next dev` reached 5 GB and never bound its port — observed once, NOT reproducible

Date: 2026-07-27
Command: `cd apps/web && NEXT_PUBLIC_API_BASE_URL=http://127.0.0.1:8111 npm.cmd exec -- next dev --port 3111`
Failure: The dev server logged `✓ Ready in 1184ms` but never listened on the port
(`curl` returned `http 000`, `Get-NetTCPConnection` showed nothing on 3111). The node
process grew to **5,081 MB**. Free system RAM fell from 7.3 GB to **2.6 GB** and
returned to 7.5 GB the instant the process was killed, so the memory was real and
attributable, not an accounting artifact.
Root cause: **unknown — not reproducible.** Four hypotheses were tested and each was
disproven by measurement:

| Hypothesis | Test | Result |
| --- | --- | --- |
| `/dev/performance` is expensive to compile | clean start, request the page | **OK**, 1,379 MB, served in <3 s |
| Restarting on a just-killed port | kill the listener, restart immediately on the same port | **OK**, bound fine, 1,329 MB |
| `NEXT_PUBLIC_*` change invalidates the build cache and forces a cold rebuild | start with the env var set, request the page | **OK**, 1,474 MB, served in <4 s |
| A `tailwindcss` resolution failure seen in one log | compare logs across runs | **Investigator artifact.** The error appeared only in a run launched via PowerShell `Start-Process`, which ignores `Set-Location`, so npm ran from the repo root and Next resolved from `apps/` instead of `apps/web`. No bash-launched run logged it. |

Leading remaining explanation, untested: two dev servers briefly sharing the single
1.2 GB `.next` cache during a kill-then-restart sequence, or a one-off Turbopack
pathology. Recorded rather than guessed at further.
Fix: None — there is no confirmed defect in this repository to fix. What is confirmed
is an **operational hazard**: a `next dev` that fails to bind does not exit. It keeps
running, holds gigabytes, and is invisible unless you check, because the log still
says "Ready".
Files changed: none (record only).
Prevention: After starting the dev server, assert something is actually listening on
the port rather than trusting the "Ready" line — they are not the same claim. When
killing dev servers, verify the process count afterwards; `taskkill //F //PID` via
`ps -W` has silently failed in this environment, whereas
`Get-Process node | Stop-Process -Force` works. A `run moneyview` preflight that
detects and clears orphaned `next dev` processes would turn this from a silent
multi-gigabyte leak into a startup message.
Correction to earlier figures in this session: `next dev` steady state is **~1.3-1.5 GB**
across its four processes, not the ~940 MB first reported from a home-page-only
measurement. Backend (uvicorn + app) is ~156 MB, plus up to ~128 MB when the dev
monitor ring buffer fills.

## 2026-07-27: Concurrent baseline runs silently overwrite one report, producing a plausible but false baseline

Date: 2026-07-27
Command: `python scripts/benchmark_scenarios.py` (three overlapping invocations)
Failure: Three full baseline runs executed concurrently and all wrote to the same
`docs/perf/2026-07-27-baseline.md`, last writer winning. The surviving report looked
complete and well-formed, with every criterion stamped — but every timing figure in it
was measured while one or two identical benchmarks contended for the same CPU, network
and SQLite file. Detected by reading the same file twice minutes apart and getting
different numbers for one scenario: `comparison_138` showed
`247.2ms -> 245.2ms -> -0.8%` and then `252.2ms -> 239.1ms -> -5.2%`. A report that
changes when nothing re-ran it is not a baseline.
Root cause: two independent gaps.
1. `main()` writes to a date-stamped path with no lock, no uniqueness and no
   check for a running instance, so concurrent runs clobber each other in silence.
2. Operator error compounded it: `taskkill //F //PID` via `ps -W | awk '{print $1}'`
   did not actually terminate the runs. The kill reported
   `killed; remaining: 2`, which was misread as unrelated leftover processes rather
   than as the kill having failed. Two runs believed to be dead ran to completion
   (both `EXIT=1`). `Get-Process python | Stop-Process -Force` worked where taskkill
   did not.
Fix: Not yet fixed in the runner. Immediate remedy was to kill all Python processes
via PowerShell, verify a count of exactly 0, relaunch a single run, and verify a count
of exactly 1 before trusting anything.
What survived the contamination: structural properties of the span tree are unaffected
by CPU contention, so these findings stand — criterion 3 PASS on all five scenarios
(orphans 0, partial False), `overlap_detected: True` on all five, scope percentages
summing to 162.9% on `comparison_138`, and the statement cache hit rate of 94%
(223 hits / 14 misses). Only the millisecond values are void.
Files changed: none yet (record only).
Prevention: A benchmark that writes a committed artifact must refuse to run
concurrently — an exclusive lockfile, or a PID/started-at header the reader can check.
Separately: after issuing a kill, assert the process count is zero rather than reading
a non-zero remainder as unrelated. "Probably not mine" is not verification.

## 2026-07-27: Two-pass overhead yields negative percentages because in-process caches carry across passes

Date: 2026-07-27
Command: `python scripts/benchmark_scenarios.py`
Failure: Criterion 1 reported **negative overhead** — `comparison_138` at -0.8% then
-5.2%, `tab_switch` at -0.8%, `attribution_138` at -11.4% on an earlier run. The
report stamped these as `PASS`, since -5.2% is comfortably under the 3% budget.
Instrumented code cannot be faster than uninstrumented code; a negative figure means
the measurement is invalid, yet it reads as the best possible result.
Root cause: spec 08.3 defines `overhead_pct = (p50_B - p50_A) / p50_A * 100` with pass
A (flag off) run before pass B (flag on). Both passes run in **one process**, and the
process holds caches that outlive a pass: `_YAHOO_STATEMENT_CACHE`,
`_provider_fetch_cache`, SQLite page cache, and imported-module state. Pass A therefore
pays cold-cache costs that pass B inherits warm, so the ordering alone biases B faster.
The per-pass warm-up call reduces this but cannot remove it, because the warm-up only
warms what that one scenario touches, and the first pass of the first scenario warms
the process for everything after it. The formula assumes the two passes are independent
samples; sequential passes sharing a process are not.
Fix: Not yet fixed. Recommended: keep one warm-up before both passes, then
**interleave** iterations A/B/A/B rather than running all of A then all of B, so any
monotonic drift (cache warming, thermal, background load) cancels between the two
arms instead of accruing entirely to the first. Running each pass in a fresh
subprocess is the stricter alternative but pays the ~6 min cold statement sweep twice.
Files changed: none yet (record only).
Prevention: A criterion whose failure mode is a *better-looking* number is dangerous.
Guard the sign as well as the magnitude: a negative overhead should stamp the
measurement invalid rather than PASS, in the same way spec 08.4 treats an over-budget
overhead as making the report untrustworthy.

## 2026-07-26: Statement cache has TWO independent 0%-hit-rate causes — TTL shorter than the sweep, and maxsize smaller than the universe

Date: 2026-07-26
Command: `python scripts/benchmark_scenarios.py` (full baseline; surfaced while
measuring `comparison_138`)
Failure: The Yahoo statement cache achieved **587 misses and 0 hits** across a full
baseline run — a 0% hit rate, with not one `cache_hit=true` line in 4.7 MB of logs.
Every iteration of `GET /corporate/comparison?mode=live` re-fetched all 138 tickers
live from Yahoo at ~2.5 s each.
Root cause: arithmetic, not a bug in the cache itself — and there are **two
independent causes, either one sufficient on its own** to force 0%:

**(1) TTL (300 s) is shorter than one sweep (357 s).**
`YAHOO_STATEMENT_CACHE_TTL_SECONDS` defaults to **300 s**
(`corporate_statement_metrics.py:29`), and `_YAHOO_STATEMENT_CACHE` is a module-level
`TTLCache` (`:31`) checked again by hand against the same 300 s (`:122`). But one
serial sweep of the 138-ticker watchlist takes **357 s** — measured from the first to
the 138th `cache_hit=false` line, 23:04:24 to 23:10:21. The sweep is 57 s longer than
the TTL, so ticker #1's entry has already expired by the time ticker #138 is fetched,
and the next request misses on all 138 again.

**(2) `maxsize` (48) is smaller than the universe (139).**
`YAHOO_STATEMENT_CACHE_MAXSIZE` defaults to **48** (`:30`). A 138-ticker sweep
therefore evicts its own first ~90 entries before it finishes, so capacity alone
defeats any TTL however long. This was found only after raising the TTL to 86400 s
produced *still* 0 hits / 539 misses — proof the two causes are independent.
Verified at runtime: `TTL=86400, MAXSIZE=48`.

**The cache cannot produce a hit for a full-universe fan-out; it is structurally
impossible at these defaults, not mistuned.** It only ever helps a single-ticker
request repeated inside 5 minutes. Neither `48` nor `300` was ever derived from the
universe size or the sweep duration.
With both raised (`ttl=86400`, `maxsize=4096`) the same fan-out measured a **94% hit
rate — 223 hits / 14 misses**, and `comparison_138` fell from a ~357 s cold sweep into
the hundreds of milliseconds warm.
This is a production defect, not a benchmark artifact, and it is a strong candidate
for the root cause of reported symptom S2 (spec 01.1): every `mode=live` comparison
costs 138 serial live fetches, ~6 minutes, with zero cache benefit no matter how
often it is called.
Fix: Partially fixed 2026-07-28 — option (a), applied to the defaults rather than left to
an env var, because the defaults are what production runs. TTL 300s -> 86400s and maxsize
48 -> 4096, both now carrying the derivation in a comment: TTL must exceed the 357s sweep,
maxsize must exceed the 139-ticker watchlist. Two tests in
`tests/api/test_corporate_metric_audit.py` pin those invariants and were verified to fail
at the old values.

Fully resolved 2026-07-28 by moving statements into the acquisition layer: the TTLCache
is deleted and the local store is the only cache, so the two-layers-with-different-
invalidation problem no longer exists. Options (b) and (c) are both satisfied -- bundles
persist to SQLite and survive restarts, and the comparison fan-out no longer requires
live statements.
**What this does not fix** (written 2026-07-28 against the partial fix; superseded by the
paragraph above, and kept for the record rather than as a statement of current behaviour):
the cache is a module-level `TTLCache`, so a process restart still costs one cold ~357s
sweep. Options (b) persist statement bundles to SQLite and (c) make the comparison fan-out
not require live statements remain open, and both belong to sub-project 2, which owns the
per-ticker cache and on-demand loading.
**What the longer TTL costs:** the bundle carries yfinance `info`, and `market_cap` is read
from it (`corporate_statement_metrics.py:1483`) into the WACC capital-structure weights
(`:1170`), so those weights can now be built from a market cap up to a day old. Accepted
because every price input in this app is a daily bar, so finance-logic.md's "use market
values for capital structure" is still satisfied with yesterday's close. The clean fix is
to split statements (quarterly) from quote-derived fields (intraday) into separate
freshness classes; bundling them is what forces one TTL to serve both.
Files changed: `apps/api/services/corporate_statement_metrics.py`,
`tests/api/test_corporate_metric_audit.py`.
Prevention: A TTL cache in front of a serial fan-out must have a TTL longer than the
fan-out takes to complete, or its hit rate is zero by construction. Any TTL guarding
a batch operation should be asserted against the measured duration of that batch. A
hit-rate assertion on `cache_effectiveness` output for the comparison path would have
caught this — and would have been visible from day one had the baseline runner's cache
section (spec 08.1, omitted until today) been present.

## 2026-07-26: page_load spans duplicate the api.request interval, so criterion 2 reports a sentinel as a PASS

Date: 2026-07-26
Command: `python scripts/benchmark_scenarios.py tab_switch --iterations 3`
Failure: With the waterfall correctly nested (see the entry above), the baseline
report shows `overlap_detected: True` and scope percentages that sum to 110.8%
(`page_load` 98.8% + `db` 10.9% + `api` 1.1%), violating spec 04.12's "percentages
sum to <= 100%". Because spec 04.7 forces `unattributed_ms = 0` whenever overlap is
detected, **criterion 2 prints `unattributed 0.0 / PASS` when the true figure is not
computable.** This is the same trap as the hardcoded `partial=False`: a criterion
that reads green for a reason unrelated to the thing it measures. Criterion 2 has now
been un-trustworthy for three distinct reasons in one session, each hidden by the
previous one.
Root cause: `middleware.py` emits a `page_load.<component>` span whose duration is
computed from the same `process_time` as `api.request_complete` — the two spans cover
the *identical* interval for the same request — and parents page_load under
`api.request_start`. Self time is total minus children's totals, so a child that is
exactly as long as its parent's whole window consumes the entire budget: `page_load`
takes ~100% of self time, and the `db.*` spans (siblings of page_load, also children
of the request) add their self time on top, pushing the sum past the root total.
`api.request_*` and `page_load.*` are two labels for one interval, not a parent and a
child. Spec 03.5 lists them as separate span rows (#1 and #9) without noting that the
server-side page_load event measures nothing the request span does not.
This was previously masked: before the request span became the ambient parent, 420 of
421 spans were roots, so `breakdown_by_scope` used its synthetic-root denominator
(the sum of all root durations) — a number large enough that no overlap was ever
detected. Fixing the parenting made a pre-existing double-count visible.
Fix: **RESOLVED — see the "Fixed in `f1484b9`" paragraph below.** At the time of writing:
not fixed — needs a spec decision on what the server-side `page_load` span is
for. Options: (a) drop it and derive page-load grouping from the `request_group`
metadata already on the request span, since the frontend's `useDevMonitorPageLoad`
emits the real multi-request page-load span; (b) keep it as a grouping label excluded
from self-time accounting; (c) keep it and have `breakdown_by_scope` treat
same-interval parent/child pairs as one span.
Files changed: none (record only).

**Fixed in `f1484b9`** ("remove same-interval span duplication, making criterion 2
measurable") — option (a). The server-side `page_load.<component>` span is gone from
`middleware.py`; `page_load` survives only as a scope name in the allowed-scopes literal
(`schema_parts/dev_monitor.py:19`), which is what the frontend's `useDevMonitorPageLoad`
emits against, and that one measures a real multi-request interval the request span does
not cover. Verified 2026-08-06: no `page_load` emission remains anywhere in `apps/api`.
This "Fix:" line was left reading "Not fixed" for that whole period.
Prevention: Two spans that measure the same interval will always break self-time
accounting, whatever their nesting. A span map should state, per span, which interval
it owns exclusively — and spec 04.12's "percentages sum to <= 100%" check should run
against a real captured request, not only hand-built fixtures, since the hand-built
trees in the unit tests never contained a same-interval pair.

## 2026-07-26: RecursionError in waterfall truncation on a deep non-bushy tree

Date: 2026-07-26
Command: `python -m pytest tests/api/test_perf_analysis.py -q`
Failure: `test_truncation_falls_back_to_subtree_collapse_for_non_bushy_trees` fails
with `RecursionError: maximum recursion depth exceeded` at
`apps/api/services/perf_analysis.py:328` in `_to_node`. Reproduces when the test
runs alone, so it is not test-ordering or stack-depth sensitive. Verified
pre-existing at commit `196c565` by stashing unrelated working-tree changes and
re-running.
Root cause: `_to_node`, `_assign_self_ms`, `_assign_offsets` and `_flatten`-style
tree walks in the waterfall builder are all plain recursion, one Python frame per
span of depth. A deep non-bushy tree (a long parent→child chain rather than a wide
fan-out) exceeds CPython's default 1000-frame limit well before
`WATERFALL_SPAN_CAP = 2000` spans is reached, so the truncation path this test
exercises raises before it can collapse anything. The cap bounds span *count*, not
tree *depth*.
Fix: **RESOLVED — see the "Fixed in `d7ada0b`" paragraph below.** At the time of writing:
not fixed here — out of scope for Task 13, which only surfaced it while
verifying that the perf suite was green. Belongs to Task 6 (spec §04.10).
Files changed: none (record only).

**Fixed in `d7ada0b`** ("convert the remaining perf_analysis tree walkers to explicit
stacks"), as Task 6 predicted. `_to_node`, `_assign_offsets`, `_assign_self_ms` and
`_depth_map` are all explicit-stack walks now, each carrying a docstring naming this
failure, and `test_a_chain_far_deeper_than_the_recursion_limit_truncates_instead_of_raising`
pins a depth-2000 chain — past the reach of every one of them at CPython's 1000-frame
default. Verified 2026-08-06: `tests/api/test_perf_analysis.py` is 45 passed.
This "Fix:" line was left reading "Not fixed" for that whole period.
Prevention: This corrects an earlier claim in this session that the full-suite
baseline was "1 known failure". Verified by stashing: `python -m pytest tests/api -q`
reports **6 pre-existing failures** at `196c565` — this one, the known
`test_market_data_emits_cache_and_provider_events`, plus
`test_corporate_companies_registry.py::test_corporate_companies_includes_all_stock_targets_json_entries`
and three in `test_stock_price_lookup.py`. Only this one lies inside the
perf-instrumentation work; the other four are unrelated and untouched. A
depth-bounded walk (explicit stack, or a
depth cap that emits `CollapsedNode` at the depth limit the same way the span cap
does) would make the truncation contract hold for chains as well as fan-outs.

## 2026-07-26: GET /api/v1/market/indices 500s on a NaN/Inf value

Date: 2026-07-26
Command: `python scripts/benchmark_scenarios.py tab_switch` (surfaced while building
the perf-instrumentation baseline runner; also reproducible via any client hitting
`GET /api/v1/market/indices` when live data yields a non-finite float).
Failure: The endpoint returned `status=500` with
`ValueError: Out of range float values are not JSON compliant`, raised from
`starlette/responses.py` `render()` → `json.dumps(..., allow_nan=False)`. The 500 is
data-dependent and transient: a later request for the same route returned 200 once
the offending index's live data no longer contained a NaN.
Root cause: The route (`apps/api/routes/market.py:18`, `get_all_indices`) returns
`_svc.get_all_indices()` through FastAPI's default `JSONResponse`, whose stdlib
`json.dumps` runs with `allow_nan=False`. When live market data produces a NaN/Inf
in any index card field (e.g. a percentage delta computed against a zero/empty
prior close, or a sparkline point with no data), serialization raises and the whole
response 500s. This is the same NaN/Inf hazard the compute-boundary serializer
(spec §A-3, `apps/api/compute/serialization.py`) was built to neutralize, but that
serializer guards only the compute-tier path -- ordinary web routes like
`/market/indices` do not pass through it and have no NaN sanitization.
Fix: **RESOLVED — see the "Fixed 2026-08-06" paragraph below.** At the time of writing:
not fixed here -- out of scope for the perf-instrumentation task (Task 13),
which only surfaced it. The benchmark runner was made resilient to it via
`TestClient(app, raise_server_exceptions=False)` so a transient 500 on one surface
does not abort a whole baseline run. The underlying route bug remains open.
Files changed: none (record only). Runner hardening in
`scripts/benchmark_scenarios.py`.
Prevention: Web routes that serialize live-derived floats should sanitize NaN/Inf
before returning (reuse the A-3 sentinel serializer, or a shared response class
that replaces non-finite floats with null), rather than relying on each route to be
NaN-free. A route-level test that feeds a NaN through `/market/indices` and asserts
a 200 with nulls (not a 500) would catch regressions.

**Fixed 2026-08-06, with a correction to the diagnosis above.** Writing the suggested
regression test found that `/market/indices` no longer reproduces: it declares
`response_model=List[IndexQuote]`, and FastAPI serializes those through pydantic's own
JSON writer, which emits `null` for non-finite floats and never reaches Starlette's
`json.dumps`. Whether that was true on 2026-07-26 or arrived with a later dependency bump
is not recoverable from the repo -- either way the entry's "the underlying route bug
remains open" had been false for some unknown period, and re-reading the entry could not
have revealed that. Only executing the test it asked for did.

The hazard itself was real and still live, one layer over: the protection comes from the
`response_model=`, not from the route or the data. Of 56 routes, 8 declare no
`response_model`, and 3 of those return live-derived floats -- `POST /corporate/dcf/{ticker}`,
`/corporate/metrics/{ticker}/history`, `/corporate/metrics/{ticker}/quarterly-statements`.
A NaN in any of them still 500'd, confirmed by test before the fix with the same
`ValueError: Out of range float values are not JSON compliant` traceback.

Fixed by the shared response class this entry's own Prevention section proposed:
`apps/api/core/responses.py` defines `NonFiniteSafeJSONResponse`, which replaces non-finite
floats with `null` and is now the app's `default_response_class`. That makes both kinds of
route agree instead of leaving the outcome to whether a route happens to declare a model.
`allow_nan=False` is kept in the renderer so anything the walk misses still raises rather
than emitting a bare `NaN` token.

Null, not 0.0: `guideline/sop/finance-logic.md` prohibits standing a real figure in for an
absent one, and a NaN delta rendered as 0.0% would read as "unchanged". This is also why
the web boundary does not reuse the compute boundary's sentinel encoder -- that value has
to survive a round trip back into a pydantic model, whereas this one is read by a
TypeScript client that expects a number or null.

Files changed: `apps/api/core/responses.py` (new), `apps/api/main.py`,
`tests/api/test_nonfinite_json_boundary.py` (new).
Prevention (revised): the original Prevention was right about the fix and wrong about the
verification -- it proposed testing `/market/indices`, the one route that was already
immune, so that test would have passed on day one and proved nothing. When a defect is a
serialization-boundary property rather than a route's own logic, the test has to target
what actually decides the outcome. Here that is the presence of a `response_model`, so the
regression test exercises a route without one. Both cases are pinned, so a future
dependency bump that changes either path fails a test instead of changing behaviour
silently.

## 2026-07-27: Watchlist upsert scheduled a live acquisition on every metadata/weight edit

Date: 2026-07-27
Command: code review of Task 8 (`git diff 1eb6d5d..754f3b4`); no test failed
Failure: Silent. `POST /api/v1/portfolio/watchlist` spawned an unbounded daemon thread
(`apps/api/services/acquisition/runner.py:120`) on **every** call, each thread making two
live provider calls (`latest_action_date` + `fetch_bars`). Nothing errored -- the route
returned 200 immediately after its SQLite write, and the fan-out happened after the
response.
Root cause: the endpoint is named and documented as "add or update" and is an
`INSERT OR REPLACE` upsert, but the trigger was wired as if it were an add-only route.
The web client uses the same endpoint for pure metadata and weight edits
(`apps/web/app/portfolio/page.tsx:1497` `persistWatchlistItem`), including two loops that
POST once per holding: "normalize allocations" (`:1714`) and the allocation auto-save
(`:1789`). One bulk allocation edit on an N-holding portfolio therefore became N
concurrent live fetches -- against a rule `apps/api/services/acquisition/sources/bars.py:3-5`
states explicitly, because concurrent live fetching had already earned a Yahoo rate limit
that invalidated a day of measurements during sub-project 1.
Fix: `upsert_watchlist_item` now SELECTs the ticker inside the existing transaction before
the `INSERT OR REPLACE` and schedules acquisition only when the row is genuinely new.
Regression test: two POSTs for one ticker (the second changing weight) must schedule
exactly once, and must still persist the edit.
Files changed: `apps/api/routes/portfolio.py`, `tests/api/acquisition/test_triggers.py`
(commit 95c3739).
Prevention: when attaching a side effect to an HTTP route, check what the **client**
actually calls it for, not what the route is named. An upsert reached by an edit loop is a
fan-out multiplier. Any new trigger that spawns a thread per request needs a test that
calls the route twice and asserts the side effect fired once.

## 2026-07-27: Retiring a watchlist ticker advanced the freshness clock, silently suppressing re-acquisition

Date: 2026-07-27
Command: code review of Task 8 (`git diff 1eb6d5d..754f3b4`); no test failed
Failure: Silent, and only observable a boundary window later. Remove a ticker, re-add it
the same UTC day, and acquisition reported `skipped=True` and fetched nothing, while
`acquisition_state.status` still read `'retired'` for a ticker that was back on the
watchlist. Worst case: add a new ticker -> the background `acquire` raises before writing
any state (swallowed at `runner.py:117`) -> delete -> re-add -> the ticker holds zero bars
until the next 00:00 UTC, with nothing asking again.
Root cause: `retire_subject` called `record_check`, which stamps `last_checked_at = now`
(`apps/api/services/acquisition/state.py:84-93`). `needs_acquisition`
(`apps/api/services/acquisition/freshness.py:18-20`) reads nothing but `last_checked_at`,
so the stamp is indistinguishable from a successful ask. Semantic mismatch: `record_check`
means "we asked the provider", and retiring is not an ask -- it was reused because it was
the only writer that set a status without touching coverage.
Fix: added `record_retired(data_class, subject)` to `state.py`, an upsert that sets
`status = RETIRED` and `detail = NULL` and touches none of `last_checked_at`,
`last_success_at`, `covered_from`, `covered_to`. `retire_subject` calls it. Three
regression tests: the timestamp is unchanged after a prior check; a never-seen subject
still reports `needs_acquisition is True`; a prior success keeps its coverage.
Files changed: `apps/api/services/acquisition/state.py`,
`apps/api/services/acquisition/runner.py`, `tests/api/acquisition/test_state.py`
(commit 95c3739).
Prevention: the boundary-based design makes `last_checked_at` the single input to every
freshness decision, so any writer that sets it is asserting "the provider was asked".
Before reusing a recorder, check whether its *name* is true of the new caller. When a
field governs a decision alone, its writers should be enumerable and each one justified.

## 2026-07-27: Corporate-action refetch started at today-10y, leaving the head of the series on the old adjustment factor

Date: 2026-07-27
Command: whole-subsystem review of the Phase 1 acquisition path; no test failed
Failure: Silent and progressive. On a split or dividend, `acquire` correctly chose a full
refetch over a delta append, but the refetch did not reach the start of the stored series.
Every day between the original backfill and the corporate action, the un-refetched head
grew by one day. Those rows kept the pre-action adjustment factor while everything after
them was rewritten with the post-action one, so a single series held two adjustment bases
with no marker at the seam. `record_success`'s `MIN()` then preserved the older
`covered_from`, so the state row went on asserting a continuous, consistently-adjusted
series over rows that were not. It degrades returns, volatility, and every DCF input built
on them, and it looks like data rather than like an error.
Root cause: `plan_range` returned `FetchRange(_backfill_start(today, backfill_years), ...)`
for the `full_refetch` branch, ignoring `state.covered_from`. `_backfill_start` is relative
to *today*, but `covered_from` was `today - 10y` as of the day of the ORIGINAL backfill, so
the two drift apart by exactly the age of the stored series.
Fix: the `full_refetch` branch now starts at
`min(state.covered_from, _backfill_start(today, backfill_years))` -- `min` rather than
`covered_from` alone so a subject with shallower-than-ten-year coverage is still refetched
to the full backfill depth rather than truncated to whatever happens to be stored. Two
regression tests cover both directions. `test_runner.py`'s existing corporate-action test
had encoded the bug: its fixture seeded `covered_from=2016-01-01` while asserting the
refetch started at `2016-07-27`; the assertion was corrected, not the fixture.
Files changed: `apps/api/services/acquisition/ranges.py`,
`tests/api/acquisition/test_ranges.py`, `tests/api/acquisition/test_runner.py`.
Prevention: when a code path exists to restore a global invariant (here: one adjustment
basis per series), its range must be derived from what is stored, never from a window
recomputed against the current date. A test whose fixture and assertion disagree about the
same quantity is asserting the implementation, not the intent -- treat that mismatch as a
finding rather than reading past it.

## 2026-07-27: fetch_bars zeroed dividends and stock_splits, erasing them on every acquisition

Date: 2026-07-27
Command: whole-subsystem review of the Phase 1 acquisition path; no test failed
Failure: Silent data destruction on the write path. `stocks.dividends` and
`stocks.stock_splits` were reset to `0.0` for every date an acquisition touched. Worst
case is the exact case this subsystem cares about: a split triggers a full refetch, the
refetch rewrites the whole series, and the record of the split that caused it is wiped
from every row in the process.
Root cause: `fetch_bars` built each `StockOHLCV` from Open/High/Low/Close/Volume only and
left `dividends` and `stock_splits` at their schema defaults of `0.0`
(`apps/api/models/schema_parts/market.py:34-35`), even though `yfinance.Ticker.history()`
returns `Dividends` and `Stock Splits` columns in the same frame. `_save_ohlcv_rows`
(`apps/api/services/market_data.py:980-990`) writes both columns with `INSERT OR REPLACE`
against `UNIQUE(ticker, date)`, so the whole row is replaced -- the defaults were persisted
over real values rather than being ignored as unset.
Fix: `fetch_bars` now carries `Dividends` and `Stock Splits` through, defaulting to `0.0`
only when the columns are genuinely absent (index frames have neither). Two regression
tests: values are carried through, and an action-free frame still yields zeros without
raising.
Files changed: `apps/api/services/acquisition/sources/bars.py`,
`tests/api/acquisition/test_bars_source.py`.
Prevention: a model default is not "leave this alone" when the persister uses
`INSERT OR REPLACE` -- it is a value that gets written. When adding a producer for an
existing table, enumerate every column the persister writes and confirm the producer
populates each one, not just the ones the new feature reads.

## 2026-07-28: Deep span trees crashed /dev/perf analysis instead of truncating

Date: 2026-07-28
Command: `python -m pytest tests/api -q`
Failure: `test_truncation_falls_back_to_subtree_collapse_for_non_bushy_trees` failed with
`RecursionError: maximum recursion depth exceeded` at `apps/api/services/perf_analysis.py:335`.
The user-visible defect: a request producing a deep, narrow span tree crashed waterfall
analysis rather than truncating it -- the exact outcome the truncation path exists to
produce. The test had been carried as a known failure across several branches without being
diagnosed.
Root cause: `perf_analysis.py` contained five recursive tree walkers. `_to_node` spent two
Python frames per level -- the call plus its list comprehension's own frame -- so a 668-level
chain reached ~1,336 frames against CPython's 1,000-frame default. `_assign_self_ms`,
`_assign_offsets` and `_depth_map` walk the same depth at one frame per level and merely had
not reached their own ceiling yet; measured max depth on the failing input was 701 for each.
Fix: all four converted to explicit-stack iterative traversals, preserving each one's
sequencing contract -- post-order with an overlap accumulator for `_assign_self_ms`,
pre-order for `_assign_offsets`, and exact DFS append order for `_depth_map`, which
`_truncate` consumes positionally. `_subtree_size` was left recursive: it is only ever
invoked on already-collapsed subtrees, measured at depth 1. Regression test builds a
depth-2,000 chain, which fails on all four walkers before the change.
Files changed: `apps/api/services/perf_analysis.py`, `tests/api/test_perf_analysis.py`.
Prevention: recursion depth in a tree walker is bounded by input, not by code review.
When a module walks user- or telemetry-shaped trees, frames-per-level is the number that
matters and it is not visible from reading one function -- the comprehension inside
`_to_node` doubled it invisibly. Prefer explicit stacks for any traversal whose depth is
attacker- or workload-determined, and measure depth rather than assuming it.

## 2026-07-28: Four tests never executed on any machine without an `E:` drive

Date: 2026-07-28
Command: `python -m pytest tests/api -q`
Failure: Four tests in `test_corporate_companies_registry.py` and
`test_stock_price_lookup.py` errored in setup rather than failing an assertion, and were
carried in the branch baseline as part of "6 known failures". Because they died before
reaching their bodies, their assertions had never run -- on any machine, including the one
where the path existed, nothing verified that the code under test was correct. A setup
error and a real failure look nearly identical in a `-q` summary line, which is why this
survived several branches.
Root cause: both files built their temp directory under a hardcoded `E:\MoneyView` root via
private helpers that also called `tempfile._get_candidate_names()`. The drive letter is one
developer's machine; the private tempfile API is not a supported interface.
Fix: both files take pytest's `tmp_path` fixture. The private helpers and the `tempfile`
import were deleted.
Files changed: `tests/api/test_corporate_companies_registry.py`,
`tests/api/test_stock_price_lookup.py`.
Prevention: an errored test is not a failing test -- it is an *unrun* test, and a baseline
that counts the two together hides how much of the suite is dead. Never hardcode an absolute
path in a test; `tmp_path` exists for exactly this. When adopting an inherited baseline of
known failures, check whether each one fails in its body or dies in setup before agreeing to
carry it.

## 2026-07-28: The API test suite read the developer's real database, so results depended on the machine

Date: 2026-07-28
Command: `python -m pytest tests/api -q`
Failure: `test_dev_monitor_foundation.py::test_market_data_emits_cache_and_provider_events`
and two tests in `test_perf_capture.py` traded places depending on execution order -- one
set passed only when the other ran first. Every failure was a plain assertion error with no
indication that machine state was involved. The suite took 403 seconds.
Root cause: nothing pointed `apps/api/services/db.py`'s `_DB_PATH` away from
`data/processed/moneyview.db`, so every test read one developer's real data -- 142 tickers
and 1,307 AAPL rows, empty on a fresh clone. A test asserting "this fetch was live" then
passed or failed on whether some earlier test had warmed that shared cache, not on the code.
The same shared cache also hid real network traffic: once the database was isolated, a
single `/api/v1/portfolio/watchlist` request in `test_perf_capture.py` missed cache on every
ticker and fetched live yfinance data, emitting 3,889 dev-monitor events instead of 440 and
evicting `api.request_start` from the fixed `recent(limit=N)` windows two tests read.
Fix: `tests/conftest.py` gained an autouse `_isolated_db` fixture pointing `_DB_PATH` at
`tmp_path`, with a `virgin_db` marker for the one migration test that needs an isolated but
uninitialised file. `test_perf_capture.py` serves the watchlist from canned bars.
`MONEYVIEW_DISABLE_STARTUP_JOBS` stops the lifespan's live-data warmers under pytest.
Files changed: `tests/conftest.py`, `pyproject.toml`, `tests/api/test_corporate_comparison.py`,
`tests/api/test_perf_capture.py`, `apps/api/main.py`, `tests/api/test_startup_jobs_gate.py`.
Prevention: the diagnosis here took far longer than the fix because the evidence -- a 403s
runtime and two failures that alternated -- was ambient rather than reported. Both invariants
are now enforced in `tests/conftest.py` instead of trusted: `_forbid_the_real_database`
fails any test that opens the production SQLite file, and `_forbid_network` fails any test
that resolves or connects to a non-loopback host. Both were verified against a deliberately
violating test before being committed. Checking a file's mtime by hand after a run, or
inferring hermeticity from wall-clock time, is not a control.

## 2026-07-29: The suite's network guard was blind to yfinance's actual transport

Date: 2026-07-29
Command: `python -m pytest tests/api/test_corporate_metric_audit.py -q` (the RED step of
Task 7 of the statements-acquisition plan)
Failure: Silent, and the worst shape -- no failure at all. A test that called the old
`get_yahoo_statement_bundle` reached the **live Yahoo API** and came back with a real HTTP
404, while `tests/conftest.py`'s session-scoped `_forbid_network` fixture was active and
reported nothing. The fixture exists precisely to make "no test may make a network call"
enforced rather than asserted, and it had been treated as proof: on 2026-07-28 a 274-test
run under a throwaway no-network plugin reported "0 blocked attempts", which was read as
evidence that no test touches the network. It was evidence of no test touching a **socket**.
Root cause: `_forbid_network` patches `socket.socket.connect`, `socket.socket.connect_ex`
and `socket.getaddrinfo`. yfinance 1.2.0 does not use any of them -- its HTTP transport is
`curl_cffi` 0.13/0.15, which drives libcurl through cffi and never enters Python's `socket`
module. Every one of the three patches is structurally incapable of seeing a yfinance
request. The guard was not weak, it was aimed at the wrong layer, and nothing in a green
suite could reveal that: the guard's silence is identical whether no call was made or a
call was made through a path it cannot observe.
Fix: patch `curl_cffi.Curl.perform` in the same fixture and refuse it outright. Nothing in
this project uses curl_cffi for anything local, so no allowlist is needed -- any call
through it is a network call. Guarded with `try: from curl_cffi import Curl / except
ImportError` since curl_cffi arrives only as a yfinance dependency, and restored after
`yield`.

**Correction, 2026-07-31.** This entry originally claimed `perform` was "the single
chokepoint every curl_cffi request funnels through, sync or async, so it covers
`requests.Session`, `AsyncSession` and raw `Curl` alike." That was asserted, not verified,
and it is false. In curl_cffi 0.13.0 `Curl.perform` is called only from the **sync**
`Session` (`requests/session.py:593,640`) and `websockets.py:358`; `AsyncSession` (which
begins at `session.py:685`) dispatches through `AsyncCurl.add_handle`
(`session.py:1025,1069` -> `aio.py:237`) and never calls `perform`. The async path was
therefore still open, and libcurl opens its socket in C so the three socket patches could
not see it either. The fixture now also patches `AsyncCurl.add_handle`, and
`test_an_async_curl_cffi_request_is_refused` pins it -- mutation-verified: with the
`add_handle` patch removed the test fails and the request goes out. Note what happened
here: this entry's own closing lesson is "confirm the code you mean to block actually
travels through the layer you patched," and the Fix paragraph directly above it then made
exactly that unverified claim about a second layer.
Files changed: `tests/conftest.py`, `tests/api/test_suite_guards.py` (new).
Prevention: the guards are now tested rather than assumed. `tests/api/test_suite_guards.py`
asserts that a public-host socket connect, a public-host DNS resolution, and a `curl_cffi`
request are each refused, and that loopback still works (`find_available_port` in
`apps/api/main.py` depends on it). The curl_cffi test was mutation-verified: with
`Curl.perform = guarded_perform` removed from the fixture, it fails with "DID NOT RAISE"
and the request goes out to the network, so it cannot pass vacuously.
The general lesson is broader than curl_cffi: a guard that patches a *mechanism* only
covers callers that use that mechanism. Before trusting one as proof of an invariant,
confirm the code you mean to block actually travels through the layer you patched --
"nothing was blocked" and "nothing was attempted" are indistinguishable from the outside.

## 2026-07-31: The local statement store's frames were unreadable by the metric layer

Date: 2026-07-31
Command: `python -m pytest tests/core_finance/ tests/api/ -q` (376 passed -- the suite was
green throughout, which is the point of this entry)
Failure: Silent, and total. After the statements-acquisition branch rewired corporate
metrics to read the local store instead of a live provider fetch, every statement-derived
metric -- growth, ROIC, WACC, debt ratio, reinvestment, FCFF, innovation -- silently fell
back to deterministic assumptions for every ticker, no matter how much data acquisition
had correctly stored. Nothing raised. The metric audit continued to report
`source_mode="yahoo_finance"`, claiming statement provenance for figures that were entirely
fallback. Reproduced end to end with a five-year store round trip: `revenue_years=[]` while
the rows sat correctly in SQLite.
Root cause: `apps/api/services/acquisition/store.py:_frame` labelled DataFrame columns with
`period_end`, which SQLite returns as TEXT. The metric layer takes the period off the column
label with `_safe_statement_year`'s `int(getattr(date_index, "year", 0))`
(`corporate_statement_metrics.py:149-153`). A `str` has no `.year`, so it returned `0`, and
`_statement_year_value_items` then dropped every row as older than
`YAHOO_STATEMENT_START_YEAR`. The pre-branch bundle came straight from yfinance, whose
frames carry `pd.Timestamp` columns; the source converts Timestamp to string on the way in
and nothing converted back on the way out.
Fix: `_frame` now sets `frame.columns = pd.to_datetime(frame.columns)`, with a comment
naming the `getattr(col, "year", 0)` coupling that makes the label type load-bearing.
Files changed: `apps/api/services/acquisition/store.py`,
`tests/api/test_corporate_metric_audit.py`, `tests/api/acquisition/test_store.py`
Prevention: The real defect was a missing test seam, and it was specified that way in the
plan. Every metric test injected `bundle_loader=` with frames built by `pd.Timestamp(period)`,
and the three tests that did exercise the store asserted only at frame level
(`bundle["income"].loc["Total Revenue", "2025-09-30"] == 42.0`), which passes with string
columns. No test anywhere ran the metric layer over a bundle the store had actually
produced. `test_stored_statements_actually_drive_the_metric_layer` now does, calling
`yahoo_statement_metrics` with no `bundle_loader` argument so it must use the production
default. The general rule: when a task replaces the implementation behind a seam, at least
one test must cross that seam with the production wiring -- a test that injects at the same
boundary the change moved cannot see the change. Note also that
`test_periods_are_newest_first` asserted the string column form and therefore encoded the
bug; a test that pins an incidental representation will defend it.

## 2026-07-31: Quick Start failed -- 2,619 orphaned postcss workers saturated the machine

Date: 2026-07-31
Command: `run moneyview` (`scripts/start_local.ps1`)
Failure: `Quick Start failed. The frontend process did not become healthy within 45 seconds
for http://localhost:3000.` The log looked contradictory: Next reported `Ready in 453ms` and
then `Compiling / ...`, with no error. Raising the timeout would not have helped -- the
compile never finished. Fifteen minutes later `/` still had not compiled, and the dev
server's own log (`apps/web/.next/dev/logs/next-development.log`) held exactly two lines, the
second being `Compiling / ...` at t+4s.
Root cause: Turbopack's PostCSS transform spawns a separate node process per invocation
(`apps/web/.next/dev/build/postcss.js <n>`) and, against the stale 1.3 GB `.next` cache
present at the time, never reaped them. `Get-Process node` showed **2,631 node processes
holding 58 GB of working set**, all spawned inside the twelve minutes since startup, 2,619 of
them that postcss worker. The machine had no capacity left, so the first page compile could
not progress. The health check was reporting a real failure; its message just pointed at the
timeout rather than the cause.
Fix: kill the orphaned workers and delete the stale build cache.
```powershell
Get-CimInstance Win32_Process -Filter "Name='node.exe'" |
  Where-Object { $_.CommandLine -like "*MoneyViewpps\web*" } |
  ForEach-Object { Stop-Process -Id $_.ProcessId -Force }
Remove-Item -Recurse -Force apps\web\.next
```
With a clean cache the same `npm run dev` served `/` with HTTP 200 in under 10 seconds and
held steady at 4 node processes. `/` 5.4s, `/corporate` 1.5s, `/portfolio` 1.0s.
Files changed: none -- environment state only. Nothing in the repository was at fault, and
the branch under test had changed four lines of frontend code, none CSS-related.
Prevention: when a Next dev server reports `Ready` and then hangs on `Compiling`, count node
processes before touching the timeout -- `(Get-Process node).Count` in the low thousands is
the signal, and the process command line names the culprit transform. The general trap: a
health-check timeout names the symptom it observed, never the resource exhaustion that caused
it, so a "did not become healthy in N seconds" message is not evidence that N is too small.
Two orphan classes are worth checking after any failed start, because `start_local.ps1` tears
down the process it launched but not the workers that process spawned: node workers under
`apps/web`, and a stray `npm exec -- next dev` wrapper holding port 3000.

## 2026-08-02: Escape never reaches the stock detail modal when a rail panel is open behind it

Date: 2026-08-02
Command: `cd apps/web && npx playwright test portfolio-watchlist.spec.ts` (test `clicking a
holding opens the stock detail modal`)
Failure: open the Watchlist Holdings rail panel, click a holding card, press Escape. The
side panel closes and the stock detail modal stays open. A second Escape closes the modal.
With no panel open, one Escape closes the modal as it always did. Not caught before Task 12
because the same spec was already failing earlier, at `gotoPortfolio`, so the Escape
assertion never ran.
Root cause: both `SidePanel` and `ModalShell` register a `keydown` listener on `document`.
`SidePanel`'s `handleKeyDown` is stable (`onClose` is a `useCallback` in `PortfolioShell`),
so it is registered once. `ModalShell`'s `handleEscape` is `useCallback([onClose])` and every
caller passes an inline arrow (`onClose={() => setSelectedStockContext(null)}`), so its
effect re-runs on every render and re-subscribes each time. During the Escape dispatch the
SidePanel handler runs first and closes the panel; React 19 flushes that discrete update
synchronously, `ModalShell`'s effect re-runs mid-dispatch and calls
`removeEventListener` + `addEventListener`. Per the DOM dispatch algorithm a listener removed
during dispatch is skipped and a listener added during dispatch is not in the snapshot, so
the modal's handler is never invoked for that keypress. Verified by wrapping
`document.addEventListener` in a Playwright init script and logging invocations: with a panel
open the Escape produced `["sidepanel"]` only.
Fix: APPLIED 2026-08-02. `ModalShell` now reads `onClose` from a ref, so `handleEscape` is
`useCallback([])` and the effect depends on `open` alone. Registration no longer moves when a
caller re-renders, so nothing is added or removed mid-dispatch. Fixed in the component rather
than by memoising `onClose` at each call site, because the defect belongs to every
`ModalShell` caller and a per-site fix leaves the next one broken.
Files changed: `apps/web/components/ui/ModalShell.tsx` (fix),
`apps/web/tests/e2e/portfolio-watchlist.spec.ts` (the spec now presses Escape with the
holdings rail panel open behind the modal — the exact configuration that reproduced it —
instead of clicking Close).
Prevention: a `document`-level key handler whose effect depends on a prop callback is only
safe while it is the sole such handler. `SidePanel` already carries a comment about keeping
`onClose` stable; `ModalShell` needs the same property, and it is not enough to fix one call
site because the defect is in the component. When two overlay layers both listen on
`document`, assert both close paths in a test that has both layers open.

## 2026-08-02: The apply-to-snapshot confirmation renders in a panel the user is not looking at

Date: 2026-08-02
Command: `cd apps/web && npx playwright test portfolio-watchlist.spec.ts` (test `weight
editing and sync or import controls are visible and actionable`)
Failure: with `Apply allocation changes to snapshot` checked, editing a weight in the
allocation panel saves and updates the snapshot, but the confirmation
`Saved allocation changes and updated the <date> snapshot.` never appears. The action is
performed from the Portfolio Allocation Workspace panel; the message is written to
`portfolioComparisonMessage`, which is rendered only inside `snapshotPanelBody`
(`apps/web/app/portfolio/page.tsx:2354`). Only one panel mounts at a time, so the message
exists but is unmounted at the moment it is set. The failure mode on the error path is worse:
`Failed to update the snapshot after saving allocation changes.` is equally invisible.
Root cause: Task 11 moved the stacked sections into single-mount rail panels and lifted
`mutationMessage` to the shell for exactly this reason (see the comment at
`apps/web/app/portfolio/page.tsx:2848`), but `portfolioComparisonMessage` was left behind in
the snapshot panel while one of its writers stayed in the allocation panel.
Fix: APPLIED in `8d80c1c` after the report. The sole render site inside `snapshotPanelBody`
was removed and `portfolioComparisonMessage` now renders at the shell level next to
`portfolio-mutation-message`, with `data-testid="portfolio-comparison-message"`. The spec's
workaround - switching to the snapshot panel to read it - is now unnecessary but still
passes, since the message is visible from every panel.
Files changed: `apps/web/tests/e2e/portfolio-watchlist.spec.ts` (spec, in `8f0cac5`),
`apps/web/app/portfolio/page.tsx` (fix, in `8d80c1c`).
Prevention: when a panel body writes user feedback, check which panel renders the state it
writes to. Anything written by more than one panel, or by a modal, belongs in the shell.

## 2026-08-02: The portfolio page still scrolls at the document level despite its single scroll region

Date: 2026-08-02
Command: `cd apps/web && npx playwright test portfolio-tile-grid.spec.ts` (test `the grid
scroll region is the only vertically scrolling region on the page`)
Failure: `document.documentElement.scrollHeight` is 816 against a `clientHeight` of 720 on
`/portfolio` at 1280x720 - the page scrolls 96px behind the shell. Exactly one *scroll
container* exists (`portfolio-scroll-region`, the acceptance criterion as written), but the
document is a second vertically scrolling surface, so the rail and the grid can be scrolled
partly out of view.
Root cause: `PortfolioShell`'s root is `h-[calc(100vh-4rem)]`, which subtracts the 4rem
header, but the app shell's `<main>` wraps it in `p-4 pt-20 lg:p-20`. On `lg` that is 80px of
padding above and below a 656px block inside a 720px viewport: 816px total, 96px over. Below
`lg` the padding is 80px/16px, which still overflows. The `4rem` in the calc does not
correspond to any single measurement in the surrounding layout.
Fix: APPLIED 2026-08-02. `AppShell`'s `<main>` now publishes its vertical padding as
`--main-pad-top` / `--main-pad-bottom` and consumes those same variables for its own
`pt-`/`pb-` utilities, so the numbers exist in one place. `PortfolioShell` is
`h-[calc(100vh - var(--main-pad-top,0px) - var(--main-pad-bottom,0px))]`. Chosen over
`h-full` on a viewport-height `<main>`, which would have made every page's `<main>` a
fixed-height box and moved the scrolling surface for all of them. The fallbacks keep the
shell sane if it is ever rendered outside `AppShell`. Verified at 1280x720 (the reported
case, `lg`: 80px + 80px) and below `lg` (80px + 16px), where the old constant was also
wrong, by a different amount.
Files changed: `apps/web/components/ui/AppShell.tsx`,
`apps/web/app/portfolio/components/PortfolioShell.tsx`,
`apps/web/tests/e2e/portfolio-tile-grid.spec.ts`.
Prevention: `100vh - <constant>` is a guess about an ancestor's box. Assert the containment
instead of trusting the arithmetic: `documentElement.scrollHeight <= clientHeight` is one
line and it is what "one scrolling region" actually means to a user.

## 2026-08-02: StockNewsCrawler reported every provider failure as "no news"

Date: 2026-08-02
Command: `python -m pytest tests/api/acquisition/test_news_source.py -q` (writing the
FAILED-vs-EMPTY tests for the news acquisition source, plan task 2)
Failure: silent, and it never raised. `StockNewsCrawler.crawl()` wrapped its whole body in
`except Exception: logger.warning(...)` and then fell through to `return results`, so a
network error, a 429, or a malformed feed all returned `[]` - byte-identical to a ticker that
genuinely has no news. Through the new `fetch_news` acquisition source that would have been
recorded as a successful acquisition of zero articles: `last_checked_at` advanced, the tile
said "checked, no news", and the freshness boundary then suppressed retries for an hour. The
user would be told there is no news when in fact nobody could reach the provider.
Root cause: two compounding defects. (1) The broad `except Exception` around the entire method
converted every failure into the empty-success value instead of propagating. (2) `feedparser`
does not raise at all - on a fetch or parse error it sets `bozo=True`, stores the cause in
`bozo_exception`, and returns an object with `entries == []`. So even after removing the broad
catch, the feedparser path still silently produced `[]`; the flag has to be read explicitly.
Fix: `apps/api/services/webscrap/Crawler/StockNewsCrawler.py` - raise `bozo_exception` when
`parsed.bozo` is true and `parsed.entries` is empty (that conjunction is what distinguishes a
failed fetch from a feed that merely has a non-fatal quirk), and re-raise from the `urllib`
fallback rather than returning a partial list. `ImportError` still falls through to the
fallback, which is the one case where continuing is correct. Commits `67975ed`, `3ba2d43`.
The pre-existing caller `NewsService.crawl_stock_and_save` (`news_service.py:216-218`) has its
own `except Exception -> return []`, so its behaviour is deliberately unchanged; only the
acquisition source sees the exception, which is the point.
Files changed: `apps/api/services/webscrap/Crawler/StockNewsCrawler.py`,
`tests/api/acquisition/test_news_source.py`.
Prevention: a fetch function must never use its empty-success value as its error value - the
caller cannot tell them apart, and here the difference decides whether a retry ever happens.
When wrapping a third-party parser, check how IT reports failure before deciding you have
handled failure: `feedparser` reports through a flag, not an exception, so a correct-looking
`try/except` around it catches nothing. The tests now assert the FAILED path by injecting a
crawler that raises AND one that returns a bozo result, because only the second would have
caught defect (2).

## 2026-08-03: Yahoo's Net Debt line was silently read as Total Debt, understating WACC weights

Date: 2026-08-03
Command: `python -m pytest tests/api/test_statement_debt_extraction.py -v` (writing the
failing tests for DCF data-completeness plan task 5)
Failure: silent, and it never raised. Three sites in `corporate_statement_metrics.py`
called `_statement_map(balance, ("Total Debt", "Net Debt"))`, treating the two labels as
an alias pair - whichever one Yahoo provided was read into `debt_by_year` unchanged. But
`Net Debt` is `Total Debt` minus cash, not a synonym. For a cash-rich company the two
differ by most of the balance sheet: with total debt 100B and cash 90B, Yahoo's `Net Debt`
line reads 10B, and reading that as total debt understated `debt_ratio` by 90% of the
balance sheet (9.09% measured instead of the true 50%), corrupting every capital-structure
weight and the WACC derived from it. `test_total_debt_is_recovered_from_net_debt_plus_cash`
asserted `debt_ratio == 50.0` and observed `9.09`.
Root cause: `_statement_map`'s alias-tuple mechanism assumes every label in the tuple
denotes the same underlying quantity under a different Yahoo field name (true for most of
its other callers, e.g. `"Pretax Income"` vs `"Income Before Tax"`). `Total Debt` and
`Net Debt` do not satisfy that assumption - they are related but numerically distinct
quantities - so treating them as aliases silently substituted the wrong figure whenever
Yahoo omitted the `Total Debt` line.
Fix: added `_gross_debt_map(balance, quarterly_balance)` in
`apps/api/services/corporate_statement_metrics.py`, which reads `Total Debt` and
`Net Debt` as separate series and recovers gross debt as `Net Debt + cash` only for years
where `Total Debt` itself is absent, so coverage does not drop. This is deliberately the
gross-debt expression: the cash term does not cancel here, unlike
`apps/api/services/equity_bridge.py`, which reads the same two line items to produce NET
debt (where the cash term does cancel). The two modules were kept independent on purpose -
same inputs, two different consumers, two different expressions; no shared helper was
extracted between them. All three call sites (`yahoo_statement_metrics`,
`metric_audit_for_ticker`, `yahoo_metric_history`) now call `_gross_debt_map` instead of
aliasing the two labels through `_statement_map`/`_quarterly_balance_map` directly.
Files changed: `apps/api/services/corporate_statement_metrics.py`,
`tests/api/test_statement_debt_extraction.py`.
Prevention: an alias tuple passed to `_statement_map` must denote the same quantity under
every label, never merely a *related* quantity - a WACC input derived from a proxy value
is wrong in a way that produces a plausible number and raises no error. When two line
items are related by an inexact identity (`Net Debt = Total Debt - Cash`), the recovery
formula must be written explicitly at the point of use, keeping the sign/expression tied
to what that specific consumer needs (gross vs. net), rather than folded into a general
alias-lookup helper.

## 2026-08-03: The comparison table's expected-return columns were structurally pinned at zero

Date: 2026-08-03
Command: `python -m pytest tests/api/test_corporate_comparison.py -k "dcf_implied_return" -v`
(writing the failing tests for DCF data-completeness plan task 6)
Failure: silent, and it never raised. `_dcf_snapshot` in
`apps/api/services/corporate_comparison.py` called
`calculate_expected_return_result` with `intrinsic_value=current_price` — the same value
already passed as `current_price`. `dcf_implied_return` is a function of the gap between
intrinsic value and current price, so `f(price, price)` evaluated to `0.0` for every
ticker, every snapshot, unconditionally. `stock_expected_return` is assigned directly from
`dcf_implied_return`, and `expected_return_spread` is derived from `stock_expected_return`
minus `market_expected_return`, so the defect propagated into three columns of the
comparison table that all read as plausible percentages while carrying no signal at all.
Compounding it, `net_debt=0.0` and `non_operating_assets=0.0` were hardcoded in the same
function (rather than read from the equity bridge), so even the enterprise value produced
there was mislabeled as a per-share `estimated_value` and `status` was hardcoded to the
literal string `"Bridge Incomplete"` for every row, regardless of whether a bridge could
have resolved.
Root cause: `_dcf_snapshot` predates the equity-bridge loader built for the single-ticker
DCF endpoint (`apps/api/services/corporate_dcf.py`, task 4 of this plan) and was never
wired to it. Lacking a real net debt, share count, or non-operating-assets figure, whoever
wrote the comparison path passed the only per-share number in scope — `current_price` — as
a placeholder for intrinsic value, which zeroes the implied-return formula by
construction rather than by a bug in the formula itself.
Fix: `_dcf_snapshot` now takes a keyword-only `bridge_loader=load_equity_bridge` and calls
it per ticker, mirroring the pattern already established in
`corporate_dcf._build_dcf_outputs`. `net_debt`, `non_operating_assets`, and
`diluted_shares_outstanding` come from the resolved `EquityBridge`; `equity_value` and
`intrinsic_value_per_share` are computed for real via `calculate_equity_value` and
`calculate_intrinsic_value_per_share`, and that intrinsic value — not `current_price` — is
what feeds `calculate_expected_return_result`. `status` is now `"Undervalued"` /
`"Overvalued"` / `"Bridge Incomplete"` based on whether the bridge actually resolved.

Correction (2026-08-03, whole-branch review): **the `status` change is internal only and
no consumer can observe it.** `_dcf_snapshot` returns `"status"` in a plain dict, but
`CorporateComparisonRow` (`apps/api/models/schema_parts/corporate.py`) has no `status`
field and never has, `_build_live_rows` does not read the key, and it is not persisted to
`corporate_comparison_snapshots_v3`. The `status: str` that the UI renders belongs to
`DCFSummary`, a different model built by `corporate_dcf.py` for the single-ticker DCF
endpoint. The key was dead before this change and is still dead after it; the change
turned a constant into a computed verdict that nothing reads. **The observable fixes in
the comparison table are `dcf_value`, `bridge_quality`, and the three expected-return
columns** (`dcf_implied_return`, `stock_expected_return`, `expected_return_spread`) — not
`status`. No field was added to surface it: a verdict derivable from `dcf_value`,
`current_price` and `bridge_quality`, which the row already carries, does not need its own
column. The computation site now carries a comment saying so.
Because the aggregate averages (`average_dcf_value`, `average_expected_return_spread`) are
computed in SQL over persisted snapshot rows rather than in Python over live rows, a new
`bridge_quality` column was added to `corporate_comparison_snapshots_v3` (guarded
`ALTER TABLE`, default `''` so pre-existing rows keep reading exactly as they do today) so
those aggregates can exclude `bridge_quality = 'missing'` rows without also excluding
`'estimated'` rows, which carry a defensible number. `METRIC_SCHEMA_VERSION` was bumped
1 -> 2 so snapshots computed before and after this fix are never compared as like for like.
Files changed: `apps/api/services/corporate_comparison.py`, `apps/api/services/db.py`,
`tests/api/test_corporate_comparison.py`.
Prevention: when a formula call site is passed the same variable for two logically
distinct parameters (here, `current_price` filling both `current_price` and
`intrinsic_value`), treat it as a placeholder that was never replaced, not a valid
default — a spread/delta formula fed identical arguments always degenerates to zero or
one, and that degenerate case produces no error, just a column of numbers that all look
individually plausible. Grep for `_dcf_snapshot`-shaped functions that compute an
enterprise-to-equity bridge inline instead of calling the shared `load_equity_bridge`
loader; duplicated bridge logic is where a hardcoded `0.0` is most likely to hide.

## 2026-08-05: The comparison table presented enterprise values as intrinsic values per share

Date: 2026-08-05
Command: No failing command. Found by reading the corporate comparison table against the
DCF payload's own `bridge_quality` field; every suite was green throughout.
Failure: The "DCF Value" column rendered `dcf_value` as a dollars-per-share figure for
every row. For any ticker whose enterprise-to-equity bridge did not resolve, `dcf_value`
holds an **enterprise value in billions** instead. `AAPL` at `$240.50` and a bridgeless
ticker at `$2,438.00` sat in the same column, formatted identically, with nothing marking
the second as a different financial quantity. The same value also ranked in the DCF sort
(sorting first under "descending", since it is numerically the largest) and plotted on a
scatter axis paired with `current_price`. In the snapshot history, `average_dcf_value`
moved by an order of magnitude the day the bridge shipped, drawn as a valuation move.
Root cause: Two causes, one structural and one presentational.

`dcf_value` is deliberately a union of two quantities -- `intrinsic_value_per_share` when
the bridge resolves, `enterprise_value` when it does not (`apps/api/services/corporate_dcf.py:222`,
`corporate_comparison.py:399-403`). That fallback was introduced as a backwards-compatible
alias so no consumer broke when the bridge landed, and it is defensible on its own terms.
What was missing is that **no consumer was ever taught the difference.** `bridge_quality`
was computed, persisted, and returned on the payload, but none of the three table row
interfaces in `apps/web/app/corporate/` declared it, so nothing in the table *could*
distinguish the cases even in principle.

The scale of the two quantities is what made it survive review: they are three orders of
magnitude apart for a large-cap, which reads as an outlier rather than a unit error. That
framing is itself the trap. Enterprise value and intrinsic value per share are different
financial quantities, not one quantity at two scales -- the objection holds for a company
of any size, including one where the two numbers happen to land close enough that nothing
looks wrong at all.
Fix: `bridgedDcfValue` in `apps/web/app/corporate/corporateDerivedViews.ts` is now the
single place that decides whether a DCF value may be presented; it returns `null` for
`bridge_quality === "missing"` and the value otherwise. The table cell, the sort
comparator, and both scatter builders consume it. Suppressed rows sort last in **both**
directions -- via an explicit null branch ahead of the numeric comparison, not a sentinel,
because `Number(null)` is `0` and would bury them among genuinely small per-share values
in one direction. `metric_schema_version` now reaches the frontend and the snapshot
history marks the point where the metric definition changed.

`estimated` rows keep their number: the fallback input affects confidence, not units. A
guard written `!== "ok"` instead of `=== "missing"` is a defect, and every fixture carries
an `estimated` row so that specific wrong implementation fails a test.
Files changed: `apps/web/app/corporate/corporateDerivedViews.ts`,
`apps/web/app/corporate/corporateTypes.ts`,
`apps/web/app/corporate/components/CorporateComparisonTable.tsx`,
`apps/web/app/corporate/components/TargetStockComparisonSection.tsx`,
`apps/web/app/portfolio/components/SnapshotHistoryModal.tsx`,
`apps/web/app/portfolio/components/PortfolioSnapshotSummary.tsx`,
`apps/web/app/portfolio/page.tsx`, `apps/api/models/schema_parts/corporate.py`,
`apps/api/services/corporate_comparison.py`, plus fixtures and two new Playwright specs.
Prevention: A field whose meaning depends on another field is only safe if every consumer
receives both. When adding a fallback that changes what a value *means* rather than how
precise it is, the discriminator must be added to every consumer's type in the same
change -- not merely returned on the payload, where it is invisible to the code that
matters. Grep test: for any such field, every presentation site must reach it through one
named helper; if `grep` finds the raw field rendered anywhere outside that helper's
callers, the rule is already broken.

This entry's own scope is a live example. The rule was enforced on the field named
`dcf_value` while the identical quantity ships as `estimated_value` and is still rendered
raw on five surfaces -- one of them the modal the suppressed cell opens. Tracked in
`guideline/sop/todo.md`. Policing a value by *field name* rather than by *quantity* is how
half a fix ships looking whole.

**Remainder closed 2026-08-05.** `estimated_value` now reaches every render site through
`apps/web/lib/bridgeQuality.ts`, and `bridgedDcfValue` delegates to the same predicate so
the two field names cannot diverge again. Counting the sites first was worth doing: the
open item said five, and there were ten render expressions across six files.
`buildCalculationDetails.ts` holds three separate detail blocks rather than one, and
`components/workbenches/DCFWorkbench.tsx:186` -- "Implied Fair Value" on the live
`/detail/[ticker]` route -- had never been found by any review, because every earlier search
had been scoped to `app/corporate/`.

`upside_pct` was suppressed in the same pass. It is a second fabricated quantity, not a
presentation detail of the first: `corporate_dcf.py:224` sets it to `0.0` when the bridge
does not resolve, so an unbridged ticker rendered `+0.00%` in the positive colour -- a
fairly-valued reading for a comparison that never happened. Suppressing the value while
leaving that in place would have looked like a rendering bug rather than a fix.

The raw-dataset CSV (`corporateDerivedViews.ts:208`) was deliberately left alone.
`pushRecord` emits every key of the response, so `bridge_quality`,
`intrinsic_value_per_share`, `enterprise_value`, and `valuation_method` all land in the same
`backend_dcf` block. That record is self-describing, which is the condition the Prevention
rule above actually asks for; blanking a field there would remove information from a raw
export rather than add honesty to it. The rule is about values presented *without* their
discriminator, not about every occurrence of the number.

## 2026-08-05: Snapshot history claimed a metric definition changed when it was never recorded

Date: 2026-08-05
Command: `npx playwright test snapshot-history-metric-version` (passing -- the suite
asserted the wrong wording, so nothing was red)
Failure: The snapshot history modal printed "Metric definition changed. Values before and
after this point are not directly comparable." at every point whose `metric_schema_version`
differed from the chronologically preceding point's. That includes the `0 -> 1` edge, where
the claim is not supported by anything stored. Version `0` is written only by the migration
at `apps/api/services/db.py:672`, which added the column to rows computed before it existed
-- so a `0` means the earlier definition went **unrecorded**, not that it **differed**. It may
well have been the same definition. The notice asserted a change no stored value evidences.

The edge is not a corner case: on any install carrying pre-column history it is the first
boundary the user meets, and it sits at the oldest end of the timeline where the user is
least able to check the claim independently.
Root cause: The design spec fixed one sentence of notice wording
(`docs/superpowers/specs/2026-08-03-comparison-value-honesty-design.md:230`) before
enumerating the cases the comparison actually produces. Comparing two version numbers has
three outcomes -- changed, unchanged, and unknown -- and the spec provided text for two of
them. The implementation was faithful to the spec, and the test asserted the spec's sentence
literally, so both agreed with each other and neither agreed with the data. The version-`0`
semantics were correctly documented in three other places (`db.py:669-671`,
`corporate.py:311-314`, the fixture comment in the spec's own e2e test) and still did not
reach the sentence that reports them to the user.
Fix: `versionBoundaryIds: Set<string>` became `versionBoundaryNotices: Map<string, string>`
in `apps/web/app/portfolio/components/SnapshotHistoryModal.tsx`. A boundary whose *preceding*
point is version `0` now reads "Metric definition before this point was not recorded, so
whether values are comparable across it is unknown." Every other boundary keeps the original
sentence. The reverse direction (a newer point at `0`) is deliberately not handled: `0` is
only ever backfilled onto older rows and every write since sets `METRIC_SCHEMA_VERSION`, so
the branch would be unreachable code guarding an impossible state.

The two notices are matched literally and separately in the spec, and each is asserted to
appear exactly once against a fixture containing one boundary of each kind. Break/restore
verified against both wrong implementations: collapsing to the old single notice fails on
`CHANGED_NOTICE` count 2, and labelling every boundary "unrecorded" fails on count 0.
Files changed: `apps/web/app/portfolio/components/SnapshotHistoryModal.tsx`,
`apps/web/tests/e2e/snapshot-history-metric-version.spec.ts`,
`docs/superpowers/specs/2026-08-03-comparison-value-honesty-design.md` (amended in place,
with the original wording left visible).
Prevention: Fixing user-facing wording in a spec is right -- it is what stops the text
drifting -- but the wording can only be fixed once the cases are enumerated. Before pinning a
sentence to a computed condition, list every value that condition can take and write the
sentence for each; a sentinel value like `0`, `''`, or `-1` that means "unrecorded" is a case
of its own and never shares wording with a real value. The second half of the rule: a test
that asserts the spec's sentence verbatim cannot catch a wrong sentence. It pins drift, not
truth. Something in the loop has to check the claim against the data's own semantics, and
here that was only ever going to be a reader asking what a `0` means.


## 2026-08-05: "Terminal Value Share" was a frontend formula unrelated to any terminal value

Date: 2026-08-05
Command: none -- found while implementing the WACC x terminal-growth sensitivity table
(`guideline/sop/todo.md`, Phase 2 item 4). No suite was red.
Failure: `apps/web/app/corporate/page.tsx:466` computed

    const terminalValueShare = clamp(62 + assumptions.growth * 1.8 - assumptions.wacc * 1.2, 20, 88);

and rendered it as "Terminal Value Share" on the DCF Core Modules tile, with the tooltip
"estimates how much enterprise value comes from terminal assumptions" and a dedicated
calculation-detail modal describing a "62.0% model anchor", a "growth contribution", a
"WACC drag", and a "20.0%-88.0% terminal-value concentration guardrail".

None of that is a terminal value share. The quantity is PV(terminal value) / enterprise
value; this expression is a linear function of two assumption sliders that never touches
either. It cannot equal the real share except by coincidence, moves the wrong way in
general, and the 20-88 clamp guarantees it can never report the readings that matter most --
a valuation that is 95% perpetuity is exactly what a concentration metric exists to show,
and this one could not say so.
Root cause: A frontend "derived metrics" layer computing what looks like a financial
quantity, in the one place `guideline/sop/finance-logic.md` forbids ("Keep financial math in
`apps/api`, `apps/api/core`, or `packages/core_finance`, never in `apps/web`"). The real
inputs already existed on the backend: `corporate_dcf.py` had `pv_terminal` and
`enterprise_value` on adjacent lines, and `packages/core_finance/dcf.py:149` already computed
`tv_share_pct` in `multi_stage_dcf` -- a function nothing called.

It survived because a plausible-looking percentage in a labelled tile is indistinguishable
from a measured one. `docs/architecture/visualization-metrics.md:690` recorded its source as
"backend DCF result plus active assumptions" and its ownership as "backend DCF methodology",
which was wrong in both halves and read as confirmation.
Fix: `terminal_value_share_pct` is now measured in `corporate_dcf.py` as
`pv_terminal / enterprise_value * 100` and carried on `DCFSummary`, so the streamed payload
has it. Every frontend site reads it from there. The derived-metrics entry, its type, its
text view, and both calculation-detail blocks describing the old formula are deleted. The
tile shows "N/A" before a DCF has run: a share of enterprise value is a property of a
valuation, and the sliders alone cannot produce one -- which is what the old formula
pretended they could.

The sensitivity grid that prompted this ships alongside, in
`packages/core_finance/dcf.py` (`sensitivity_cell`, `sensitivity_grid`) and on
`DCFFullReport.sensitivity`. Cells where WACC is not above terminal growth carry no numbers
at all rather than the service's `max(wacc - g, 0.005)` clamp, which would report roughly
200x the terminal cash flow at points where the Gordon model has no value.
Files changed: `packages/core_finance/dcf.py`, `apps/api/services/corporate_dcf.py`,
`apps/api/models/schema_parts/corporate.py`, `apps/api/models/schemas.py`,
`packages/shared-types/corporate.ts`, `apps/web/app/corporate/page.tsx`,
`apps/web/app/corporate/buildCalculationDetails.ts`,
`apps/web/app/corporate/corporateDerivedViews.ts`,
`apps/web/app/corporate/components/DcfSensitivityTable.tsx` (new),
`apps/web/app/corporate/components/CalculationDetailModal.tsx`,
`apps/web/app/corporate/components/CorporateDiagnosticsSection.tsx`,
`apps/web/app/corporate/components/graphs/DcfCoreModulesGraph.tsx`, plus fixtures, two new
test files and `docs/architecture/visualization-metrics.md`.
Prevention: A label is a claim about what a number is. "Terminal Value Share" asserts a
specific ratio, and the check is whether the code computes that ratio -- not whether the
output looks reasonable, which a clamped linear function of plausible inputs always will.

The concrete rule, narrower than the SOP's placement rule and the one that would have caught
this: a frontend expression may combine values for presentation, but must not introduce
numeric constants that stand in for a modelling assumption. `62`, `1.8`, `1.2`, `20` and `88`
are all model parameters, and a model parameter in `apps/web` means a model lives there. Grep
test for the rest of this layer: any `derived.*` entry whose formula contains a literal other
than a unit conversion is a candidate, and the same file still holds `successProbability`,
`agencyRisk`, `lifeCyclePosition` and `leveredBetaRiskScore`, all built the same way. They are
tracked under Phase 3 in `guideline/sop/todo.md`; this entry is the precedent for what that
work has to establish about each of them -- either a real derivation or an honest name.

A second defect surfaced while fixing this one, and is the reason the frontend suite went red
rather than the change shipping quietly: the corporate page restores DCF results from
`sessionStorage`, so a payload written by an earlier build has no `terminal_value_share_pct`
at all and `pct(undefined)` threw, blanking the page. Adding a required field to a type whose
values can arrive from a cache older than the type is a runtime problem, not a typing one --
the render sites now check presence at runtime, and `DcfResult.terminal_value_share_pct` is
declared optional to say why.

## 2026-08-06: "Success Probability" was a slider formula, and its Minard chart ranked risks identically for every ticker

Date: 2026-08-06
Command: none -- found while closing Phase 3 items 1, 2 and 4 (`guideline/sop/todo.md`). No
suite was red.
Failure: three related claims on the Corporate Analysis dashboard, none of them computed.

1. `apps/web/app/corporate/page.tsx:466` computed

       const successProbability = clamp(55 + spread * 2.3 + assumptions.growth - assumptions.esgPenalty * 0.25, 5, 95);

   and rendered it as a "Success Probability" KPI card in bold percent, hardcoded to the
   positive colour (`text-[var(--delta-up)]`) whatever the value, captioned "Above 60% is good;
   current status is Good/Weak". Its complement was labelled "Failure Probability" and drawn as
   a distribution area. No probability model existed anywhere in the codebase to produce
   either.

2. The Risk-Return Minard chart plotted four "risk exposure segments" -- Inflation, FX, Demand,
   Margin -- with no inflation, FX or demand series anywhere in the calculation. Each segment's
   Y value was `spread` times a per-segment constant (`12`, `10`, `9`, `11`) plus an offset
   (`-18`, `-6`, `+growth`, `+roic`), and each segment's success/failure pair was the page score
   plus a fixed offset (`-12`, `-5`, `0`, `+4`). That fixed ladder made the chart's headline
   reading -- which risk hurts most -- a constant: Inflation always worst, Margin always best,
   for every ticker and every setting of every slider.

3. The Y series was named `npv`, tooltipped as approximating expected return, and plotted on a
   percent-formatted axis (`fmtPctTick`). Nothing was projected and nothing was discounted, so
   the axis showed a percent of nothing.

`CorporateComparisonTable.tsx:117` also wired the backend `expected_return_spread` cell to open
the Minard modal, so clicking a real per-ticker number opened an explanation of a frontend score
derived from the assumption sliders -- the same values for every row.
Root cause: the same defect class as the 2026-08-05 "Terminal Value Share" entry: a frontend
"derived metrics" layer introducing numeric constants that stand in for modelling assumptions,
in the one place `guideline/sop/finance-logic.md` forbids financial math. `55`, `2.3`, `0.25`,
`5`, `95`, `12`, `10`, `9`, `11`, `-18`, `-6`, `-12`, `-5` and `+4` are all model parameters.

What let it stand longer than the terminal-share defect: `docs/risk-return-minard.md` disclosed
every one of these limitations accurately, in a "Known Limitations" section, including "the
chart uses finance-heavy labels like `successProbability` and `npv` even though the underlying
calculations are simplified scenario proxies". An honest caveat in a doc does not reach the
person reading the card, and its existence made the surface look reviewed. A disclosure is not a
fix; it is a record that no fix was applied.
Fix: removed rather than relabelled, per Phase 3 item 4's own alternative. Relabelling could not
work on any of the three: a score with no model has no honest percent to show, the segment
constants had no rationale to document, and renaming a data key does not make a percent axis
mean something. Deleted the KPI card, both detail modals, the graph component and its dynamic
import, the `RiskReturnPoint` type and both `DetailKey` entries, the `successProbability` /
`failureProbability` fields and the `risk_return_minard` series from the downloadable raw
dataset, and the orphaned "Success probability penalty" step left behind in the ESG penalty
modal. The comparison table's `expected_return_spread` cell is now plain text like the two
expected-return cells before it, since it has no calculation detail of its own.

Nothing replaced it. Value response to assumptions is already covered by measured surfaces: the
WACC x terminal-growth sensitivity grid, the Beta + WACC curve, and the value driver matrix.
`ROIC - WACC` was the chart's only real input and remains as its own card, with audit quality
state attached.
Files changed: `apps/web/app/corporate/page.tsx`,
`apps/web/app/corporate/buildCalculationDetails.ts`,
`apps/web/app/corporate/corporateDerivedViews.ts`,
`apps/web/app/corporate/components/CorporateGraphs.tsx`,
`apps/web/app/corporate/components/CorporateDiagnosticsSection.tsx`,
`apps/web/app/corporate/components/CorporateComparisonTable.tsx`,
`apps/web/app/corporate/components/calculationDetailTypes.ts`,
`apps/web/app/corporate/components/graphs/shared.ts`,
`apps/web/app/corporate/components/graphs/RiskReturnMinardGraph.tsx` (deleted),
`apps/web/tests/e2e/corporate-probability-labels.spec.ts` (new),
`apps/web/tests/e2e/corporate-viewport.spec.ts`,
`apps/web/tests/e2e/responsive-accessibility.spec.ts`, `docs/risk-return-minard.md`,
`docs/architecture/visualization-metrics.md`, `docs/tabs/corporate-analysis-tab.txt`,
`docs/design/MoneyView_Chart_System.md`, `docs/INDEX.md`.
Prevention: two rules, both narrower than "keep financial math out of `apps/web`".

A metric named for a statistical object -- probability, expectation, variance, confidence --
asserts that such an object was estimated. If no distribution or observed frequency exists in
the codebase, the name is unavailable regardless of how the number is scaled or clamped. Colour
and caption carry the same weight as the label: a value hardcoded to the positive colour is a
claim that the number is good.

Second, a chart whose category axis has no per-category data is not a chart of those categories.
The test is cheap and mechanical: change one input and check whether the ranking across
categories can change. Here it could not, for any input -- which means the four segment names
were decoration over a single scalar.

`apps/web/tests/e2e/corporate-probability-labels.spec.ts` pins the absence of these labels on
both the dashboard and the exportable dataset. Each assertion first confirms the surface
rendered, because an absence check that passes against a blank page proves nothing.

Phase 3 item 3 covers the rest of this layer: `agencyRisk`, `lifeCyclePosition` and
`leveredBetaRiskScore` still feed the Company Status radar from `apps/web`, built the same
way. (Closed later the same day by the entry below, which removed all three.)

## 2026-08-06: The Company Status radar scored slider formulas against a hardcoded peer polygon

Date: 2026-08-06
Command: `npx playwright test --project=chromium` (the stale-locator half; the scoring defect
itself was found by closing Phase 3 item 3 in `guideline/sop/todo.md`, with no suite red)
Failure: the "Company Status Diagnosis" radar headlined a composite `healthScore` badge, and
neither the axes nor the baseline they were scored against were measured.

1. Three of the four default axes were browser formulas over the assumption sliders:

       lifeCyclePosition   = clamp(35 + growth * 2.5 - debtRatio * 0.3, 0, 100)
       leveredBetaRiskScore = clamp(100 - max(leveredBeta - 1, 0) * 35, 0, 100)
       agencyRisk          = clamp(100 - governance + esgPenalty, 0, 100)

   `35`, `2.5`, `0.3`, `35` and the implicit unit-equivalence of `governance` and `esgPenalty`
   are all model parameters. Nothing named a life cycle stage was observed.

2. `healthScore` averaged `growth * 2` (a percentage), `marketShare` (a 0-100 input),
   `lifeCyclePosition` and `leveredBetaRiskScore` into one number, badged green above 65.
   The four terms are not in the same unit, so the mean is not in any unit. An
   `includeSubjectiveHealth` toggle switched a further three axes in, changing the score's
   composition and therefore what the badge's threshold meant.

3. The `peer` polygon each axis was scored against was seven hardcoded constants -- 58, 62, 60,
   70, 66, 65, 62 -- the same shape for every ticker. A radar exists to make one comparison,
   and that comparison could not vary with the company being viewed.

The `company_status_radar` series, including the `peer` column, was written to the downloadable
raw dataset, so the constants left the app as data.
Root cause: the same defect class as the two entries above it -- a frontend "derived metrics"
block introducing numeric constants that stand in for modelling assumptions. This is the
remainder of the layer the 2026-08-06 Success Probability removal explicitly did not touch, and
it stood for the same reason: the surface looked reviewed because it was drawn, labelled and
documented like the measured charts beside it.

New in this one: the hardcoded `peer` baseline. A composite score at least discloses that it is
a score. A peer polygon asserts an observed comparison group, and there was none.
Fix: removed rather than rebased on real data, matching the precedent. Deleted
`CompanyStatusGraph.tsx` and its dynamic import, the `companyStatus` detail modal and both
`DetailKey` / `CalculationDetailKey` entries, the `HealthRadarPoint` type, the
`includeSubjectiveHealth` state and its toggle, the `agencyRisk` / `lifeCyclePosition` /
`leveredBetaRiskScore` / `healthScore` fields of the `derived` block, and the
`company_status_radar` series from the raw dataset. The page subtitle no longer advertises
"life cycle" or "project risk".

Nothing replaced it. Operating and leverage quality is read from the metric surfaces that carry
audit quality state, and assumption response from the sensitivity grid, WACC curve and value
driver matrix.
Files changed: `apps/web/app/corporate/page.tsx`,
`apps/web/app/corporate/buildCalculationDetails.ts`,
`apps/web/app/corporate/corporateDerivedViews.ts`,
`apps/web/app/corporate/components/CorporateGraphs.tsx`,
`apps/web/app/corporate/components/CorporateDiagnosticsSection.tsx`,
`apps/web/app/corporate/components/calculationDetailTypes.ts`,
`apps/web/app/corporate/components/graphs/shared.ts`,
`apps/web/app/corporate/components/graphs/CompanyStatusGraph.tsx` (deleted),
`apps/web/app/corporate/components/graphs/HurdleRateDecompositionGraph.tsx`,
`apps/web/tests/e2e/corporate-composite-score.spec.ts` (new),
`apps/web/tests/e2e/refresh-idle-state.spec.ts`,
`apps/web/tests/e2e/corporate-viewport.spec.ts`,
`apps/web/tests/e2e/high-risk-render-regression.spec.ts`,
`apps/web/tests/e2e/responsive-accessibility.spec.ts`,
`docs/architecture/visualization-metrics.md`, `docs/design/MoneyView_Chart_System.md`,
`docs/tabs/corporate-analysis-tab.txt`.
Prevention: a hardcoded comparison baseline is the same defect as a fabricated metric, and is
easier to miss because it hides in a prop rather than a formula. Before drawing any "vs peer",
"vs benchmark" or "vs industry" series, check that the baseline varies with the entity on
screen. If it cannot, the chart has one series, not two, and must not be drawn as a comparison.

Separately, this run found a stale test locator that the removal itself introduced:
`refresh-idle-state.spec.ts` used `/Microsoft: life cycle/i` in three places as its "the
selected company is MSFT" marker, borrowing wording from the page subtitle. Changing the
subtitle failed two tests that assert nothing about life cycles. The marker now matches the
current subtitle. The general point is that a test should locate a surface by what that test is
about; borrowing incidental copy makes an unrelated change look like a regression.

That the two failures were only discovered now is the more useful record: `952d487` was
committed with `tsc` green and the Playwright suite never run, and the entry above it says so in
its own Command line ("none -- No suite was red"). A UI-string change is exactly what a
typecheck cannot see.

## 2026-08-10: Terminal-ROIC remediation did not fix its own motivating defect

Date: 2026-08-10
Command: none -- found by an independent adversarial code review of the
2026-08-10 terminal-ROIC-consistency remediation (`guideline/sop/todo.md`
line 361), before that remediation had shipped any bug fix at all. The full
suite was green (617 passing) throughout.
Failure: two silent-wrong-output defects survived the remediation that was
supposed to fix exactly this class of bug.
1. `run_case`'s consistency guard (`packages/core_finance/segment_valuation.py`)
   only rejected `roic_stable > marginal_roic`. The defect that motivated
   writing the guard in the first place -- `roic_stable=0.12` shipped against a
   marginal return several times higher -- is a *low* terminal ROIC, which a
   one-sided ceiling can never catch. Re-running `roic_stable=0.12` after the
   "fix" still produced a valuation (EV 916.2) with no error.
2. `marginal_roic` weighted `sales_to_capital_late x margin x (1-tau)` by each
   segment's revenue. ROIC is `ΔNOPAT / ΔCapital`, a ratio of aggregates;
   weighting a ratio's combination by anything other than its own denominator
   is wrong in general, and here it silently overstated the firm's marginal
   return by +9.9% (post-prospectus case: 0.408281 shipped vs 0.371484
   correct) and +7.2% (pre-prospectus case). Because the guard in (1) compared
   `roic_stable` against this inflated number, the ceiling itself was also
   wrong by the same margin -- a case could ship with a terminal ROIC the
   *correct* marginal return would have rejected.
Root cause: (1) the guard was written to catch only the failure mode present
in the one example the author had in front of them (a suspiciously low
terminal ROIC being *accepted*), not the general property (terminal ROIC
consistent with the model's own capital-intensity assumptions in either
direction). (2) a revenue-weighted average of a per-unit-of-capital return is
the natural first thing to write and is wrong whenever `sales_to_capital`
varies across segments -- which it always does, since that variation is the
entire reason to model segments separately. No test exercised a case where
`sales_to_capital_late` differed enough across segments for the revenue- vs
capital-weighted answers to diverge visibly.
Fix: guard is now two-sided -- `_TERMINAL_CAPITAL_INTENSITY_TOLERANCE = 0.60`
caps how far `marginal_roic / roic_stable` may exceed 1 before the case is
asserting an unmodelled change in capital intensity, in either direction.
`marginal_roic` now computes `Σ(revenue×margin×(1-τ)) /
Σ(revenue/sales_to_capital_late)` -- capital-weighted, the only weighting
under which `ReinvRate = g/ROIC` is an identity under the perpetuity-growth
assumption the terminal formula already makes. The seed
(`apps/api/services/valuation_seed.py`) moved from a per-case
`roic_stable = (wacc_stable + marginal_roic) / 2` policy to a single shared
literal, `roic_stable = 0.33`, and lowered the pre-prospectus case's
`sales_to_capital_late` (the old values implied a 58% marginal return, not
credible for any business).
Files changed: `packages/core_finance/segment_valuation.py`,
`apps/api/services/valuation_case.py`, `apps/api/services/valuation_seed.py`,
`apps/api/models/schema_parts/valuation.py`, `apps/api/routes/valuation.py`,
`tests/core_finance/test_segment_valuation.py`,
`tests/core_finance/test_segment_valuation_spacex.py`,
`tests/api/test_valuation_routes.py`, `tests/api/test_valuation_seed.py`,
`tests/api/valuation_fixtures.py`.
Prevention: a one-sided guard written against a single failing example should
be checked against its own mirror case before being called a fix -- "what
does this guard NOT catch that has the same shape as the bug, just in the
other direction?" is a five-second question that would have caught (1)
immediately. For (2), any weighted-average combination of a per-unit ratio
across groups of different sizes should be checked against the
weighted-by-denominator form before shipping; the two only agree when every
group has the same denominator-to-numerator-driver ratio, which is precisely
the case that makes modelling the groups separately pointless.

## 2026-08-11: reinvestment_rate plausibility bound screened out legitimate industries

Date: 2026-08-11
Command: none -- caught by a reviewer verifying against the full 92-industry
dataset, which neither the implementer nor the first reviewer had access to
when Task 1 of the industry-relative conservative valuation feature shipped.
Failure: `BENCHMARK_COLUMNS`'s `reinvestment_rate` column
(`packages/core_finance/industry_benchmark.py`) declared a plausibility band
of `[0.0, 1.5]`. `screen_value` silently rejected any industry reinvesting
more than 150% of NOPAT as a "data artifact", with no error raised and no
test covering the boundary. Measured across all 92 industries with a numeric
reinvestment rate, 8 sit above 1.5, not the 3 the column's own comment
claimed -- and 5 of the 8 (Retail (Distributors) 1.522, Chemical (Basic)
1.587, Utility (Water) 1.622, Utility (General) 1.723, Broadcasting 1.888)
are ordinary capital-intensive reinvestment, not artifacts. Only 3 (Steel
2.115, Insurance (General) 3.242, Software (Internet) 14.142) are genuine
artifacts, sitting above a natural gap in the data at 1.888 to 2.115.
Root cause: the bound and its justifying comment were both transcribed
verbatim from the task brief, which asserted "the three above 200%" without
having measured the full dataset -- the number was wrong (8, not 3) and the
threshold was drawn well inside real data (1.5, when the actual gap is at
2.0), so the bound silently discarded good rows for entire capital-intensive
sectors (utilities, broadcasting) rather than catching a smaller and
different set of artifacts than described.
Fix: bound widened to `[0.0, 2.0]`, which sits inside the observed gap
between 1.888 and 2.115. Comment corrected to state 11 negative, 3 genuine
artifacts above the bound (naming them), and p90 = 1.311. A test,
`test_a_capital_intensive_reinvestment_rate_below_two_is_kept`, pins both
sides of the gap so the bound cannot drift back toward 1.5 or past 2.115
without a visible test failure.
Files changed: `packages/core_finance/industry_benchmark.py`,
`tests/core_finance/test_industry_benchmark.py`.
Prevention: a plausibility bound whose justification cites specific counts
("the three above 200%") is a claim about a dataset, not an opinion -- it
needs to be checked against the actual full dataset before being encoded as
a screening rule, not asserted from a brief or sampled from a 10-row
fixture. Ten rows cannot reveal where a natural gap in 92 rows actually
falls; a bound placed to look reasonable on a small sample can still cut
through the middle of a real cluster in the full one.

## 2026-08-15: create_case stored valuation cases the engine could never run

Date: 2026-08-15
Command: `generate_conservative_case("TEST", ...)` on a thin-margin,
capital-heavy company -- 3% operating margin, sales-to-capital 0.6,
`CorporateMetrics(growth=2.0, roic=4.0, wacc=9.0)` -- found by a scratch
probe and later formalized as
`test_generate_refuses_a_case_the_engine_cannot_value`.
Failure: the call returned `case_id 1, reason None` -- a success -- and the
stored row was permanently unrunnable. `run_stored_case(1)` then raised
`ValueError: roic_stable 1.3554% must exceed the magnitude of terminal
growth 4.5600%`, and would raise it identically on every future call,
since nothing about a stored case ever changes. `POST /valuation/cases`
carried the identical defect through the public API: 201 Created,
followed by a permanent 422 on every later `run`. Any caller of
`create_case` could write a case the engine would never value, be told it
succeeded, and have no way to discover the problem short of running it.
Found by a scratch probe, `tests/api/test_zz_probe2.py`, which was never
committed and was deleted once its assertion was formalized as
`test_generate_refuses_a_case_the_engine_cannot_value`.
Root cause: `_validate_runnable` documented itself as rejecting "at write
time what `run_case` would reject at read time", but only checked two
structural combinations (`waypoint_gap_fraction` vs `initial_growth`, and
the 10-year horizon). The economic guards -- including the `roic_stable`
vs terminal-growth check that fired here -- live in the engine's
`terminal_value` and fire only when a case is run. **The docstring
claimed coverage the function did not have, and that overclaim is why the
gap survived review**: a reader checking whether write time mirrored read
time had only the docstring's claim to check against, not the two `if`
statements actually beneath it.
Fix: `_validate_by_engine` builds a trial `CaseSpec`/`SegmentSpec` from
the payload and runs the real engine -- `run_case`'s own code path --
before the transaction opens, translating any `ValueError` it raises into
`case is not valuable: <engine message>`. The guard is not restated in a
second location; the same code that enforces it at run time now enforces
it at write time.
Files changed: `apps/api/services/valuation_case.py`,
`tests/api/test_valuation_case_service.py`,
`tests/api/test_company_baseline.py`.
Prevention: a validator that claims to mirror another layer must execute
that layer, not restate a fragment of it and document the fragment as the
whole. Where restating is unavoidable, the docstring's claim must be
narrowed to what is actually checked, not to what the function is meant
to check. The entry directly below this one is a distinct, later defect:
the fix for this one (`ef1a1d3`) reordered validation so engine code now
runs ahead of a database constraint that used to be the first thing to
catch a missing required field, and that reordering is what regressed.

## 2026-08-15: A missing required case field crashed with TypeError instead of a clean ValueError

Date: 2026-08-15
Command: `python -m pytest -q` (full suite, run as Step 8 of the write-time
runnability gate, `.superpowers/sdd/2026-08-15-write-time-runnability-gate/task-1-brief.md`)
Failure: `tests/api/test_valuation_case_service.py::test_missing_required_case_field_is_rejected_with_the_column_named`
failed with an unhandled `TypeError: '<=' not supported between instances of
'NoneType' and 'int'` instead of the `ValueError` naming `shares_basic` that
the test (and, before Task 1's gate, the real behavior) expects.
Root cause: Task 1 added `_validate_by_engine`, which runs `run_case` against
a trial `CaseSpec`/`SegmentSpec` built straight from the raw, unvalidated
payload -- *before* the `INSERT` that used to be the first place a missing
`NOT NULL` column (e.g. `shares_basic`) was caught, as a clean
`sqlite3.IntegrityError` translated to `ValueError`. Nothing before Task 1
ever built a `CaseSpec`/`SegmentSpec` from unvalidated input, so this path
was never reachable. `CaseSpec.__post_init__` (`packages/core_finance/segment_valuation.py:642`)
assumes required numeric fields are never `None` and does `self.shares_basic
<= 0` with no null check -- pre-existing, and out of scope to change here --
so a payload missing a required field reached that comparison first and
raised `TypeError` instead. `_validate_by_engine` only translates `ValueError`
by design (translating `TypeError` would relabel a programming/infrastructure
fault as an ordinary 422), so the `TypeError` propagated out of `create_case`
uncaught. The FastAPI route (`apps/api/routes/valuation.py:32-35`) also only
catches `ValueError`, and `apps/api/main.py` has no generic exception
handler, so any caller of `create_case` that skips Pydantic validation and
omits a required numeric field would have gotten a raw 500 where it
previously got a 422. The public API route was not affected in practice --
`ValuationCaseInput.shares_basic` is `Field(gt=0)`, non-nullable, so Pydantic
rejects a missing value before `create_case` is ever called -- but any other
direct caller of `create_case` (seed scripts, other services, or this unit
test) was exposed.
Fix: Added `_validate_required_fields` in `apps/api/services/valuation_case.py`,
called at the start of `_validate_by_engine`, before the trial spec is built.
It derives the required-field lists straight from the dataclasses
(`dataclasses.fields(CaseSpec)` / `dataclasses.fields(SegmentSpec)`, any field
with no default) rather than hand-maintaining them, and raises `ValueError`
naming every missing case-level or segment-level field found `None` in the
payload. This restores the original clean-422 behavior at the new, earlier
point without touching `segment_valuation.py` and without widening
`_validate_by_engine`'s `except ValueError` clause. Added
`test_a_segment_missing_a_required_field_is_rejected` to cover the
segment-level half of the check (`SegmentSpec` fields), alongside the
existing `test_missing_required_case_field_is_rejected_with_the_column_named`,
which now passes unmodified.
Files changed: `apps/api/services/valuation_case.py`,
`tests/api/test_valuation_case_service.py`.
Prevention: any future reordering that runs engine code earlier than a
database constraint that used to be the first line of defense should be
checked against every required-but-nullable-in-Python field, not just the
economic guards the reordering was aimed at -- `CaseSpec`/`SegmentSpec`'s
`__post_init__` guards assume presence, not just validity, and were written
assuming the database had already screened for `None`. Deriving the required
list from the dataclass, rather than hand-copying field names, keeps this
check from silently drifting out of sync if either spec gains a new
no-default field later.

## 2026-08-30: The evidence panel counted an unknown volume as zero and could publish a stale price unmarked

Date: 2026-08-30
Command: Manual review of commit `69d3808` (`apps/api/services/valuation_verdict.py`), followed by
`python -m pytest tests/api/test_valuation_verdict.py -v` and `python -m pytest -q`.
Failure: Two silent-honesty defects in the over/undervaluation evidence panel, whose stated job is
naming the provenance of every number it shows.

1. `volumes = [int(b["volume"] or 0) for b in bars]` substituted `0` for a NULL volume. Reproduced with
   two NULL volumes in a four-bar series: `{'value': 2.0, 'source': 'own bars: 2d/4d'}` -- the NULLs,
   coerced to `0`, dragged the baseline mean down and inflated the ratio, in a fallback window that gave
   no hint anything was substituted.
2. `price = closes[-1]` assumed the last entry of `closes` (NULL closes already dropped by
   `_closes_from_bars`) was the newest bar's price. When the newest bar's close is NULL, `closes[-1]` is
   an OLDER bar's close, and `dcf_gap` published it as "price" with no marker. Reproduced with the
   newest bar's close set to `None`: drawdown read `0.0` measured against `150.0`, an older bar's price,
   with nothing in the row saying so.

Root cause: both trace to `load_price_bars` (`apps/api/services/acquisition/store.py:174-177`), which
documents that `close`/`volume` pass through exactly as stored, including NULL, and that the caller must
handle it. `_closes_from_bars` handled NULL close correctly (drop it) but `volumes` used `or 0`
(truthiness, not a `None` check) instead of the same drop. And dropping NULL closes shortens `closes`
relative to `bars`, so `closes[-1]` silently stopped meaning "the newest bar's close" the moment any
recent close was NULL -- nothing re-established what index the last surviving close actually came from.
Fix: Added `_volumes_from_bars`, mirroring `_closes_from_bars`: drops `None` volumes via `is not None`,
keeping a genuinely stored `0` (which `or 0` would also keep, but only by chance -- `is not None` keeps
it by construction). Added `_dated_closes_from_bars`, returning `(date, close)` pairs with NULLs
dropped, so the latest surviving close can be reported alongside the date it actually came from rather
than assumed to be the newest bar's. Kept using the latest non-NULL close for both `drawdown` and
`dcf_gap` (refusing outright would be too aggressive -- it genuinely is the last known price) but now
carry that date into `dcf_gap`'s `comparison` string unconditionally, and into `drawdown`'s `comparison`
whenever the close actually used is not the newest bar's.
Files changed: `apps/api/services/valuation_verdict.py`, `tests/api/test_valuation_verdict.py` (three
new tests: NULL volume dropped not zeroed, a genuine `0` volume kept, and a stale price's date visible
in both `dcf_gap` and `drawdown`).
Prevention: whenever a per-row value is read by a fixed index (`closes[-1]`) after an earlier filtering
step has already dropped entries from that same sequence, check whether the index still means what the
reader assumes -- filtering changes length, and a positional assumption that held before the filter can
silently point at the wrong element after it. This is the same defect class `69d3808` already fixed for
this module (a number wearing an attribution it has not earned); it was not exhaustively swept for at
the time.

## 2026-08-30: The evidence panel's own fix round left one refusal misnamed and introduced two more

Date: 2026-08-30
Command: Manual review of `apps/api/services/valuation_verdict.py` at HEAD `96dfbe9`, followed by
`python -m pytest tests/api/test_valuation_verdict.py -v` and `python -m pytest -q`.
Failure: The round that fixed the two defects above (this file's prior 2026-08-30 entry) left one
instance of the same class standing and introduced two more, all in the volume/drawdown refusal rows.

1. `volume`'s `ratio is None` branch at `:177-178` emitted `reason=f"insufficient_history: {len(bars)}
   bars"`. Given `fallback_baseline = len(volumes)`, `volume_ratio`'s length guard
   (`len(volumes) < max(recent, baseline)`) can never trip on that call -- the only way it still
   returns `None` is `baseline_mean <= 0`, i.e. every stored volume in the window is genuinely zero.
   Reproduced with 5 bars, every volume a real `0`: `{'source': 'own bars: 2/5 bars', 'reason':
   'insufficient_history: 5 bars'}` -- the source shows a window that fit inside the data, the reason
   blames the amount of data. Reachable in production: an all-zero volume column is normal for
   illiquid/OTC tickers and for providers that write `0` for unknown.
2. The same line's count was also inconsistent with its siblings: `:130`/`:204` report
   `{usable} of {total} bars usable` (the NULL-filtered count over the raw count); `:178` reported the
   raw bar count alone, so two rows on the same panel used different denominators under an identical
   reason prefix.
3. The empty-panel case (`bars == []`) was folded into the same `no_volume` branch as "bars arrived,
   none carried volume," producing `{'source': 'own bars: 0 of 0 bars have volume', 'reason':
   'no_volume: 0 of 0 bars have volume'}` -- asserting the bars have no volume when no bars arrived at
   all, with `source` reduced to the reason string plus a prefix (zero real provenance). Before the
   prior round this case correctly said `insufficient_history: 0 bars`; the prior round's `no_volume`
   fix regressed it while fixing its neighbour (bars present, no usable volume).

Root cause: (1)/(2) -- the fallback call's `fallback_baseline` was never checked against what
`volume_ratio`'s own length guard could still reject; the `insufficient_history` reason and its raw
`len(bars)` count were inherited from an earlier version of the branch without re-deriving what could
actually still reach it after the fallback logic was added. (3) -- collapsing "no bars" and "bars with
no volume" into one `if not volumes:` branch treated both as the same absence, when the reader needs
to know which one is true (a data-collection gap vs. a genuinely volume-less instrument).
Fix: (1) new reason code `zero_volume: baseline mean 0 over {fallback_baseline} bars`, replacing the
`insufficient_history` reuse at that line -- nothing else reaches that branch, so no other case is
affected. (2) resolved as a side effect of (1): the only remaining `insufficient_history` usages
(`:130`, `:204`, and the empty-panel case below) already share the `{usable} of {total} bars usable`
shape. (3) split `if not volumes:` on `if not bars:`; the empty case now gets
`source="own bars: none stored"`, `reason="insufficient_history: 0 of 0 bars usable"`, and the
non-empty "no usable volume" case is unchanged.
Files changed: `apps/api/services/valuation_verdict.py`, `tests/api/test_valuation_verdict.py` (two new
tests -- zero-baseline volume names its real cause, empty panel names "no bars stored" -- plus a new
`comparison` assertion on the existing stale-price test closing the untested half of that contract, two
stale comments corrected, and two weak assertions pinned to exact strings).
Prevention: when a refusal branch's reachability changes because an upstream call gained a fallback
(or any other new path into it), re-derive from the callee's own guard conditions what can actually
still land there -- do not assume an old reason string is still describing the live path. And when a
`not X` guard covers two distinguishable absences (e.g. "no rows" vs. "rows with no usable value in
this column"), branch on the more specific condition explicitly rather than letting one message stand
in for both -- a reader cannot tell "nothing arrived" from "something arrived but was empty" unless the
row says which.

## 2026-09-03: A new property test asserted on the label, not the number it described

Date: 2026-09-03
Command: `python -m pytest tests/api/test_valuation_verdict.py -q` under six hand-applied
mutations of `apps/api/services/valuation_verdict.py`, then
`python -m pytest tests/api/test_valuation_verdict_mutations.py -q`.
Failure: Track B added `test_the_peer_clause_names_the_same_basis_as_the_subject_clause` to
guarantee "whatever basis the subject's `source` names, the peer clause must name the same one",
and it was reported as verified on the strength of a passing run. It asserts only on the `source`
STRING. Reintroducing the ND-12 defect -- sampling peers over their own trailing 252 positions
instead of the subject's date range -- moves the published figure from `peer mean 0.0%` to
`peer mean -90.0%` while leaving `source` byte-identical, still reading
`peers: 3 of 3 within 2024-04-06..2025-08-21`. The test passes. The todo entry that specified it
claimed that defect "would have failed such a test"; as implemented, it would not.

**No product exposure.** The pre-existing case test
`test_every_close_in_the_peer_mean_lies_inside_the_subject_window` does catch that mutation
(verified by running the HEAD version of the test file against it). This was a defect in a new
test's coverage claim, not a hole in the panel's behaviour. It is recorded because the coverage
claim was believed and stated, and because the reasoning error is the reusable part.
Root cause: the test was written to the WORDING of the Track B specification, which describes a
relation between two strings ("the peer clause must name the same one"), rather than to the
guarantee that wording exists to protect -- that the computed mean actually uses the period its
label names. A label and the computation it describes are produced by separate code paths
(`valuation_verdict.py:241-261`), so an assertion on one says nothing about the other. This is the
same defect class the module's ten review rounds were about -- an attribution not earned --
reproduced inside the test written to prevent it. Compounded by the reporting error: the test was
called verified after being observed passing, which is not evidence about a test.
Fix: added `test_the_peer_mean_is_computed_over_the_period_its_clause_names`, which asserts a
computed consequence by control vs. treatment -- a peer spike planted outside the subject's window
(on both sides, across seven subject shapes) must not move the published peer mean. The string test
is kept as the labelling layer, with a docstring noting the pair is deliberate. Added
`tests/api/test_valuation_verdict_mutations.py`, a checked-in harness that rebuilds
`valuation_verdict.py` in memory with each of six known defects reintroduced and asserts the
property test that should catch it does fail -- so this evidence is re-derived on every run instead
of resting on someone having checked once. Mutation is in-memory only; the source file is never
written to, so an interrupted run cannot leave a broken module in the tree.
Files changed: `tests/api/test_valuation_verdict.py`, `tests/api/test_valuation_verdict_mutations.py`
(new), `guideline/sop/test-verification.md` (new), `.claude/CLAUDE.md` (new section 8),
`docs/INDEX.md`. `apps/api/services/valuation_verdict.py` was NOT changed -- the panel's behaviour
was already correct.
Prevention: never report a test as verified because it passed; name the broken implementation it was
shown to reject, or call it unverified (`.claude/CLAUDE.md` section 8,
`guideline/sop/test-verification.md`). Specifically, when a test asserts on a label, a source, or any
other attribution, check whether the label and the thing it describes are produced by separate code
paths -- if they are, the string assertion cannot detect them diverging, and a second test must
assert a computed consequence: construct an input the named basis cannot reach and assert the
published figure does not move. Note also that a `-k` filter narrow enough to run only the new tests
will hide the fact that an older test already covers the case, which is how the severity here was
initially overstated; confirm against the full module before concluding a defect is undefended.

## 2026-09-03: Test fixture data was written into the real database, impersonating a real ticker AND a Damodaran vintage

Date: 2026-09-03
Command: an ad-hoc `python` script during Track A2 that imported helpers from
`tests/api/test_valuation_verdict.py` and called them directly, outside pytest.
Failure: silent, and nothing raised. 260 synthetic price bars and one
`corporate_quote_facts` row for **TGT** were written into
`data/processed/moneyview.db`. The bars were byte-for-byte the module's `_SERIES`
fixture -- first date 2024-01-01, close climbing 100 -> 200 then falling to 150,
every volume exactly 100 -- and the facts row carried the fixture's giveaway
`fetched_at='2026-01-01'` with `industry='Semiconductors'`. TGT is a REAL ticker
(Target Corp), so the fabricated series did not read as obviously synthetic: it
sat in the production store impersonating a real company, and any signal computed
for TGT would have been derived from invented prices while reporting ordinary
provenance. Discovered only by accident, when a row count taken for an unrelated
purpose (acquiring AAPL quote facts) showed `stocks` at 68,271 against the 68,011
measured earlier in the same session, and `corporate_quote_facts` at 1 where it
had been 0.

The blast radius was WIDER than that first count revealed, and the second half was
worse. `industry_benchmark` also held 10 fabricated rows -- the whole
`tests/fixtures/industry_rows_technology.py` basket under vintage `2026-01-01`,
with `_store_a_pe_vintage()`'s three round trailing PEs of 20.0 / 25.0 / 30.0.
Because a vintage was now present, the trailing-PE row STOPPED REFUSING and began
publishing: `build_verdict("AAPL")` returned a PE of 44.70 against `sector avg
25.0`, sourced as `Damodaran 2026-01-01 top-5-by-ROC sector basket (3 of 5
industries)`. Every part of that sentence was true of the stored data and false of
the world. Track A1 -- "load a Damodaran vintage" -- appeared satisfied when no
vintage had ever been obtained. This was caught only because the figures were
inspected against expectations (A1 was known to be outstanding, so a computing PE
row was impossible) rather than by any check in the code.
Root cause: every database guard in `tests/conftest.py` is a pytest FIXTURE.
`_isolated_db` monkeypatches `db_service._DB_PATH` to a tmp file; `_forbid_the_real_database`
patches `sqlite3.connect` to refuse the real path. Both are inert the moment a test
module is imported and its helpers are called from a plain script -- the fixtures
never run, `_DB_PATH` keeps its production default, and `_facts`/`_bars` write
wherever it points. The protection lived with the RUNNER rather than with the code
that performs the write, so it evaporated the moment the code was invoked any other
way. `_forbid_the_real_database`'s own docstring anticipates the general shape of
this ("a test that builds its own connection string bypasses it entirely") without
covering the case where the guard itself is simply not active.
Fix: deleted the contaminated rows -- 260 from `stocks`, 1 from
`corporate_quote_facts`, and 10 from `industry_benchmark` (the whole `2026-01-01`
vintage, confirmed identical to `TECHNOLOGY_ROWS` by name set and `after_tax_roc`
to 1e-12 before deleting). Verified `stocks` back to its original 68,011, only
AAPL remaining in `corporate_quote_facts`, `industry_benchmark` back to empty, and
AAPL's 1,701 statement rows and 1,310 bars intact. `build_verdict("AAPL")` now
correctly refuses trailing_pe with `no_vintage` again. Installed the refusal at IMPORT TIME in `tests/__init__.py`: it
wraps `sqlite3.connect` and raises on any attempt to open the real database,
armed by the same act that makes the helpers reachable rather than by the runner.
Importing any `tests.*` module executes that file, so all 20 test modules
containing INSERT are covered without each having to remember. It is not
bypassable -- no test has a legitimate reason to write to the developer's real
database, so an opt-out would only ever be reached for the wrong reason. Under
pytest nothing changes: `_isolated_db` already redirects `_DB_PATH`, so the
guarded path is never requested.

A first attempt put a plain `refuse_the_real_database()` function in
`conftest.py` and called it from `_facts`/`_bars`. That was discarded before
committing, for two reasons. It covered ONE module out of twenty. And it was
strictly weaker: it inspects `db_service._DB_PATH`, so it is blind to a test that
builds its own connection string -- the exact bypass `_forbid_the_real_database`'s
docstring already warns about. The connect-level guard catches both, verified
against a module doing each.

Verified by reproducing the incident exactly -- importing `_facts` and `_bars`
outside pytest and calling them now raises instead of writing -- and by confirming
the guard stays silent for tmp files and `:memory:`. Note the first verification
run was misleading: the explicit helper ran first and masked the new guard, so the
guard had to be re-tested through a module that did not call it.
Files changed: `tests/__init__.py`.
Prevention: a guard implemented as a pytest fixture protects the test RUN, not the
code, and evaporates the moment the code is invoked any other way. Arm safety at
import, not at fixture setup, so it cannot be skipped by the caller choosing a
different entry point -- and prefer the CHOKEPOINT the operation must pass through
(`sqlite3.connect`) over the configuration it usually reads (`_DB_PATH`), because
only the former catches the caller who bypasses that configuration. Second
lesson: synthetic fixtures that borrow REAL ticker
symbols (TGT, and this module's P1/P2/P3 do not) are undetectable once loose in a
production store -- a fixture ticker should be one that cannot be mistaken for a
listed company. Third, and most important: contamination that makes a refusing row
START COMPUTING is far more dangerous than contamination that breaks something. A
broken row gets investigated; a row that begins publishing a plausible number with
an authoritative-looking source reads as PROGRESS, and here it briefly looked like
Track A1 had been completed. When a long-refusing signal suddenly resolves, verify
the input arrived the way you think it did before believing the output.

## 2026-09-03: A decision could store fabricated figures under a captured attribution

Date: 2026-09-03
Command: `record_decision(ticker="ZZTOP", action="buy", memo="cheap on FCF")` through
the real default loader, against a fresh database holding one price bar for ZZTOP and
nothing else -- no statements, no `corporate_metrics` row, no equity bridge.
Failure: the row came back with `dcf_value=5135.11` (an ENTERPRISE VALUE, not a
per-share figure), `dcf_implied_return=0.0` (fabricated: `f(price, price) - 1`),
`roic=23.0` and `wacc=11.25` (both derived from `sum(ord(char) for char in
f"{ticker}:{sector}")`, a hash of the ticker's letters), all stamped
`figures_source='corporate_comparison._dcf_snapshot'` with
`figures_unavailable_reason` left NULL -- i.e. presented as captured model output.
`investment_decision`'s entire reason for existing is that a number and its
attribution cannot diverge; this was the DEFAULT path, not an edge case reached only
through misuse.
Root cause: `_default_figures_loader` (`apps/api/services/investment_decision.py`)
called `_dcf_snapshot` and `corporate_metrics_service.metrics_for_ticker`, but
discarded the two discriminators each already computes for exactly this situation.
`_dcf_snapshot` (`corporate_comparison.py`) returns `estimated_value =
enterprise_value` when the equity bridge does not resolve, and feeds `current_price`
in as `intrinsic_value`, so `dcf_implied_return` is 0.0 by construction -- both
survive in the comparison table only because `bridge_quality` travels beside the row
and every consumer is required to check it (see the 2026-08-05 entry below, which
this defect re-breaks in a new consumer). `_default_figures_loader` never read
`bridge_quality` and `investment_decision` has no column for it.
Separately, `corporate_metrics_service.load_fallback_metrics` already returns
`(metrics, is_real)`, and `metrics_for_ticker` (the function `_default_figures_loader`
called) discarded `is_real` at its own `fallback, _ = load_fallback_metrics(ticker)`.
Fix: added `metrics_for_ticker_with_provenance`, which returns `(metrics, is_real)`
without changing `metrics_for_ticker`'s existing behavior (it now delegates to the new
function and discards the flag itself, at the one call site that is allowed to).
`_default_figures_loader` now calls the provenance-carrying function and also reads
`_dcf_snapshot`'s `bridge_quality`, returning both alongside the figures.
`record_decision` gates on them the same way it already gated on a non-positive
price (`investment_decision.py`, the pre-existing guard this mirrors): if
`bridge_quality == "missing"` or `metrics_are_real is False`, the decision is stored
as unavailable, with a reason string naming which discriminator fired, instead of
with fabricated figures. Verified by reproducing the incident as a permanent test
(`test_a_ticker_with_no_statements_no_metrics_row_and_no_bridge_is_refused_not_fabricated`
in `tests/api/test_investment_decision_record.py`), then removing the new guard and
re-running it: it failed by reproducing the exact fabricated row from the incident
(`dcf_value=5135.11`, `dcf_implied_return=0.0`), confirming the guard is load-bearing
before restoring it.
Files changed: `apps/api/services/corporate_metrics_service.py`,
`apps/api/services/investment_decision.py`,
`tests/api/test_investment_decision_record.py`.
Prevention: this is the THIRD time this exact defect class has appeared -- 2026-08-03
(Net Debt silently misread), 2026-08-05 (enterprise value presented as a per-share
figure), and here. All three share one shape: a function computes a quality/realness
discriminator beside a headline figure, and a new caller reaches for the figure
without also reaching for its discriminator, because nothing forces the two to travel
together. Grep test for any future consumer of `_dcf_snapshot` or
`corporate_metrics_service`: if it reads `estimated_value`/`dcf_value`,
`dcf_implied_return`, `roic`, or `wacc` without also reading `bridge_quality` (or,
for the metrics path, checking realness), that is this defect recurring a fourth
time. A permanent record is the least forgiving place for this to recur, because
unlike a snapshot it never expires and is never silently superseded by the next
refresh -- a fabricated row, once written, is what "what the user believed" says
forever.

Amendment, same day, found while verifying the fix rather than the code: the guard
above is TWO guards in an `elif` chain (`bridge_quality == "missing"` and
`metrics_are_real is False`), and the ZZTOP reproduction trips BOTH at once. So the
mutation recorded above -- "removing the new guard" -- removed them together, and
each one alone could be deleted with the whole suite still green. The report read as
though the fix were pinned; it pinned only the pair. Two further mutations showed the
same for the wiring: hardcoding `bridge_quality="ok"` or `metrics_are_real=True`
inside `_default_figures_loader` also left 949 tests passing, because whichever
discriminator was still wired went on refusing ZZTOP. And
`metrics_for_ticker_with_provenance`, the function the whole fix rests on, had no
direct test at all -- its flag could be inverted unnoticed.

Closed with four tests in `tests/api/test_investment_decision_record.py`:
`test_a_missing_equity_bridge_is_refused_even_when_the_metrics_are_real` and
`test_hashed_metrics_are_refused_even_when_the_bridge_resolves` (injected loaders
setting exactly one discriminator, so each guard has a case only it can catch),
`test_the_default_loader_reports_both_discriminators_from_their_real_sources`
(asserted on the loader's returned dict, not through the guard chain, so each key is
pinned to its own source), and
`test_metrics_provenance_separates_a_stored_row_from_a_hashed_fallback`. All six
mutations above are now caught, each by a named test.

The generalisable lesson is about the mutation itself, not this fix: when a guard is
a chain of conditions, a single scenario that trips several of them proves only that
AT LEAST ONE is wired. Mutate the conditions ONE AT A TIME, and require a scenario
that isolates each -- otherwise the strongest-sounding evidence a test suite can
offer ("I broke it and the test failed") certifies less than it appears to, and does
so in exactly the confident register that stops further checking. That failure mode
is this repo's own subject matter: a verification wearing an attribution it has not
earned.

## 2026-09-04: 880 snapshot rows were deleted from the real database, unnoticed for a day

Date: 2026-09-04 (loss occurred 2026-09-03)
Command: discovered while running `python scripts/reset_snapshots.py`. The script
was expected to clear 139 + 0 + 880 rows, the figures Spec section 7 measured on
2026-09-03. It reported 139 + 0 + **0**: the live `_v3` table was already empty.
Failure: `corporate_comparison_snapshots_v3` lost all 880 rows across 20 snapshot
versions. Point-in-time snapshot rows cannot be regenerated -- their inputs have
moved -- so this is unrecoverable except from a backup. No error was raised, no
log recorded it, and nothing noticed for a day. The plan, the spec and
`guideline/sop/todo.md` all went on quoting 880 as a live figure after it was
false.

Root cause: **bounded by evidence, not fully named.** What is established:

- The 2026-09-03 14:04:33 backup (`moneyview.db.pre-tgt-cleanup-backup`) holds all
  880 rows across 20 versions; the database's next and last write before
  2026-09-04 was at 17:26:25, and by then `_v3` was empty. The loss happened
  inside that 3h22m window.
- `corporate_comparison_snapshots` (v1) kept all 139 of its rows. Whatever ran
  targeted `_v3` specifically.
- **Retention is excluded.** `SNAPSHOT_RETENTION_DAYS = 365` gives a cutoff of
  2025-09-03; the oldest of the 880 rows is dated 2026-04-12. Zero rows were
  eligible. Verified by running the predicate against the backup.
- **The orphan delete is excluded.** `corporate_comparison.py` deletes only
  `WHERE snapshot_version = ? AND ticker NOT IN (...)` -- one version, and only
  tickers absent from the live response. It cannot remove 20 versions.
- **`scripts/reset_snapshots.py`'s operator entry point is excluded.** It copies
  the database to `moneyview.db.pre-snapshot-reset` before deleting; that file's
  NTFS creation time is 2026-09-04 16:16:20. It had never existed before, so
  `__main__` had never run.
- **pytest is excluded.** `tests/conftest.py`'s autouse `_isolated_db` repoints
  `db._DB_PATH` at `tmp_path`, and `tests/__init__.py` refuses the real database at
  connect time (in place since 14:54:35 that day, before the window closed).
  `tests/scripts/__init__.py` exists, so the guard is reachable for the reset
  test specifically.

What remains consistent with every observation: an ad-hoc call to
`reset_snapshots(conn)` against a real `get_db()` connection -- outside pytest and
outside `__main__` -- during Task 1 of the snapshot-overhaul backend plan, whose
report documents mutating that module to exactly
`SNAPSHOT_TABLES = ("corporate_comparison_snapshots_v3",)` and later restoring it.
That mutation's blast radius is precisely the observed damage: v3 emptied, v1
untouched. `reset_snapshots(conn)` takes any connection and writes no backup.
**The exact command is not established** -- no shell history from that session
survives -- and this entry does not claim it as fact.

Fix: none to the data. Recovered nothing, because nothing needed recovering by the
time it was found: the snapshots were being cleared deliberately anyway (Track E7),
and `moneyview.db.pre-tgt-cleanup-backup` still holds the 880 rows if they are ever
wanted. The reset was completed on 2026-09-04 and `investment_decision` was created
by `init_db()` in the same pass.

Files changed: none. This entry is the deliverable.

Prevention: two distinct lessons.

1. **The real-database guard protects pytest and nothing else.** It is installed by
   `tests/__init__.py`, so it exists only for code that imports the test package.
   A REPL, an ad-hoc `python -c`, or any script importing `apps.api.services.db`
   directly reaches `data/processed/moneyview.db` with no guard, no confirmation
   and no backup. `reset_snapshots(conn)` in particular is a delete-everything
   function that accepts any connection and is safe only by convention -- the
   backup lives in `__main__`, which is exactly the path a careless caller skips.
   Moving the backup (or a refuse-unless-explicitly-confirmed check) into the
   function itself would close this.

2. **Mutating a destructive function leaves a loaded gun in the working tree.**
   This repo's own discipline (CLAUDE.md section 8) requires breaking the source to
   prove a test catches it. When the source under mutation *deletes data*, the
   mutated state is not merely a failing test -- for as long as it is applied, every
   invocation of that code path does different damage than the author expects. The
   mutation here narrowed a three-table delete to a one-table delete, and the one
   table it kept is the live one. Mutate destructive code paths against a copy of
   the database, or make the function inert without an explicit opt-in, so that the
   window between "mutate" and "restore" cannot cost anything.

Hardened 2026-09-04, after this entry was first written. `reset_snapshots(conn)`
now refuses a connection attached to `data/processed/moneyview.db` unless the
caller passes `allow_real_database=True`, and backs the database up itself when
they do -- so the safety no longer depends on which entry point a caller happened
to use. The backup runs through SQLite's backup API on its own read-only
connection (a file copy can miss committed pages still in the WAL sidecar, and
backing up through a connection holding an open write transaction deadlocks), and
its filename carries a microsecond timestamp so no run can clobber an earlier
copy. Five mutations verify it, each caught by a named test: guard removed;
opt-in ignored; backup skipped; fixed backup name; and `_REAL_DB` repointed at a
harmless path -- that last one because every other test monkeypatches the
constant, so without it the guard could be aimed anywhere and the suite would
stay green.

The generalisable point: a figure measured once and then quoted repeatedly becomes
an assertion about the present. Spec section 7, the backend plan and the todo all
carried "880 rows" for a day after it was zero, and each restatement made it look
better attested. Re-measure before an irreversible step, not because the number was
wrong when taken, but because nothing tells you when it stops being true.

## 2026-09-05: `GET /cases/{id}/diff` returns 500 when a MIXED coalition is unrunnable

Date: 2026-09-05
Command: `POST /cases/1/fork {"case_name":"c4","overrides":{"case":{"wacc_stable":0.15,"roic_stable":0.20}}}`
(200), then `GET /cases/2/diff` (500).
Failure: `ValueError: roic_stable 12.0000% must exceed wacc_stable 15.0000% when
terminal growth is positive, otherwise terminal growth destroys value`, uncaught,
turned into a 500 by FastAPI's default handler. The parent (`roic 0.12 > wacc
0.074`) and the child (`0.20 > 0.15`) are each stored and each runnable; only one
of the four coalitions `shapley_contributions` evaluates for two changed inputs
-- wacc moved without roic -- fails the engine's own runnability check.
Root cause: `diff_case` in `apps/api/services/case_diff.py` called
`run_case_payload` directly, both inside the Shapley metric closure and at the
two direct calls for `parent_value`/`case_value`, with no handling for the
engine's `ValueError`. Shapley evaluates every one of the 2^k coalitions,
including combinations neither stored case holds; when the engine refuses one
of them, the attribution cannot be computed, and computing it from only the
coalitions that DID run would silently drop a term and break conservation --
the exact defect this module exists to prevent.
Fix: added a `_metric` closure in `case_diff.py` that wraps every
`run_case_payload` call (the Shapley metric and both direct calls) and
re-raises the engine's `ValueError` as `DiffRefused("unrunnable_coalition: ...")`,
naming the engine's own words. The route already maps `DiffRefused` to a 422.
Files changed: `apps/api/services/case_diff.py`.
Prevention: `tests/api/test_case_diff.py::test_an_unrunnable_intermediate_coalition_is_refused`
reproduces the exact fork above and asserts `DiffRefused` with the
`unrunnable_coalition` prefix; `tests/api/test_fork_diff_routes.py::test_an_unrunnable_coalition_is_a_422_at_the_route`
asserts the 422 and prefix at the route. Mutation-verified: removing the
try/except lets the bare `ValueError` escape, and the service test then fails
on `ValueError` rather than `DiffRefused`.

## 2026-09-05: `GET /cases/{id}/diff` reported a 56%-wrong value with no refusal, for a child whose segment set differed from its parent's

Date: 2026-09-05
Command: a child created directly (not through `fork_case`) -- `POST /valuation/cases`
with `parent_case_id` set, or `valuation_seed.py`'s seeding path -- whose segment set
differs from its parent's, then `GET /cases/{id}/diff`.
Failure: `/diff` reported `69.819691` for `value_per_share_diluted` where the case's own
stored value was `44.718570` -- a 56% error wearing an exact Shapley attribution, with
no refusal raised at all. `diff_case` rebuilds a child's overrides by diffing its stored
columns against the parent's, then replays those diffs against the parent to recompute
a "child" value; nothing checked that this reconstruction actually reproduces the
child's own stored row.
Root cause: a directly created child can differ from its parent in STRUCTURE, not just
value -- a dropped or added segment -- so reapplying the reconstructed column diffs to
the parent lands on a value for a case that does not exist. `diff_case` never compared
its reconstruction against `run_stored_case(case_id)`.
Fix: `diff_case` now calls `run_stored_case(case_id)` and raises
`DiffRefused("not_a_fork: ...")` when the reconstructed `case_value` does not match it
within `math.isclose(rel_tol=1e-7, abs_tol=1e-9)`, before the response is built.
Files changed: `apps/api/services/case_diff.py` (commit `093854d`).
Prevention: `tests/api/test_case_diff.py::test_a_directly_created_child_that_drops_a_segment_is_refused`
and `tests/api/test_fork_diff_routes.py::test_a_child_that_is_not_a_fork_is_refused_at_the_route`
reproduce a dropped segment directly and assert the `not_a_fork` refusal at both the
service and the route. CLAUDE.md §7 names exactly this shape -- "wrong output, wrong
data, no error raised" -- as the archetype that must be recorded; this is this branch's
clearest instance of it.

## 2026-09-05: `POST /cases/{id}/fork` 500s on a malformed envelope, and on a whole-number float into an INTEGER column

Date: 2026-09-05
Command: `POST /cases/{id}/fork {"case_name": "c1", "overrides": "nope"}` (well-formed
JSON, wrong shape); and `POST /cases/{id}/fork {"case_name": "c2", "overrides":
{"case": {"wacc_converge_from": 6.0}}}` (a whole-number float into an INTEGER column).
Failure: the first raised `AttributeError: 'str' object has no attribute 'get'` inside
`effective_changes` (`overrides.get("case")` called on a str), a 500. The second stored
`6.0` into `wacc_converge_from`, and the engine's own arithmetic downstream (`[0.0] *
lead` with a float `lead`) raised `TypeError: can't multiply sequence by non-int of type
'float'`, also a 500.
Root cause: shared between both -- free-form JSON leaves (`overrides`, and any leaf
inside it) reached deeper layers unvalidated. Neither the request schema nor
`_as_number` distinguished a malformed envelope from a well-typed one, nor a
whole-number float (JSON's `6.0`, meaning the integer `6`) from a genuinely fractional
one on a column the engine treats as an integer.
Fix: `ForkOverrides`/`ForkRequest` in `apps/api/models/schemas.py` now type `overrides`,
`overrides.case` and `overrides.segments.*` as objects with `extra="forbid"`, refusing a
scalar with FastAPI's own 422 before it reaches the service. `_as_number` in
`case_fork.py` gained an `_INTEGER_FIELDS` branch: a float is accepted only when
`value.is_integer()` and converted to `int`; a fractional float is refused with
`not_a_number:`.
Files changed: `apps/api/models/schemas.py`, `apps/api/services/case_fork.py` (commits
`8fb7fbc`, `f60ace3`).
Prevention: `tests/api/test_fork_diff_routes.py::test_a_string_overrides_envelope_is_a_422`
(and its `case`/`segments`-scoped siblings) cover the envelope shape;
`tests/api/test_case_fork.py::test_a_whole_number_float_on_an_integer_field_forks_and_stores_an_int`
and `test_a_fractional_float_on_an_integer_field_is_refused` cover the INTEGER-column
float. One entry covers both: they share a root cause, free-form leaves reaching the
engine unvalidated.

## 2026-09-05: `GET /cases/{id}/diff` 500s on the only parent/child pair the product ships

Date: 2026-09-05
Command: `ensure_valuation_cases_seeded()` (case 1 `spacex_2026_04_pre_prospectus`, no
parent; case 2 `spacex_2026_06_post_prospectus`, child of 1), then `GET /cases/2/diff`.
Failure: 500. `ForkRefused: not_a_number: as_of_date must be a number, got str`, uncaught
-- the diff route handled only `CaseNotFound` and `DiffRefused` -- on the only
parent/child pair the product actually ships.
Root cause: `diff_case` rebuilds the child's overrides from every `_CASE_COLUMNS` entry
except `case_name`/`parent_case_id`. That set still included the TEXT columns `ticker`
and `as_of_date` (db.py), which reach `effective_changes` -> `_unwrap` -> `_as_number`
and raise `ForkRefused`, a type the diff route's `except` clauses did not name. "A
changed input" was defined by subtraction (columns minus two names) in both
`case_fork.py` and `case_diff.py`, and by type in neither -- each module assumed the
other had excluded the strings.
Fix: defined `_NON_NUMERIC_CASE_FIELDS = frozenset({"ticker", "as_of_date"})` once, in
`case_fork.py`, and subtracted it from `_SETTABLE_CASE_FIELDS`; `case_diff.py` imports
and skips the same set when rebuilding overrides rather than restating it. The diff
route also gained `except ForkRefused` -> 422, as defence in depth. Measured after the
fix: the seeded pair changes 25 inputs and is refused with `too_many_changed_inputs`,
not a 500.
Files changed: `apps/api/services/case_fork.py`, `apps/api/services/case_diff.py`,
`apps/api/routes/valuation.py`.
Prevention: `tests/api/test_case_diff.py::test_the_seeded_pair_is_refused_by_the_cap_not_a_500`
reproduces the exact seed and asserts `DiffRefused` with `too_many_changed_inputs`, not a
500; a route-level sibling in `test_fork_diff_routes.py` asserts 422 with the same
prefix. Related to, but distinct from, the `unrunnable_coalition` entry above: both are
"diff 500s on a case nobody tested against the real seed", but that one is an
engine-level refusal reached only inside a Shapley coalition, and this one is a
validation-layer crash reached on the very first call.

## 2026-09-06: `simulate_case` 500s when two entirely finite stated parameters overflow to `inf` inside the engine

Date: 2026-09-06
Command: not test-discovered -- found by probing the review questions directly against
`apps/api/services/case_simulate.py` after a dispatched reviewer hit a rate limit, by
sweeping single-field extremes (1e±300) and then paired combinations of settable case
fields. `{"case.cash": 1e308, "case.ipo_proceeds": 1e308}` and
`{"segment.Core.margin_target": 1e300, "case.shares_basic": 1e-300}` both produced
`value_per_share_diluted = inf` with the engine raising nothing; end to end through
`simulate_case`, with both `cash` and `ipo_proceeds` distributed
`uniform(9.9e307, 1.0e308)`, every one of 1000 draws overflowed and the call raised
`ValueError: autodetected range of [2.3646264743494388e+305, inf] is not finite` from
inside `np.histogram` -- a bare `ValueError` from a numpy frame that the route's
`SimulateRefused`/`CaseNotFound` handling does not name, so it escapes as a 500 on a
request whose every stated distribution parameter is finite and passes
`distributions.validate`.
Root cause: `simulate_case`'s sampling loop only ever branches on the engine RAISING
(`except ValueError`, classified by `engine_refusals.classify`). It never checked the
metric it received on the SUCCESS path. `cash` and `ipo_proceeds` are summed together in
the engine's equity bridge; each value is a legitimate finite `float`, but their sum can
exceed float64's max (~1.7977e308) and silently becomes `inf` -- a successful return with
a number that is not one. Nothing before `np.histogram` treated "the engine returned
non-finite" as a distinct, expected outcome of a Monte Carlo draw.
Fix: after obtaining `value = run_case_payload(case, overrides)[METRIC]` and before
appending it, `simulate_case` now checks `math.isfinite(value)`. A non-finite result is
counted into `refusals` under a new code, `non_finite_result`, and the row is skipped
(`continue`) rather than appended to `values` -- the same accounting treatment as an
engine refusal, because a draw that produces nothing usable is exactly what the refusal
accounting exists for, even though the engine itself raised nothing.
`non_finite_result` is deliberately NOT added to `engine_refusals.REFUSAL_CODES`: that
table maps engine refusal MESSAGES (a `raise ValueError` site), and this is a successful
return, not a message to match.
Files changed: `apps/api/services/case_simulate.py`, `tests/api/test_case_simulate.py`.
Prevention: `tests/api/test_case_simulate.py::test_a_non_finite_engine_result_is_counted_not_raised`
reproduces the exact `cash`/`ipo_proceeds` band above and asserts the call returns
normally with `runs_refused == 1000`, `refused_fraction == 1.0`, suppression active, and a
`non_finite_result` refusal group;
`test_the_accounting_identity_holds_for_non_finite_results` asserts
`runs_valid + runs_refused == runs_requested` still holds on that same response.
Mutation-verified: removing the `math.isfinite` guard reproduces the exact numpy
`ValueError` above rather than a clean refusal. A wider, non-overflowing band
(`cash`/`ipo_proceeds` both `uniform(1e307, 1e308)`) reaches a MIXED state -- 34 of 1000
draws non-finite, `refused_fraction = 0.034` (below the suppression cap) -- and the
response is not suppressed: it reports `p10`/`p50`/`p90`/`mean`/`histogram`/
`association_among_accepted_samples` computed over the 966 finite survivors only, with
the accounting identity still holding across all three fields. This mixed case is not
separately asserted by a checked-in test when this entry was written;
commit `a1a7d86` added `test_a_partly_non_finite_run_reports_over_the_survivors_and_says_so`
one commit later, which pins exactly that state.


## 2026-09-06: `/simulate` 500s on a well-formed request whose distribution drew infinities

Date: 2026-09-06

Command: `POST /api/v1/valuation/cases/{id}/simulate` with
`{"case": {"wacc_converge_from": {"shape": "normal", "mean": 1e308, "sd": 1e308}}}`,
and separately with `{"case": {"shares_basic": {"shape": "normal", "mean": 1.79e308, "sd": 1e306}}}`.

Failure: HTTP 500 on both. The first raised
`OverflowError: cannot convert float infinity to integer` from `_native`'s
`int(value)`, which is called outside the sampling loop's `try`. The second was
worse: the infinite draws were ACCEPTED by the engine (the value came back 0.0,
finite), so they landed in `accepted_rows` and the failure surfaced later inside
`spearman` as `x and y must be finite`. Neither is a refusal a caller can act on.

Root cause: three modules held three different non-finite rules and none of
them owned the DRAW. `distributions.py` rejects non-finite *parameters*,
`rank_correlation.py` rejects non-finite *inputs*, and `case_simulate.py` counts
a non-finite engine *result* as a refused sample. Finite parameters do not imply
finite draws -- `normal(1e308, 1e308)` yields 229 infinities per 1000 from
parameters `validate` accepts without complaint -- so an infinite draw fell
through the gap between "parameters" and "results".

A prior review had established that `math.isfinite` was a complete guard, and
that was true of the engine's RETURN path; the finding was then generalised to
the endpoint, which it did not cover. The gap was one frame earlier.

Fix: `_draw` now refuses a distribution whose draws are not all finite,
raising `SimulateRefused("invalid_distribution: ...")` naming the field and how
many of the draws overflowed. Refused rather than counted, because a
distribution whose draws overflow is a property of the caller's stated request,
not an unlucky sample. That leaves one home per rule: `distributions.py` owns
parameters, `case_simulate` owns draws and results, and `rank_correlation`'s
guard becomes unreachable defence in depth from this path.

Found in the same pass and fixed alongside: every surviving value can be finite
while an AGGREGATE of them is not. 966 survivors near 1e306 sum to `inf`, so
`mean` overflowed while every percentile stayed finite, and it reached the wire
as `"mean": null` -- the shape the omit-not-null rule exists to prevent, and
indistinguishable to a reader from an unmeasurable value. Each summary figure is
now kept or omitted on its own merit, with a `not_finite` note naming what was
dropped and why.

Files changed: `apps/api/services/case_simulate.py`,
`tests/api/test_case_simulate.py`.

Prevention: found by the final whole-branch review probing the boundary
between the three modules' non-finite rules -- not by any test, and not by the
eleven per-task fix rounds that preceded it. The lesson is narrower than "test
more": when two modules each guard a different stage of the same value, the
untested territory is the stage BETWEEN them, and nobody owns it by default.
Both paths now have tests, and both fail if the draw guard is removed.

## 2026-09-21: records sync stopped for good once a forked valuation case lost a name clash

Date: 2026-09-21
Command: final whole-branch review of `records-peer-sync`, reproduced with the two-PC `PC` harness in
`tests/api/records_sync/test_service.py`
Failure: PC-A held `conservative_AAPL_2026` and a fork of it; PC-B independently held its own
`conservative_AAPL_2026`. After syncing A, then B, then A, A's `last_error` stayed
`FOREIGN KEY constraint failed` on every sync, nothing was published, and an event added on A
afterwards never reached B. The local records kept working, so nothing looked wrong except the
status line.
Root cause: `apply_state` (`apps/api/services/records_sync/store.py`) rewrote a changed record by
DELETE then INSERT. Losing the name clash changes A's own case (it is renamed
`<name> (from <pc>)`), so A's case was deleted -- but `valuation_case.parent_case_id` references
`valuation_case(id)` with no ON DELETE clause and `foreign_keys=ON`, so deleting a case a local fork
points at raised. The whole apply transaction rolled back, and the same clash recurred on every
later sync. The trigger is ordinary: `conservative_<TICKER>_<vintage>` names are deterministic, so
both PCs hold them, and forking one is the normal workflow.
Fix: an existing record is now UPDATED in place, keeping its local id, and only a case's segments and
narratives are deleted and re-inserted. The Task 5 name-swap guarantee is kept by two passes: pass 1
parks every case about to be updated under a unique temporary name (its own sync_uid), deletes every
absent case and clears the children of every case being updated; pass 2 writes the real values,
inserts new cases, then inserts children.
Files changed: `apps/api/services/records_sync/store.py`, `tests/api/records_sync/test_service.py`,
`tests/api/records_sync/test_store.py`, `ERROR-LOG.md`.
Prevention: `test_a_forked_case_that_loses_a_name_clash_does_not_stop_records_sync` replays the
reviewer's scenario and `test_an_updated_case_keeps_its_local_id` pins the id; both fail when
existing cases are deleted and re-inserted again. The wider lesson: "replace the whole record"
described the data a merge must produce, and was implemented as a row operation. A row that other
local rows point at by id cannot be replaced by delete-and-insert, whatever the payload says.

## 2026-09-26: `/simulate` 500s on a negative seed

Date: 2026-09-26
Command: whole-branch review of `cases-ui`, reading `apps/api/services/case_simulate.py:210-213`
against `apps/api/routes/valuation.py`'s simulate route, confirmed with `python -c "import numpy as
np; np.random.default_rng(-1)"`.
Failure: `POST /api/v1/valuation/cases/{id}/simulate` with a negative `seed` returns HTTP 500, not a
refusal.
Root cause: `case_simulate.simulate_case` passes a caller-supplied `seed` straight to
`np.random.default_rng(seed)` with no range check. numpy raises `ValueError: expected non-negative
integer` for any negative seed, and the route only catches `CaseNotFound` and `SimulateRefused`
(`apps/api/routes/valuation.py`'s `simulate_valuation_case`), so that `ValueError` reaches FastAPI
unhandled and surfaces as a 500.
Fix: first a client-side guard only: `apps/web/app/cases/changeRows.ts`'s `buildSimulateRequest`
blocks a negative or non-integer seed before a request is sent (`seedProblem`). That left direct
API callers exposed. The backend was then fixed later the same day, on the same branch:
`simulate_case` now refuses any seed that is not a non-negative integer with
`SimulateRefused("invalid_seed: ...")`, mirroring the `invalid_runs` check beside it. The route
maps that to a 422 like every other simulate refusal. A float or string seed hit the same 500 by a
different exception (numpy's `TypeError`), and the same check now refuses it. A bool is refused
too: Python counts it as an int, but no caller means `True` as a seed.
Tests: `tests/api/test_case_simulate.py::test_a_seed_that_is_not_a_non_negative_integer_is_refused`
covers -1, 1.5, True and "7". `test_a_zero_seed_is_accepted_and_echoed` covers 0. An `invalid_seed:`
row in `tests/api/test_simulate_route.py`'s prefix table checks the route's 422. Each clause of the
guard was mutated in memory, one at a time, and caught by a test only it can fail. Dropping
`seed < 0` brings back the route 500 and fails [-1]. Dropping the bool check fails [True].
Dropping the int check fails [1.5] and ["7"].
Files changed: ERROR-LOG.md, guideline/sop/todo.md, apps/api/services/case_simulate.py,
tests/api/test_case_simulate.py, tests/api/test_simulate_route.py.
Prevention: validate every caller-supplied value at the boundary where it can still be refused
with a named code. `runs` was validated there from the start; `seed` sat three lines below it and
was passed straight to numpy. A parameter handed to a library that raises its own exception types
is a 500 waiting for a caller who does not use the one UI that guards it.

## 2026-09-26: legacy news rows are still duplicated on write after the 2026-09-10 hash fix

Date: 2026-09-26
Command: a todo.md review, re-measuring G5 read-only against `data/processed/moneyview.db`:
group `news` by `(ticker, url)`, then compare each row's `hash` with
`news_identity_hash(ticker, url)`.
Failure: silent. There are 114 duplicate rows across 95 `(ticker, url)` groups, against the 32
measured on 2026-09-10. G5 said "the write path can no longer add more", and it was wrong.
Nothing wrong is displayed, because `get_news_bulk` collapses by url, but duplicates keep
being stored.
Root cause: the 2026-09-10 fix changed the identity hash from `headline + url` to
`news_identity_hash(ticker, url)` for NEW writes only. The 432 rows already stored kept
their old hashes, and there was no migration. Dedup is `INSERT OR IGNORE` on the `UNIQUE`
hash column, so re-fetching an article first stored before the fix computes a new-scheme
hash, finds no collision with the old row, and inserts a second copy.
Evidence:
- 82 of the 95 groups hold exactly one new-scheme row beside older rows.
- 2,500 rows carry the new-scheme hash.
- The remaining 432 are exactly the rows that existed at the fix.
- It is bounded at one extra copy per pre-fix article, because the new hash collides after that.
Fix: fixed the same day. `scripts/rekey_news.py` keeps the lowest id per `(ticker, url)`,
deletes the rest, and gives the kept row `news_identity_hash(ticker, url)`, so the write path
recognises it from now on. Url-less rows are left alone. It refuses the real database without
`allow_real_database=True` and backs it up first, reusing `reset_snapshots.py`'s collision-safe
backup helpers (which gained an optional backup-name label).
Run against the real database on 2026-09-26, with no app server running:
- A read-only preview predicted 114 deletions and 400 re-hashes. The run reported exactly
  `{deleted: 114, rehashed: 400}`.
- Afterwards: 2,818 rows, 0 duplicate `(ticker, url)` rows, 0 legacy-hash rows, and
  `PRAGMA integrity_check` ok.
- The backup `data/processed/moneyview.db.pre-news-rekey-20260926T044735_452687` holds the original 2,932 rows and is also intact.
Tests: `tests/scripts/test_rekey_news.py`. One test reproduces the defect, then closes it: a
pre-fix row lets a re-save add a copy, and after the re-key the same save is ignored.
Six in-memory mutations were each caught by a named test:
- keeping the highest id instead of the lowest;
- skipping the re-hash;
- grouping by url alone;
- removing the refusal;
- removing the backup;
- including url-less rows.
Files changed: ERROR-LOG.md, guideline/sop/todo.md, scripts/rekey_news.py,
scripts/reset_snapshots.py (backup label parameter only), tests/scripts/test_rekey_news.py.
Prevention: changing an identity function that backs a UNIQUE constraint is a data
migration, not only a code change. Rows written under the old identity must be re-keyed
in the same change. Otherwise the constraint quietly stops recognising them, and the
dedup that "works" in tests (which start from an empty table) does not work on real data.

## 2026-10-17: SOXX, SKYY and BOTZ showed "—" on the market page (unsettled live bar, PR #70)

Date: 2026-10-17 (found while checking the market overview expansion, PR #70).
Command: `GET /api/v1/market/indices`; the market page (`/`) cards and table for SOXX, SKYY, BOTZ.
Failure: last_close, 1D and 1M came back null for those three tickers, so the page rendered "—". The unsettled bar also reached `get_index_detail`.
Root cause: `_fetch_live_ohlcv` built rows with `float(row.get("Close", 0) or 0)`. NaN is truthy, so the newest Yahoo bar (NaN OHLC, real volume, normal during the US session) passed through. `_save_ohlcv_rows_to_connection` dropped it before writing, but the function returned its own unfiltered rows, which went into the provider TTL cache and the stale-refresh path. `get_all_indices` guards `last is None`, which misses NaN, so last_close/delta/month_delta became NaN and the JSON boundary turned them into null. The read-side guard (`_rows_to_ohlcv`) covers SQLite reads only.
Fix: `_fetch_live_ohlcv` drops rows whose Close fails `_is_priced` before saving and returning. The Yahoo chart fallback already skips null closes (JSON has no NaN), so it was left alone.
Files changed: `apps/api/services/market_data.py`, `tests/api/test_priceless_bars.py`, `ERROR-LOG.md`.
Prevention: `test_live_fetch_returns_only_priced_bars` and `test_quote_survives_an_unsettled_live_bar` feed a NaN-OHLC newest bar through the live path; both fail with the filter removed (61 bars instead of 60; last_close NaN). A guard on one side of a round trip does not cover a path that returns the unfiltered value directly.

## 2026-10-17: Monte Carlo amounts read "964 M KRW" for 9,640,000 won (100x too large)

Date: 2026-10-17
Command: `/monte-carlo`, Path Simulation run with default inputs (en and ko). Read the median terminal value card, the Principal line, and the Risk Analysis terminal percentile chart.
Failure: 9,640,000 won showed as "964 M KRW", which reads as 964 million won, 100x the real amount. The risk percentile chart's tooltip and the path chart's Y ticks had the same wrong unit: 만원 numbers under an "M KRW" label.
Root cause: `krwTenThousands` divided by 10,000 (the 만원 unit) but appended "M KRW", a million-won unit. `RiskAnalysisSection` also hard-coded `valueLabel="M KRW"` on values it had already divided by 10,000. The path chart YAxis and tooltips called the same helper.
Fix: amounts now go through `formatKrwCompact` (`apps/web/app/monte-carlo/lib/krwFormat.ts`): en `KRW 9.64M`, ko `964만원`, and `1억 2,345만원` above 1억. Chart Y axes take `krwAxis` ticks with a unit title (en "KRW M", ko "만원"). The risk percentile chart keeps won values and formats tooltips with `formatKrwCompact`. `krwTenThousands` and `TEN_THOUSAND_KRW` are removed. Committed as `fix(web): Monte Carlo KRW amounts read as 9.64M / 964만원, not 964 M KRW`; SHA `02f2225`.
Files changed: `apps/web/app/monte-carlo/lib/krwFormat.ts` (new), `apps/web/app/monte-carlo/components/shared.tsx`, `apps/web/app/monte-carlo/components/PathSimulationSection.tsx`, `apps/web/app/monte-carlo/components/RiskAnalysisSection.tsx`, `apps/web/components/charts/PercentileBandPanel.tsx`, `apps/web/lib/i18n/messages/en.ts`, `apps/web/lib/i18n/messages/ko.ts`, `apps/web/tests/e2e/monte-carlo-model.spec.ts` (new), `apps/web/tests/e2e/monte-carlo-one-screen.spec.ts`, `apps/web/tests/e2e/monte-carlo-chart-guard.spec.ts` (A3 stage 1), `ERROR-LOG.md`.
Prevention: `monte-carlo-model.spec.ts` pins the en and ko strings, including the unit edges (ko 9,999.6 → 1만원; ko 99,995,000 → 1억원; en 999,999.6 → KRW 1.00M). `monte-carlo-one-screen.spec.ts` checks `KRW 9.64M` / `964만원` and the axis unit title after a real run. The old helper's `964 M KRW` fails both.

## 2026-10-17: a superseded Monte Carlo run left its tab "Running" forever (superseded-run status, D3)

Date: 2026-10-17 (Task 3 of the Monte Carlo one-screen plan; owner decision D3).
Command: `cd apps/web && npx playwright test tests/e2e/monte-carlo-one-screen.spec.ts -g "superseded run" --workers=1` (at HEAD: all 3 new tests fail; after the fix: 3 pass. Mutations: dropping the path status write fails test 1; setting the valuation status to idle fails test 2; setting the correlation status to "cancelled" fails test 3).
Failure: Run Path Simulation, then Run Valuation on another tab. The path tab stayed on "Running path simulation" with its progress bar, its Run button stayed disabled, and its Cancel cancelled the valuation job. Correlation had the same stuck state after a path run.
Root cause: each of the three run functions cancelled the in-flight job with an inline block that posted the cancel and emitted the performance event, but never reset the superseded tab's status or progress. The status stayed "loading" with no job behind it.
Fix: `supersedeActiveRun()` in `apps/web/app/monte-carlo/page.tsx` cancels the in-flight job and sets its tab's status: path and valuation go to "cancelled" (shown as "Run canceled") with progress 0; correlation, which has no cancel status, goes to "idle". The three run functions call it in place of their inline blocks.
Files changed: `apps/web/app/monte-carlo/page.tsx`, `apps/web/tests/e2e/monte-carlo-one-screen.spec.ts` (new describe "superseded run" only), `ERROR-LOG.md`. Commit `e80e3b7`.
Prevention: the three "superseded run" tests pin the three cross-tab pairs (path superseded by valuation, valuation by correlation, correlation by path) and check the status text, the absence of the progress bar and the enabled Run button. A new run kind must be added to `supersedeActiveRun()`.
