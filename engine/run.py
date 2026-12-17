"""SharpSlate daily run.

  python run.py                 # live: needs ODDS_API_KEY
  python run.py --demo          # demo slate for today + 30 days of graded history
  python run.py --demo --days 45

Writes to ../public/:  latest.json (today's card), cards/YYYY-MM-DD.json, record.json
State (line openers / closers) lives in ../public/state/ so CLV survives between runs.
"""
import argparse
import datetime as dt
import glob
import json
import os
import sys

sys.path.insert(0, os.path.dirname(__file__))
import config  # noqa: E402
from brief import daily_brief  # noqa: E402
from grade import build_record, grade_card  # noqa: E402
from model import analyze_event  # noqa: E402
from picks import build_card  # noqa: E402

OUT = os.path.abspath(config.OUTPUT_DIR)
CARDS = os.path.join(OUT, "cards")
STATE = os.path.join(OUT, "state")

RESPONSIBLE = {
    "age": 21,
    "helpline": "1-800-GAMBLER",
    "text": "Picks are research, not guarantees. Even the best edges lose often. Bet only what you can afford "
            "to lose, only where sports betting is legal for you.",
}


def _load(path, default):
    try:
        with open(path) as f:
            return json.load(f)
    except (FileNotFoundError, json.JSONDecodeError):
        return default


def _save(path, data):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with open(path, "w") as f:
        json.dump(data, f, indent=1, default=str)


