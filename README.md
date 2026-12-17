# SharpSlate

Daily sports-betting research app for iOS and Android. Every day it scans every game across the major sports, removes the sportsbooks' margin to find the **fair** odds, shops every book for the best price, factors in injuries, line movement and storylines, and publishes one card:

| Section | What it is |
|---|---|
| **Top Play** | The single highest-confidence bet with a real edge. Some days there isn't one, and the app says so. |
| **Best Bets** | Every bet where the best available price beats the fair price by 1.5%+ |
| **Safest Parlays** | The highest hit-rate 2- and 3-leg combos from different games, priced at one real book, plus a Value Parlay |
| **Low Risk · High Reward** | Plus-money prices (+150 to +600) with a 3%+ edge, capped at small stakes |
| **Skip These** | Games to avoid: no value anywhere, books split, heavy juice, key players questionable |
| **Line Movers** | Biggest moves since open ("steam") |

Plus: **Every Game** (fair line / edge / confidence for all markets, injury report, storylines), **Parlay Lab** (build any parlay and see its *real* hit chance and long-run expected result), **Track Record** (every pick auto-graded, ROI, closing-line value, and a calibration chart that checks whether our percentages come true), **Bankroll** (stake sizing with fractional Kelly, daily stop-loss, take-a-break lock, 1-800-GAMBLER).

```
engine/            Python research engine (no dependencies beyond the standard library)
  run.py           entry point: live or --demo
  sources.py       The Odds API (odds, scores) + ESPN public feeds (injuries, headlines)
  model.py         de-vig, sharp-weighted fair line, EV, confidence, Kelly
  picks.py         builds the card
  grade.py         grades results, ROI, CLV, calibration
  brief.py         Daily Brief (template, or AI-written if ANTHROPIC_API_KEY is set)
  demo.py          realistic fake slates so everything runs with no API key
public/            what the engine publishes (latest.json, record.json, cards/)
app/               Expo (React Native) app: iOS, Android and web from one codebase
.github/workflows/ runs the engine 3x a day and hosts the JSON on GitHub Pages for free
```

---

## 1. Run it locally (10 minutes)

```bash
# engine — demo data, no key needed
python3 engine/run.py --demo

# app
cd app
npm install
npx expo start          # scan the QR code with the Expo Go app on your phone
```

Live data: get a free key at **the-odds-api.com**, then `ODDS_API_KEY=yourkey python3 engine/run.py`.

> **Credits.** The Odds API charges about *markets × regions* credits per sport per call (default here: 3 markets × 2 regions = 6). Running 6 in-season sports 3x a day is roughly 3,000+ credits a month, more than the free tier. Either trim `SPORTS` / set `ODDS_REGIONS=us` in `engine/config.py`, or move to a paid plan once you have users. Check their pricing page for current plans.

## 2. Put the engine on autopilot (free)

1. Create a GitHub repo and push this folder.
2. Repo **Settings → Secrets and variables → Actions**: add `ODDS_API_KEY` (optional: `ANTHROPIC_API_KEY` for AI-written briefs).
3. Repo **Settings → Pages → Source: GitHub Actions**.
4. **Actions → Daily card → Run workflow** once to test.
   Your data is now live at `https://<you>.github.io/<repo>/latest.json`.
5. Put that base URL in `app/eas.json` (`EXPO_PUBLIC_DATA_URL`).

The workflow commits every card back to the repo, so the track record is permanent and public, which is your best marketing.

## 3. Ship to the stores

You need: Apple Developer Program ($99/yr), Google Play Console ($25 one-time), and a free Expo account.

```bash
npm install -g eas-cli
cd app
eas login
eas build --platform all --profile production
eas submit --platform ios
eas submit --platform android
```

Before you submit, replace the icon and splash in `app/assets/`, and change `bundleIdentifier` / `package` in `app.json` to your own (e.g. `com.justinhg.sharpslate`).

**App review checklist (gambling-related apps get extra scrutiny):**
- **Age rating:** answer **Yes** to Gambling / gambling-related content in App Store Connect. Apple asks this of apps that give betting tips or predictions, even ones that take no bets. Do the same in Google Play's content rating questionnaire.
- **No real-money wagering in the app.** SharpSlate only publishes research. Taking bets, or running paid contests with prizes, would need gambling licenses and geo-restriction.
- **Sportsbook links / affiliate deals:** if you add them, show them only in states where betting is legal (geo-check), and follow each store's gambling-advertising rules. Sports betting is **not** legal in Georgia as of late 2026.
- **Paid tier:** subscriptions for premium picks must go through Apple/Google in-app purchase. RevenueCat makes this easy in Expo.
- **Privacy policy URL** and a **support URL** are required. A simple GitHub Pages page works.
- Keep the responsible-gaming pieces (21+ gate, 1-800-GAMBLER, take-a-break). Reviewers look for them.
- Never market picks as "locks" or "guaranteed." That's an app review and FTC problem.

## 4. Tuning

Everything lives in `engine/config.py`: which sports, edge thresholds for each section, Kelly fraction, max units, which books count as sharp.

## 5. Roadmap: what would make it a category leader

1. **Player props**: fold in the PrizePicks-style analyzer (last 5–10 games vs. the line) using The Odds API `player_*` markets.
2. **Push alerts**: "Steam: line moved 2 pts on X", "Star ruled OUT; edge just opened on Y" (expo-notifications + a second lightweight cron).
3. **Premium tier**: free users see Best Bets 2–10 and the Skip list; subscribers get the Top Play, longshots, alerts and the Parlay Lab.
4. **Ask SharpSlate**: in-app AI chat that answers "should I bet the Hawks tonight?" using only that day's numbers.
5. **Bet slip import**: users screenshot their slip, the app reads it, tracks it, and shows their personal ROI and CLV.
6. **Own model layer**: blend team ratings (Elo/pace/rest/travel/weather) with the market line. Only promote it once the calibration chart proves it beats the market.
7. **Community leaderboard** ranked by CLV, not luck.

---

*SharpSlate is an information product. No pick is guaranteed; even strong edges lose often. 21+. Gambling problem? Call 1-800-GAMBLER.*
