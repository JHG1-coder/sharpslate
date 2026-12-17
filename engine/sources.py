"""Data collection: odds (The Odds API), injuries + headlines (ESPN public feeds)."""
import json
import urllib.parse
import urllib.request

import config


def _get(url, params=None, timeout=20):
    if params:
        url = f"{url}?{urllib.parse.urlencode(params)}"
    req = urllib.request.Request(url, headers={"User-Agent": "SharpSlate/1.0"})
    with urllib.request.urlopen(req, timeout=timeout) as r:
        remaining = r.headers.get("x-requests-remaining")
        if remaining is not None:
            print(f"    odds-api credits remaining: {remaining}")
        return json.loads(r.read().decode())


def active_sports():
    """Sports The Odds API says are in season right now (free call)."""
    data = _get(f"{config.ODDS_API_BASE}/sports", {"apiKey": config.ODDS_API_KEY})
    return {s["key"] for s in data if s.get("active")}


def fetch_odds(sport_key):
    return _get(
        f"{config.ODDS_API_BASE}/sports/{sport_key}/odds",
        {
            "apiKey": config.ODDS_API_KEY,
            "regions": config.REGIONS,
            "markets": config.MARKETS,
            "oddsFormat": "american",
        },
    )


def fetch_scores(sport_key, days_from=3):
    return _get(
        f"{config.ODDS_API_BASE}/sports/{sport_key}/scores",
        {"apiKey": config.ODDS_API_KEY, "daysFrom": days_from},
    )


ESPN = "https://site.api.espn.com/apis/site/v2/sports"


def fetch_injuries(espn_path):
    """Returns {team_display_name: [{player, position, status, detail}]}. Empty on failure."""
    if not espn_path:
        return {}
    try:
        data = _get(f"{ESPN}/{espn_path}/injuries")
    except Exception as e:  # ESPN feeds are unofficial; never let them break the run
        print(f"    injuries unavailable for {espn_path}: {e}")
        return {}
    out = {}
    for team in data.get("injuries", []):
        name = team.get("displayName") or team.get("team", {}).get("displayName", "")
        rows = []
        for inj in team.get("injuries", []):
            ath = inj.get("athlete", {})
            rows.append({
                "player": ath.get("displayName", "Unknown"),
                "position": (ath.get("position") or {}).get("abbreviation", ""),
                "status": inj.get("status", ""),
                "detail": inj.get("shortComment") or inj.get("type", {}).get("description", ""),
            })
        out[name] = rows
    return out


def fetch_headlines(espn_path, limit=25):
    if not espn_path:
        return []
    try:
        data = _get(f"{ESPN}/{espn_path}/news", {"limit": limit})
    except Exception as e:
        print(f"    news unavailable for {espn_path}: {e}")
        return []
    return [
        {"headline": a.get("headline", ""), "description": a.get("description", ""),
         "published": a.get("published", "")}
        for a in data.get("articles", [])
    ]
