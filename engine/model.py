"""Pricing model: turns raw sportsbook odds into fair probabilities, edges and confidence.

How it works (the same approach professional bettors use):
1. Every book's price contains a margin ("vig"). We strip it out per book (de-vig).
2. We blend the books' de-vigged probabilities into one consensus "fair" probability,
   giving sharp books (Pinnacle, Circa) more weight because their lines are the most accurate.
3. We shop every book for the best available price on each side.
4. Expected value (EV) = fair probability x best decimal price - 1.
   Positive EV means the best price pays more than the bet is worth on average.
5. Confidence blends EV, win probability, how much the books agree, line movement,
   and injury uncertainty into a 1-99 score.
"""
import math
import re
import statistics
from collections import Counter, defaultdict

import config

MARKET_NAMES = {"h2h": "Moneyline", "spreads": "Spread", "totals": "Total"}
KEY_POSITIONS = {"QB": 4, "G": 1.5, "F": 1.5, "C": 1.5, "PG": 1.8, "SG": 1.5, "SF": 1.5,
                 "PF": 1.5, "SP": 2.5, "P": 2.5, "GK": 2}


# ---------------------------------------------------------------- odds math
def american_to_decimal(a):
    return 1 + (a / 100 if a > 0 else 100 / -a)


def decimal_to_american(d):
    if d <= 1:
        return -10000
    return round((d - 1) * 100) if d >= 2 else round(-100 / (d - 1))


def fmt_american(a):
    return f"+{a}" if a > 0 else str(a)


def devig(implied):
    total = sum(implied)
    return [p / total for p in implied] if total else implied


def kelly_units(p, dec, fraction=config.KELLY_FRACTION, cap=config.MAX_UNITS):
    """Fractional Kelly stake. 1 unit = 1% of bankroll."""
    b = dec - 1
    f = (b * p - (1 - p)) / b if b > 0 else 0
    units = max(0.0, f) * fraction * 100
    return min(cap, round(units * 4) / 4)


# ---------------------------------------------------------------- injuries & storylines
def injury_profile(team, injuries):
    rows = injuries.get(team, [])
    out = [r for r in rows if r["status"].lower() in ("out", "doubtful", "injured reserve", "suspension")]
    questionable = [r for r in rows if r["status"].lower() in ("questionable", "day-to-day", "game time decision")]
    impact = sum(KEY_POSITIONS.get(r["position"], 1) for r in out)
    uncertainty = sum(KEY_POSITIONS.get(r["position"], 1) for r in questionable)
    return {"out": out, "questionable": questionable, "impact": impact, "uncertainty": uncertainty}


def storylines(home, away, headlines, limit=2):
    keys = {t.split()[-1].lower() for t in (home, away)} | {t.lower() for t in (home, away)}
    hits = []
    for h in headlines:
        text = f"{h['headline']} {h['description']}".lower()
        if any(re.search(rf"\b{re.escape(k)}\b", text) for k in keys):
            hits.append(h["headline"])
        if len(hits) >= limit:
            break
    return hits


# ---------------------------------------------------------------- market analysis
def _collect(event, market_key):
    """For one market, return {outcome_label: {book: american}} at the consensus line."""
    quotes = []  # (book, [(name, point, price)])
    for bk in event.get("bookmakers", []):
        for m in bk.get("markets", []):
            if m["key"] == market_key:
                quotes.append((bk["key"], bk.get("title", bk["key"]),
                               [(o["name"], o.get("point"), o["price"]) for o in m["outcomes"]]))
    if not quotes:
        return None, {}, {}
    line = None
    if market_key in ("spreads", "totals"):
        # use the most common line so we compare apples to apples
        pts = Counter(next((p for n, p, _ in oc if n == (event["home_team"] if market_key == "spreads" else "Over")), None)
                      for _, _, oc in quotes)
        pts.pop(None, None)
        if not pts:
            return None, {}, {}
        line = pts.most_common(1)[0][0]
    by_book, titles = {}, {}
    for key, title, oc in quotes:
        if line is not None:
            ref = next((p for n, p, _ in oc if n == (event["home_team"] if market_key == "spreads" else "Over")), None)
            if ref != line:
                continue
        by_book[key] = {n: (p, price) for n, p, price in oc}
        titles[key] = title
    return line, by_book, titles