def make_card(day, events_by_sport, inj_by_sport, news_by_sport, opens, closing, demo):
    cands, event_unc, slate = [], {}, []
    for sport, events in events_by_sport.items():
        meta = config.SPORTS.get(sport, (sport, None, "🎯"))
        for e in events:
            c, inj = analyze_event(e, meta, inj_by_sport.get(sport, {}), news_by_sport.get(sport, []), opens, closing)
            cands += c
            event_unc[e["id"]] = sum(v["uncertainty"] for v in inj.values())
            if c:
                slate.append({"event_id": e["id"], "league": meta[0], "emoji": meta[2], "game": f"{e['away_team']} @ {e['home_team']}",
                              "start": e["commence_time"],
                              "injuries": {t: v["out"] + v["questionable"] for t, v in inj.items() if v["out"] or v["questionable"]},
                              "storylines": c[0]["storylines"],
                              "markets": [{k: x[k] for k in ("label", "price_str", "book", "fair_prob", "fair_price", "ev", "confidence")}
                                          for x in c]})
    card = build_card(cands, event_unc)
    card.update({
        "date": day.isoformat(),
        "generated_at": dt.datetime.now(dt.timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
        "demo": demo,
        "leagues": sorted({c["league"] for c in cands}),
        "markets_scanned": len(cands),
        "games": len(slate),
        "slate": sorted(slate, key=lambda s: s["start"]),
        "responsible": RESPONSIBLE,
    })
    card["brief"] = daily_brief(card)
    return card


def publish_record():
    cards = []
    for path in sorted(glob.glob(os.path.join(CARDS, "*.json"))):
        cards.append((os.path.basename(path)[:-5], _load(path, {})))
    rec = build_record(cards)
    rec["generated_at"] = dt.datetime.now(dt.timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")
    _save(os.path.join(OUT, "record.json"), rec)
    return rec


def run_demo(days):
    import demo
    opens, closing = {}, {}
    today = dt.date.today()
    for i in range(days, -1, -1):
        day = today - dt.timedelta(days=i)
        ev_open, _ = demo.slate(day, drift=0.012, seed_extra=1)
        for sport, evs in ev_open.items():  # register opening lines
            for e in evs:
                analyze_event(e, config.SPORTS[sport], {}, [], opens, {})
        events, truth = demo.slate(day)
        inj = {s: demo.injuries(day, s, e) for s, e in events.items()}
        news = {s: demo.headlines(day, s, e) for s, e in events.items()}
        card = make_card(day, events, inj, news, opens, closing, demo=True)
        if i > 0:
            ev_close, _ = demo.slate(day, drift=0.0, seed_extra=2)  # closing lines
            close = {}
            for sport, evs in ev_close.items():
                for e in evs:
                    analyze_event(e, config.SPORTS[sport], {}, [], {}, close)
            grade_card(card, demo.scores(day, truth), close)
        _save(os.path.join(CARDS, f"{day}.json"), card)
        if i == 0:
            _save(os.path.join(OUT, "latest.json"), card)
    rec = publish_record()
    print(f"demo: {days + 1} cards written. All-picks record: {rec['summary'].get('All Picks')}")


def run_live():
    import sources
    if not config.ODDS_API_KEY:
        sys.exit("Set ODDS_API_KEY (free at https://the-odds-api.com) or run with --demo")
    opens = _load(os.path.join(STATE, "opens.json"), {})
    closing = _load(os.path.join(STATE, "closing.json"), {})
    now = dt.datetime.now(dt.timezone.utc)
    horizon = now + dt.timedelta(hours=36)
    active = sources.active_sports()
    events_by_sport, inj, news = {}, {}, {}
    for sport, (name, espn, _) in config.SPORTS.items():
        if sport not in active or sport not in config.ENABLED_SPORTS:
            continue
        print(f"  {name}: fetching odds")
        evs = [e for e in sources.fetch_odds(sport)
               if now < dt.datetime.fromisoformat(e["commence_time"].replace("Z", "+00:00")) < horizon]
        if not evs:
            continue
        events_by_sport[sport] = evs
        inj[sport] = sources.fetch_injuries(espn)
        news[sport] = sources.fetch_headlines(espn)
    from zoneinfo import ZoneInfo
    day = dt.datetime.now(ZoneInfo(config.TIMEZONE)).date()
    card = make_card(day, events_by_sport, inj, news, opens, closing, demo=False)

    # a card re-run later in the day keeps already-published picks (no quietly deleting losers)
    existing = _load(os.path.join(CARDS, f"{day}.json"), None)
    if existing and existing.get("top_play") and not existing.get("demo"):
        card["top_play"] = existing["top_play"]
    _save(os.path.join(CARDS, f"{day}.json"), card)
    _save(os.path.join(OUT, "latest.json"), card)

    # grade the last few days: one scores call per sport, shared across all cards
    paths = sorted(glob.glob(os.path.join(CARDS, "*.json")))[-5:]
    olds = {p: _load(p, {}) for p in paths}
    sports = set()
    for old in olds.values():
        if old.get("demo"):
            continue
        for p in old.get("best_bets", []) + old.get("longshots", []) + ([old["top_play"]] if old.get("top_play") else []):
            if not p.get("result"):
                sports.add(p["sport_key"])
    scores = {}
    for s in sports:
        try:
            scores.update({g["id"]: g for g in sources.fetch_scores(s)})
        except Exception as e:
            print(f"  scores unavailable for {s}: {e}")
    for path, old in olds.items():
        if not old.get("demo") and grade_card(old, scores, closing):
            _save(path, old)
    cutoff = (now - dt.timedelta(days=4)).strftime("%Y-%m-%d")
    opens = {k: v for k, v in opens.items() if k in closing and closing[k]["start"] >= cutoff}
    closing = {k: v for k, v in closing.items() if v["start"] >= cutoff}
    _save(os.path.join(STATE, "opens.json"), opens)
    _save(os.path.join(STATE, "closing.json"), closing)
    rec = publish_record()
    print(f"live: {card['markets_scanned']} markets, {len(card['best_bets'])} best bets. Record: {rec['summary'].get('All Picks')}")


if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("--demo", action="store_true")
    ap.add_argument("--days", type=int, default=30)
    a = ap.parse_args()
    run_demo(a.days) if a.demo else run_live()
