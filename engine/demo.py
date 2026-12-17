"""Demo mode: generates realistic slates in The Odds API's exact format, so the whole
pipeline (and the app) can run without an API key. Player names are fictional.
Results are simulated from the true probabilities, so the demo track record is honest:
it shows what a real edge-based strategy looks like, including losing days."""
import datetime as dt
import math
import random
from statistics import NormalDist

N = NormalDist()

TEAMS = {
    "americanfootball_nfl": ["Atlanta Falcons", "New Orleans Saints", "Dallas Cowboys", "Philadelphia Eagles",
                             "Kansas City Chiefs", "Buffalo Bills", "Detroit Lions", "Green Bay Packers",
                             "San Francisco 49ers", "Baltimore Ravens", "Miami Dolphins", "Houston Texans"],
    "basketball_nba": ["Atlanta Hawks", "Boston Celtics", "New York Knicks", "Miami Heat", "Denver Nuggets",
                       "Los Angeles Lakers", "Golden State Warriors", "Oklahoma City Thunder", "Cleveland Cavaliers",
                       "Milwaukee Bucks", "Phoenix Suns", "Dallas Mavericks", "Orlando Magic", "Memphis Grizzlies"],
    "icehockey_nhl": ["Carolina Hurricanes", "Florida Panthers", "Tampa Bay Lightning", "New York Rangers",
                      "Edmonton Oilers", "Dallas Stars", "Colorado Avalanche", "Toronto Maple Leafs",
                      "Vegas Golden Knights", "Boston Bruins"],
    "basketball_ncaab": ["Georgia Bulldogs", "Georgia Tech Yellow Jackets", "Duke Blue Devils", "Kentucky Wildcats",
                         "Auburn Tigers", "Alabama Crimson Tide", "Houston Cougars", "Kansas Jayhawks",
                         "UConn Huskies", "Tennessee Volunteers", "Arkansas Razorbacks", "Florida Gators"],
    "soccer_epl": ["Arsenal", "Liverpool", "Manchester City", "Chelsea", "Tottenham Hotspur", "Newcastle United",
                   "Aston Villa", "Brighton and Hove Albion"],
}
LEAGUE_SHAPE = {  # margin sd, total line, total sd, home edge
    "americanfootball_nfl": (13.5, 44.5, 10, 1.5),
    "basketball_nba": (12.5, 226.5, 18, 2.5),
    "icehockey_nhl": (2.3, 6.5, 2.0, 0.25),
    "basketball_ncaab": (11.0, 145.5, 15, 3.0),
}
BOOKS = [("draftkings", "DraftKings", 0.045, 0.014), ("fanduel", "FanDuel", 0.044, 0.014),
         ("betmgm", "BetMGM", 0.05, 0.016), ("caesars", "Caesars", 0.05, 0.016),
         ("espnbet", "ESPN BET", 0.048, 0.018), ("fanatics", "Fanatics", 0.047, 0.018),
         ("betrivers", "BetRivers", 0.052, 0.02), ("pinnacle", "Pinnacle", 0.025, 0.006)]
FIRST = ["J.", "M.", "D.", "T.", "A.", "K.", "R.", "C."]
LAST = ["Carter", "Hollis", "Mendez", "Okafor", "Brandt", "Vance", "Pryor", "Castillo", "Nash", "Whitfield"]
POS = {"americanfootball_nfl": ["QB", "WR", "RB", "LB", "CB", "TE"], "basketball_nba": ["PG", "SG", "SF", "PF", "C"],
       "icehockey_nhl": ["C", "D", "G", "LW"], "basketball_ncaab": ["G", "F", "C"], "soccer_epl": ["GK", "D", "M", "F"]}


def _am(p, vig_share):
    p = min(0.97, max(0.03, p * (1 + vig_share)))
    d = 1 / p
    return round((d - 1) * 100) if d >= 2 else round(-100 / (d - 1))


