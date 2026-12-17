"""Grades past cards against final scores and builds the public track record.

Every pick ever published is graded — wins AND losses — so the app's record can't be
cherry-picked. Closing Line Value (CLV) is tracked too: beating the closing line is the
best long-run sign that picks are genuinely sharp, even through losing streaks.
"""
from collections import defaultdict

from model import american_to_decimal


def grade_selection(pick, game):
    """Returns 'W', 'L', 'P' or None if the game isn't final."""
    if not game or not game.get("completed") or not game.get("scores"):
        return None
    s = {x["name"]: float(x["score"]) for x in game["scores"]}
    home, away = game["home_team"], game["away_team"]
    if home not in s or away not in s:
        return None
    mk, sel = pick["market_key"], pick["selection"]
    if mk == "h2h":
        if sel == "Draw":
            return "W" if s[home] == s[away] else "L"
        other = away if sel == home else home
        if s[sel] == s[other]:
            return "P"
        return "W" if s[sel] > s[other] else "L"
    if mk == "spreads":
        other = away if sel == home else home
        margin = s[sel] + pick["point"] - s[other]
        return "P" if margin == 0 else ("W" if margin > 0 else "L")
    if mk == "totals":
        total = s[home] + s[away]
        diff = total - pick["point"] if sel == "Over" else pick["point"] - total
        return "P" if diff == 0 else ("W" if diff > 0 else "L")
    return None


def profit(result, price, units):
    if result == "W":
        return units * (american_to_decimal(price) - 1)
    if result == "L":
        return -units
    return 0.0


def grade_card(card, scores_by_id, closing):
    """Mutates the card in place, adding results. Returns True if anything new was graded."""
    changed = False
    singles = [("Top Play", card.get("top_play"))] if card.get("top_play") else []
    singles += [("Best Bets", p) for p in card.get("best_bets", [])]
    singles += [("Low Risk / High Reward", p) for p in card.get("longshots", [])]
    for _, p in singles:
        if p.get("result"):
            continue
        r = grade_selection(p, scores_by_id.get(p["event_id"]))
        if r:
            p["result"] = r
            p["profit"] = round(profit(r, p["price"], max(p["units"], 0.25)), 3)
            close = closing.get(p["id"], {}).get("fair_prob")
            if close:
                p["clv"] = round(close - 1 / american_to_decimal(p["price"]), 4)
            changed = True
    for par in card.get("parlays", []):
        if par.get("result"):
            continue
        res = []
        for leg in par["legs"]:
            eid, mk, sel = leg["id"].split(":", 2)
            point = None
            if mk != "h2h":
                try:
                    point = float(leg["label"].rsplit(" ", 1)[1])
                except (ValueError, IndexError):
                    point = None
            res.append(grade_selection({"market_key": mk, "selection": sel, "point": point}, scores_by_id.get(eid)))
        if None in res:
            continue
        if "L" in res:
            r = "L"
        elif all(x == "P" for x in res):
            r = "P"
        else:
            r = "W"  # pushes drop out; small approximation of the reduced payout
        par["result"] = r
        par["profit"] = round(profit(r, par["price"], max(par["units"], 0.25)), 3)
        changed = True
    return changed


def build_record(cards):
    """cards: list of (date, card) oldest first."""
    cats = defaultdict(lambda: {"w": 0, "l": 0, "p": 0, "units": 0.0, "staked": 0.0, "clv": []})
    daily, running = [], 0.0
    buckets = defaultdict(lambda: [0, 0])  # predicted prob bucket -> [hits, n]
    recent = []
    for date, card in cards:
        day = 0.0
        groups = [("Top Play", [card["top_play"]] if card.get("top_play") else []),
                  ("Best Bets", card.get("best_bets", [])),
                  ("Low Risk / High Reward", card.get("longshots", [])),
                  ("Parlays", card.get("parlays", []))]
        for cat, picks in groups:
            for p in picks:
                r = p.get("result")
                if not r:
                    continue
                for key in (cat, "All Picks"):
                    c = cats[key]
                    c[{"W": "w", "L": "l", "P": "p"}[r]] += 1
                    c["units"] += p["profit"]
                    c["staked"] += max(p["units"], 0.25)
                    if "clv" in p:
                        c["clv"].append(p["clv"])
                day += p["profit"]
                prob = p.get("fair_prob", p.get("hit_prob"))
                if r != "P" and prob:
                    b = min(9, int(prob * 10))
                    buckets[b][0] += r == "W"
                    buckets[b][1] += 1
                recent.append({"date": date, "category": cat, "label": p.get("label") or p.get("name"),
                               "game": p.get("game", f"{len(p.get('legs', []))} legs"),
                               "price_str": p["price_str"], "result": r, "profit": p["profit"]})
        running += day
        daily.append({"date": date, "units": round(day, 2), "cumulative": round(running, 2)})

    summary = {}
    for k, c in cats.items():
        n = c["w"] + c["l"]
        summary[k] = {
            "record": f"{c['w']}-{c['l']}-{c['p']}",
            "win_rate": round(c["w"] / n, 3) if n else None,
            "units": round(c["units"], 2),
            "roi": round(c["units"] / c["staked"], 4) if c["staked"] else None,
            "avg_clv": round(sum(c["clv"]) / len(c["clv"]), 4) if c["clv"] else None,
            "beat_close_pct": round(sum(x > 0 for x in c["clv"]) / len(c["clv"]), 3) if c["clv"] else None,
        }
    calibration = [{"bucket": f"{b * 10}-{b * 10 + 10}%", "predicted": round((b + 0.5) / 10, 2),
                    "actual": round(h / n, 3), "n": n} for b, (h, n) in sorted(buckets.items()) if n >= 5]
    return {"summary": summary, "daily": daily[-60:], "calibration": calibration, "recent": recent[::-1][:40]}
