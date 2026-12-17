"""The Daily Brief: a short plain-English rundown of the card.
Uses an LLM if ANTHROPIC_API_KEY is set; otherwise a template that only states facts from the numbers."""
import json
import urllib.request

import config


def _template(card):
    lines = []
    tp = card.get("top_play")
    if tp:
        lines.append(f"Top Play: {tp['label']} ({tp['game']}) at {tp['price_str']} on {tp['book']}. "
                     f"Our fair line is {tp['fair_price']}, a {tp['ev'] * 100:.1f}% edge.")
    else:
        lines.append("No Top Play today. Nothing cleared our confidence bar, and passing is a winning decision too.")
    n = len(card["best_bets"])
    if n:
        lines.append(f"{n} Best Bet{'s' if n != 1 else ''} found across {len({b['league'] for b in card['best_bets']})} leagues.")
    if card["longshots"]:
        l = card["longshots"][0]
        lines.append(f"Low Risk / High Reward: {l['label']} at {l['price_str']} on {l['book']} ({l['ev'] * 100:.1f}% edge, small stake).")
    if card["parlays"]:
        p = card["parlays"][0]
        lines.append(f"{p['name']}: {p['price_str']}, hits about {p['hit_prob'] * 100:.0f}% of the time.")
    if card["skips"]:
        lines.append(f"{len(card['skips'])} game{'s' if len(card['skips']) != 1 else ''} on the Skip list.")
    if card["movers"]:
        m = card["movers"][0]
        lines.append(f"Biggest mover: {m['label']} ({m['movement'] * 100:+.1f} pts since open).")
    return " ".join(lines)


def daily_brief(card):
    if not config.LLM_API_KEY:
        return _template(card)
    slim = {k: card[k] for k in ("top_play", "best_bets", "skips", "movers")}
    prompt = ("You write the daily brief for a sports betting research app. Using ONLY the JSON below, write "
              "4-6 sentences: the top play and why, notable best bets, injuries or storylines that matter, and "
              "what to skip. Never promise wins or call anything a lock. Plain English, no hype.\n\n"
              + json.dumps(slim, default=str)[:12000])
    body = json.dumps({"model": config.LLM_MODEL, "max_tokens": 400,
                       "messages": [{"role": "user", "content": prompt}]}).encode()
    req = urllib.request.Request("https://api.anthropic.com/v1/messages", data=body, headers={
        "x-api-key": config.LLM_API_KEY, "anthropic-version": "2023-06-01", "content-type": "application/json"})
    try:
        with urllib.request.urlopen(req, timeout=60) as r:
            return json.loads(r.read())["content"][0]["text"].strip()
    except Exception as e:
        print(f"  brief: LLM unavailable ({e}), using template")
        return _template(card)
