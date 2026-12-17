import { useCallback, useEffect, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import demoLatest from './data/demo-latest.json';
import demoRecord from './data/demo-record.json';

// Point this at wherever the engine publishes (GitHub Pages, S3, Supabase storage...).
// e.g. EXPO_PUBLIC_DATA_URL=https://yourname.github.io/sharpslate
const DATA_URL = process.env.EXPO_PUBLIC_DATA_URL ?? '';

export type Pick = {
  id: string; event_id: string; league: string; emoji: string; game: string; home: string; away: string;
  start: string; market: string; market_key: string; selection: string; label: string; point?: number | null;
  price: number; price_str: string; book: string; prices: Record<string, number>; fair_prob: number;
  fair_price: string; ev: number; books: number; disagreement: number; movement: number; confidence: number;
  units: number; why: string[]; injuries: string[]; storylines: string[]; result?: 'W' | 'L' | 'P'; profit?: number;
};
export type Parlay = {
  name: string; blurb: string; book: string; price: number; price_str: string; hit_prob: number; ev: number;
  units: number; payout_per_10: number;
  legs: { id: string; label: string; game: string; league: string; emoji: string; start: string; fair_prob: number; market: string; price_str: string }[];
  result?: string;
};
export type Skip = { game: string; league: string; emoji: string; start: string; reasons: string[] };
export type Inj = { player: string; position: string; status: string; detail: string };
export type SlateGame = {
  event_id: string; league: string; emoji: string; game: string; start: string;
  injuries: Record<string, Inj[]>; storylines: string[];
  markets: { label: string; price_str: string; book: string; fair_prob: number; fair_price: string; ev: number; confidence: number }[];
};
export type Card = {
  date: string; generated_at: string; demo: boolean; leagues: string[]; markets_scanned: number; games: number;
  brief: string; top_play: Pick | null; best_bets: Pick[]; longshots: Pick[]; parlays: Parlay[]; skips: Skip[];
  movers: Pick[]; slate: SlateGame[]; responsible: { age: number; helpline: string; text: string };
};
export type CatSummary = { record: string; win_rate: number | null; units: number; roi: number | null; avg_clv: number | null; beat_close_pct: number | null };
export type TrackRecord = {
  summary: { [k: string]: CatSummary };
  daily: { date: string; units: number; cumulative: number }[];
  calibration: { bucket: string; predicted: number; actual: number; n: number }[];
  recent: { date: string; category: string; label: string; game: string; price_str: string; result: string; profit: number }[];
};

async function getJSON<T>(path: string, fallback: T): Promise<{ data: T; live: boolean }> {
  if (!DATA_URL) return { data: fallback, live: false };
  try {
    const r = await fetch(`${DATA_URL}/${path}?t=${Date.now()}`);
    if (!r.ok) throw new Error(String(r.status));
    const data = (await r.json()) as T;
    AsyncStorage.setItem(`cache:${path}`, JSON.stringify(data)).catch(() => {});
    return { data, live: true };
  } catch {
    const cached = await AsyncStorage.getItem(`cache:${path}`).catch(() => null);
    return { data: cached ? JSON.parse(cached) : fallback, live: false };
  }
}

export function useSlateData() {
  const [card, setCard] = useState<Card>(demoLatest as unknown as Card);
  const [record, setRecord] = useState<TrackRecord>(demoRecord as unknown as TrackRecord);
  const [refreshing, setRefreshing] = useState(false);
  const load = useCallback(async () => {
    setRefreshing(true);
    const [c, r] = await Promise.all([
      getJSON<Card>('latest.json', demoLatest as unknown as Card),
      getJSON<TrackRecord>('record.json', demoRecord as unknown as TrackRecord),
    ]);
    setCard(c.data);
    setRecord(r.data);
    setRefreshing(false);
  }, []);
  useEffect(() => { load(); }, [load]);
  return { card, record, refreshing, reload: load };
}

// ---------- persisted user settings
export type Settings = {
  ageOk: boolean; bankroll: number; unitPct: number; dailyLimit: number;
  coolOffUntil: number; tracked: string[]; leagues: string[];
};
const DEFAULTS: Settings = { ageOk: false, bankroll: 500, unitPct: 1, dailyLimit: 50, coolOffUntil: 0, tracked: [], leagues: [] };

export function useSettings() {
  const [s, setS] = useState<Settings | null>(null);
  useEffect(() => {
    AsyncStorage.getItem('settings').then((v) => setS({ ...DEFAULTS, ...(v ? JSON.parse(v) : {}) })).catch(() => setS(DEFAULTS));
  }, []);
  const update = useCallback((patch: Partial<Settings>) => {
    setS((prev) => {
      const next = { ...(prev ?? DEFAULTS), ...patch };
      AsyncStorage.setItem('settings', JSON.stringify(next)).catch(() => {});
      return next;
    });
  }, []);
  return { settings: s, update };
}

// ---------- helpers
export const pct = (x: number, d = 0) => `${(x * 100).toFixed(d)}%`;
export const evStr = (x: number) => `${x >= 0 ? '+' : ''}${(x * 100).toFixed(1)}%`;
export const timeStr = (iso: string) =>
  new Date(iso).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
export const toDecimal = (a: number) => 1 + (a > 0 ? a / 100 : 100 / -a);
export const toAmerican = (d: number) => (d >= 2 ? Math.round((d - 1) * 100) : Math.round(-100 / (d - 1)));
export const fmtAm = (a: number) => (a > 0 ? `+${a}` : `${a}`);
export const money = (x: number) => `$${x.toFixed(x >= 100 ? 0 : 2)}`;
