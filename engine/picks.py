"""Turns scored candidates into the daily card: Top Play, Best Bets, parlays, longshots, skips."""
import itertools
import math

import config
from model import american_to_decimal, decimal_to_american, fmt_american, kelly_units


def _one_per_event(cands):
    seen, out = set(), []
    for c in cands:
        if c["event_id"] in seen:
            continue
        seen.add(c["event_id"])
        out.append(c)
    return out


def _parlay(legs, name, blurb):
    """Price the parlay at the single book offering the best combined payout
    (you can't place one parlay across several books)."""
    p = math.prod(l["fair_prob"] for l in legs)
    books = set.intersection(*(set(l["prices"]) for l in legs))
    best_book, best_dec = None, 0
    for b in books:
        d = math.prod(american_to_decimal(l["prices"][b]) for l in legs)
        if d > best_dec:
            best_book, best_dec = b, d
    if not best_book:
        return None
    ev = p * best_dec - 1
    return {
        "name": name,
        "blurb": blurb,
        "legs": [{**{k: l[k] for k in ("id", "label", "game", "league", "emoji", "start", "fair_prob", "market")},
                  "price_str": fmt_american(l["prices"][best_book])} for l in legs],
        "book": best_book,
        "price": decimal_to_american(best_dec),
        "price_str": fmt_american(decimal_to_american(best_dec)),
        "hit_prob": round(p, 4),
        "ev": round(ev, 4),
        "units": min(1.0, kelly_units(p, best_dec)),
        "payout_per_10": round(10 * best_dec, 2),
    }


def build_card(cands, injury_map):
    pos = sorted([c for c in cands if c["ev"] >= config.BEST_BET_MIN_EV and c["fair_prob"] >= 0.33],
                 key=lambda c: c["ev"] * c["confidence"], reverse=True)

    # ---------- Top Play (only if something genuinely clears the bar)
    top = next((c for c in pos if c["confidence"] >= config.TOP_PLAY_MIN_CONF and c["fair_prob"] >= 0.45), None)

    # ---------- Best Bets
    best = _one_per_event(pos)[:10]

    # ---------- Low risk / high reward: plus-money with a real edge, small stake
    longshots = _one_per_event(sorted(
        [c for c in cands if config.LONGSHOT_MIN_ODDS <= c["price"] <= 600 and c["ev"] >= config.LONGSHOT_MIN_EV],
        key=lambda c: c["ev"], reverse=True))[:5]
    longshots = [{**c, "units": min(0.5, c["units"])} for c in longshots]

    # ---------- Parlays
    parlays = []
    pool = _one_per_event(sorted(
        [c for c in cands if c["ev"] >= config.PARLAY_LEG_MIN_EV and c["fair_prob"] >= 0.6],
        key=lambda c: c["fair_prob"], reverse=True))[:8]
    for n in (2, 3):
        if len(pool) >= n:
            combos = sorted(itertools.combinations(pool, n),
                            key=lambda ls: math.prod(l["fair_prob"] for l in ls), reverse=True)[:25]
            priced = [x for x in (_parlay(list(ls), "", "") for ls in combos) if x]
            # highest hit chance among combos that aren't clearly -EV
            priced = sorted(priced, key=lambda x: (x["ev"] > -0.05, x["hit_prob"]), reverse=True)
            if priced:
                pr = priced[0]
                pr["name"] = f"Safest {n}-Leg Parlay"
                pr["blurb"] = "The highest-probability legs from different games, priced at one book."
                parlays.append(pr)
    value_pool = _one_per_event([c for c in pos if c["fair_prob"] >= 0.4])[:6]
    if len(value_pool) >= 3:
        combos = itertools.combinations(value_pool, 3)
        priced = [x for x in (_parlay(list(ls), "", "") for ls in combos) if x]
        if priced:
            pr = max(priced, key=lambda x: x["ev"])
            pr["name"] = "Value Parlay"
            pr["blurb"] = "Three +EV legs. Bigger payout, lower hit rate."
            parlays.append(pr)

    # ---------- Skip list
    skips, by_event = [], {}
    for c in cands:
        by_event.setdefault(c["event_id"], []).append(c)
    for eid, cs in by_event.items():
        reasons = []
        if max(c["ev"] for c in cs) < config.SKIP_MAX_EV:
            reasons.append("No side has value at any book")
        if max(c["disagreement"] for c in cs) > 0.035:
            reasons.append("Books are split — the market hasn't settled")
        juiced = [c for c in cs if c["market_key"] == "h2h" and c["price"] <= -300 and c["ev"] < 0]
        if juiced:
            reasons.append(f"{juiced[0]['label']} {juiced[0]['price_str']}: lots of risk for little return")
        if injury_map.get(eid, 0) >= 4:
            reasons.append("Several key players are questionable — wait for news")
        if reasons and not any(b["event_id"] == eid for b in best):
            skips.append({"game": cs[0]["game"], "league": cs[0]["league"], "emoji": cs[0]["emoji"],
                          "start": cs[0]["start"], "reasons": reasons})
    skips = skips[:8]

    movers = sorted(cands, key=lambda c: abs(c["movement"]), reverse=True)
    movers = [m for m in _one_per_event(movers) if abs(m["movement"]) >= 0.015][:6]

    return {"top_play": top, "best_bets": best, "longshots": longshots, "parlays": parlays,
            "skips": skips, "movers": movers}
