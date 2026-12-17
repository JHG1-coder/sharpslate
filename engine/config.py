"""SharpSlate engine configuration. Edit these values, not the code."""
import os

# --- Data sources -----------------------------------------------------------
# The Odds API (https://the-odds-api.com) — free tier = 500 credits/month.
# Each sport + region + market group costs credits, so keep SPORTS lean on the free tier.
ODDS_API_KEY = os.environ.get("ODDS_API_KEY", "")
ODDS_API_BASE = "https://api.the-odds-api.com/v4"
REGIONS = os.environ.get("ODDS_REGIONS", "us")  # set to "us,eu" on a paid plan to add Pinnacle (sharpest market)
MARKETS = "h2h,spreads,totals"

# Optional: OpenAI/Anthropic key to turn the numbers into a plain-English write-up.
LLM_API_KEY = os.environ.get("ANTHROPIC_API_KEY", "")
LLM_MODEL = os.environ.get("LLM_MODEL", "claude-sonnet-5-5")

# Odds API sport key -> (display name, ESPN path for injuries/news, emoji)
SPORTS = {
    "americanfootball_nfl": ("NFL", "football/nfl", "🏈"),
    "americanfootball_ncaaf": ("NCAAF", "football/college-football", "🏈"),
    "basketball_nba": ("NBA", "basketball/nba", "🏀"),
    "basketball_ncaab": ("NCAAB", "basketball/mens-college-basketball", "🏀"),
    "basketball_wnba": ("WNBA", "basketball/wnba", "🏀"),
    "icehockey_nhl": ("NHL", "hockey/nhl", "🏒"),
    "baseball_mlb": ("MLB", "baseball/mlb", "⚾"),
    "soccer_epl": ("EPL", "soccer/eng.1", "⚽"),
    "soccer_uefa_champs_league": ("UCL", "soccer/uefa.champions", "⚽"),
    "soccer_usa_mls": ("MLS", "soccer/usa.1", "⚽"),
    "mma_mixed_martial_arts": ("UFC/MMA", None, "🥊"),
    "tennis_atp_aus_open_singles": ("Tennis", None, "🎾"),
}

# Which sports to run. Free tier (500 credits/month) fits about 3 sports once a day.
# On a paid plan, set SPORTS_ENABLED=all or list more keys from SPORTS above.
_enabled = os.environ.get("SPORTS_ENABLED", "americanfootball_nfl,basketball_nba,icehockey_nhl")
ENABLED_SPORTS = set(SPORTS) if _enabled == "all" else {s.strip() for s in _enabled.split(",")}

# Books treated as "sharp" — their de-vigged price gets extra weight in the fair line.
SHARP_BOOKS = {"pinnacle": 3.0, "circasports": 2.5, "betonlineag": 1.5, "lowvig": 1.5}

# --- Model thresholds -------------------------------------------------------
MIN_BOOKS = 3                 # need at least this many books quoting a market
BEST_BET_MIN_EV = 0.015       # +1.5% expected value to be a Best Bet
LONGSHOT_MIN_ODDS = 150       # American odds floor for "Low Risk / High Reward"
LONGSHOT_MIN_EV = 0.03
TOP_PLAY_MIN_CONF = 68        # confidence score needed for the Top Play of the day
PARLAY_LEG_MIN_EV = -0.03     # US-only books: favorites usually sit at -2% to -3%; the app warns when a parlay is -EV
SKIP_MAX_EV = -0.035          # every side worse than this -> "Skip" list
KELLY_FRACTION = 0.25         # quarter-Kelly staking
MAX_UNITS = 2.0

OUTPUT_DIR = os.environ.get("OUTPUT_DIR", os.path.join(os.path.dirname(__file__), "..", "public"))

TIMEZONE = os.environ.get("CARD_TIMEZONE", "America/New_York")  # the card's date follows this zone