def analyze_event(event, meta, injuries, headlines, opens, closing):
    league, _, emoji = meta
    home, away = event["home_team"], event["away_team"]
    inj = {home: injury_profile(home, injuries), away: injury_profile(away, injuries)}
    stories = storylines(home, away, headlines)
    candidates = []

    for mkey in ("h2h", "spreads", "totals"):
        line, by_book, titles = _collect(event, mkey)
        if len(by_book) < config.MIN_BOOKS:
            continue
        names = sorted({n for b in by_book.values() for n in b})
        # de-vig each book, then weighted blend
        per_outcome = defaultdict(list)  # name -> [(prob, weight, book)]
        for book, oc in by_book.items():
            if set(oc) != set(names):
                continue
            fair = devig([1 / american_to_decimal(oc[n][1]) for n in names])
            w = config.SHARP_BOOKS.get(book, 1.0)
            for n, p in zip(names, fair):
                per_outcome[n].append((p, w, book))
        if not per_outcome:
            continue
        consensus = {}
        for n, rows in per_outcome.items():
            consensus[n] = sum(p * w for p, w, _ in rows) / sum(w for _, w, _ in rows)
        norm = sum(consensus.values())
        consensus = {n: p / norm for n, p in consensus.items()}

        for n in names:
            p = consensus[n]
            prices = {b: oc[n][1] for b, oc in by_book.items() if n in oc}
            best_book = max(prices, key=lambda b: american_to_decimal(prices[b]))
            best = prices[best_book]
            dec = american_to_decimal(best)
            ev = p * dec - 1
            probs = [r[0] for r in per_outcome[n]]
            spread_sd = statistics.pstdev(probs) if len(probs) > 1 else 0.0
            sharp = [r[0] for r in per_outcome[n] if r[2] in config.SHARP_BOOKS]

            cid = f"{event['id']}:{mkey}:{n}"
            opened = opens.get(cid, {}).get("fair_prob", p)
            movement = p - opened

            if mkey == "h2h":
                label = f"{n} ML" if n != "Draw" else "Draw"
                team = n
            elif mkey == "spreads":
                pt = by_book[best_book][n][0]
                label = f"{n} {pt:+g}"
                team = n
            else:
                label = f"{n} {line:g}"
                team = None

            # injury read for this side
            notes, uncertainty = [], inj[home]["uncertainty"] + inj[away]["uncertainty"]
            if team in inj:
                opp = away if team == home else home
                mine, theirs = inj[team], inj[opp]
                if theirs["out"]:
                    notes.append(f"{opp} without " + ", ".join(r["player"] for r in theirs["out"][:3]))
                if mine["out"]:
                    notes.append(f"{team} missing " + ", ".join(r["player"] for r in mine["out"][:3]))
            q = inj[home]["questionable"] + inj[away]["questionable"]
            if q:
                notes.append("Questionable: " + ", ".join(f"{r['player']} ({r['position']})" for r in q[:3]))

            conf = 50
            conf += max(-20, min(20, ev * 400))
            conf += (p - 0.5) * 40
            conf += min(len(prices), 10) * 1.0
            conf -= min(15, spread_sd * 400)
            conf += max(-8, min(8, movement * 300))
            if sharp and statistics.mean(sharp) >= p:
                conf += 4
            conf -= min(10, uncertainty * 1.5)
            conf = int(max(1, min(99, round(conf))))

            why = []
            if ev > 0:
                why.append(f"Best price {fmt_american(best)} at {titles[best_book]} beats the fair line of "
                           f"{fmt_american(decimal_to_american(1 / p))}")
            if abs(movement) >= 0.01:
                why.append(f"Market has moved {'toward' if movement > 0 else 'against'} this side "
                           f"({movement * 100:+.1f} pts of win probability since open)")
            if sharp:
                why.append("Sharp books agree" if statistics.mean(sharp) >= p else "Sharp books are lower on this side")
            if spread_sd > 0.03:
                why.append("Books disagree a lot on this price")

            candidates.append({
                "id": cid,
                "event_id": event["id"],
                "sport_key": event["sport_key"],
                "league": league,
                "emoji": emoji,
                "game": f"{away} @ {home}",
                "home": home,
                "away": away,
                "start": event["commence_time"],
                "market": MARKET_NAMES[mkey],
                "market_key": mkey,
                "selection": n,
                "label": label,
                "point": by_book[best_book][n][0],
                "price": best,
                "price_str": fmt_american(best),
                "book": titles[best_book],
                "book_key": best_book,
                "prices": {titles[b]: v for b, v in prices.items()},
                "fair_prob": round(p, 4),
                "fair_price": fmt_american(decimal_to_american(1 / p)),
                "ev": round(ev, 4),
                "books": len(prices),
                "disagreement": round(spread_sd, 4),
                "movement": round(movement, 4),
                "confidence": conf,
                "units": kelly_units(p, dec),
                "why": why,
                "injuries": notes,
                "storylines": stories,
            })
            opens.setdefault(cid, {"fair_prob": round(p, 4), "price": best})
            closing[cid] = {"fair_prob": round(p, 4), "start": event["commence_time"]}
    return candidates, inj