def _quote(rng, true_probs, vig, noise, stale):
    n = noise * (1.9 if stale else 0.75)
    est = [max(0.02, p + rng.gauss(0, n)) for p in true_probs]
    s = sum(est)
    est = [p / s for p in est]
    return [_am(p, vig) for p in est]


def _sports_for(day):
    wd = day.weekday()
    s = ["basketball_nba", "icehockey_nhl", "basketball_ncaab"]
    if wd in (0, 3, 6):
        s.insert(0, "americanfootball_nfl")
    if wd in (1, 2, 5, 6):
        s.append("soccer_epl")
    return s


def slate(day, drift=0.0, seed_extra=0):
    """Return (events_by_sport, truth). drift>0 makes an 'opening' version with extra noise."""
    rng = random.Random(f"{day.isoformat()}-{seed_extra}")
    truth_rng = random.Random(day.isoformat())
    events_by_sport, truth = {}, {}
    for sport in _sports_for(day):
        teams = TEAMS[sport][:]
        truth_rng.shuffle(teams)
        n_games = min(len(teams) // 2, {"americanfootball_nfl": 3, "soccer_epl": 3}.get(sport, 5))
        evs = []
        for g in range(n_games):
            home, away = teams[2 * g], teams[2 * g + 1]
            eid = f"{sport.split('_')[1]}{day.strftime('%m%d')}{g}"
            hour = 19 + (g % 3) if sport != "soccer_epl" else 15
            start = dt.datetime.combine(day, dt.time(hour % 24, 0, 30 * (g % 2))) + dt.timedelta(hours=5)
            bms = []
            stale_book = truth_rng.randrange(len(BOOKS)) if truth_rng.random() < 0.35 else -1
            if sport == "soccer_epl":
                lh, la = truth_rng.uniform(1.0, 2.2), truth_rng.uniform(0.7, 1.8)
                ph = pd = 0.0
                pover = 0.0
                for i in range(10):
                    for j in range(10):
                        pr = math.exp(-lh) * lh ** i / math.factorial(i) * math.exp(-la) * la ** j / math.factorial(j)
                        ph += pr * (i > j)
                        pd += pr * (i == j)
                        pover += pr * (i + j > 2.5)
                pa = 1 - ph - pd
                truth[eid] = {"sport": sport, "home": home, "away": away, "lh": lh, "la": la}
                for bi, (k, t, vig, noise) in enumerate(BOOKS):
                    o1 = _quote(rng, [ph, pd, pa], vig, noise + drift, bi == stale_book)
                    o2 = _quote(rng, [pover, 1 - pover], vig, noise + drift, bi == stale_book)
                    bms.append({"key": k, "title": t, "markets": [
                        {"key": "h2h", "outcomes": [{"name": home, "price": o1[0]}, {"name": "Draw", "price": o1[1]},
                                                    {"name": away, "price": o1[2]}]},
                        {"key": "totals", "outcomes": [{"name": "Over", "price": o2[0], "point": 2.5},
                                                       {"name": "Under", "price": o2[1], "point": 2.5}]}]})
            else:
                sd, tline, tsd, hedge = LEAGUE_SHAPE[sport]
                m = truth_rng.gauss(hedge, sd * 0.55)  # true expected home margin
                p_home = 1 - N.cdf(-m / sd)
                line = -round(m * 2) / 2
                if sport == "icehockey_nhl":
                    line = -1.5 if m > 0 else 1.5
                if line == 0:
                    line = -0.5
                p_cover = 1 - N.cdf((-line - m) / sd)
                total_line = tline + round(truth_rng.gauss(0, tsd * 0.3) * 2) / 2
                if sport == "icehockey_nhl":
                    total_line = truth_rng.choice([5.5, 6.5])
                mu_total = total_line + truth_rng.gauss(0, tsd * 0.08)
                p_over = 1 - N.cdf((total_line - mu_total) / tsd)
                truth[eid] = {"sport": sport, "home": home, "away": away, "m": m, "sd": sd, "mu_total": mu_total,
                              "tsd": tsd}
                for bi, (k, t, vig, noise) in enumerate(BOOKS):
                    st = bi == stale_book
                    o1 = _quote(rng, [p_home, 1 - p_home], vig, noise + drift, st)
                    o2 = _quote(rng, [p_cover, 1 - p_cover], vig, noise * 0.8 + drift, st)
                    o3 = _quote(rng, [p_over, 1 - p_over], vig, noise * 0.8 + drift, st)
                    bline = line + (0.5 if st and sport != "icehockey_nhl" and rng.random() < 0.3 else 0)
                    bms.append({"key": k, "title": t, "markets": [
                        {"key": "h2h", "outcomes": [{"name": home, "price": o1[0]}, {"name": away, "price": o1[1]}]},
                        {"key": "spreads", "outcomes": [{"name": home, "price": o2[0], "point": bline},
                                                        {"name": away, "price": o2[1], "point": -bline}]},
                        {"key": "totals", "outcomes": [{"name": "Over", "price": o3[0], "point": total_line},
                                                       {"name": "Under", "price": o3[1], "point": total_line}]}]})
            evs.append({"id": eid, "sport_key": sport, "commence_time": start.strftime("%Y-%m-%dT%H:%M:%SZ"),
                        "home_team": home, "away_team": away, "bookmakers": bms})
        events_by_sport[sport] = evs
    return events_by_sport, truth


def injuries(day, sport, events):
    rng = random.Random(f"inj-{day}-{sport}")
    out = {}
    for e in events:
        for team in (e["home_team"], e["away_team"]):
            rows = []
            for _ in range(rng.choice([0, 0, 1, 1, 2, 3])):
                rows.append({"player": f"{rng.choice(FIRST)} {rng.choice(LAST)}",
                             "position": rng.choice(POS[sport]),
                             "status": rng.choice(["Out", "Questionable", "Questionable", "Doubtful", "Day-To-Day"]),
                             "detail": rng.choice(["Ankle", "Hamstring", "Knee", "Illness", "Rest", "Concussion protocol"])})
            if rows:
                out[team] = rows
    return out


def headlines(day, sport, events):
    rng = random.Random(f"news-{day}-{sport}")
    tmpl = ["{t} have won {n} straight and are covering at a high clip",
            "{t} on the second night of a back-to-back after travel",
            "Rivalry renewed: {t} look to avenge an early-season loss",
            "{t} coach says rotation will tighten down the stretch",
            "Weather watch: wind and rain expected for {t} home game",
            "{t} are 1-{n} against the spread in their last {m} road games"]
    out = []
    for e in events:
        t = rng.choice([e["home_team"], e["away_team"]])
        n = rng.randint(3, 7)
        out.append({"headline": rng.choice(tmpl).format(t=t, n=n, m=n + 2), "description": "", "published": str(day)})
    return out


def scores(day, truth):
    rng = random.Random(f"score-{day}")
    out = {}
    for eid, t in truth.items():
        if t["sport"] == "soccer_epl":
            def pois(l):
                k, p, L = 0, 1.0, math.exp(-l)
                while True:
                    p *= rng.random()
                    if p < L:
                        return k
                    k += 1
            h, a = pois(t["lh"]), pois(t["la"])
        else:
            margin = rng.gauss(t["m"], t["sd"])
            total = max(1, rng.gauss(t["mu_total"], t["tsd"]))
            h, a = round((total + margin) / 2), round((total - margin) / 2)
            if h == a:
                h += 1 if rng.random() < 0.5 else 0
                a += 0 if h > a else 1
            h, a = max(0, h), max(0, a)
        out[eid] = {"id": eid, "completed": True, "home_team": t["home"], "away_team": t["away"],
                    "scores": [{"name": t["home"], "score": str(h)}, {"name": t["away"], "score": str(a)}]}
    return out
