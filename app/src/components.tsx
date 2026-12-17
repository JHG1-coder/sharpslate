import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, View, ViewStyle } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import * as Haptics from 'expo-haptics';
import { C, R, confColor, font } from './theme';
import { Pick, evStr, money, pct, timeStr } from './data';

export const tap = () => Haptics.selectionAsync().catch(() => {});

export function Card({ children, style }: { children: React.ReactNode; style?: ViewStyle }) {
  return <View style={[s.card, style]}>{children}</View>;
}

export function Section({ title, sub, children, right }: { title: string; sub?: string; children: React.ReactNode; right?: React.ReactNode }) {
  return (
    <View style={{ marginTop: 26 }}>
      <View style={{ flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', marginBottom: 10 }}>
        <View style={{ flex: 1 }}>
          <Text style={font.h2}>{title}</Text>
          {sub ? <Text style={[font.small, { marginTop: 2 }]}>{sub}</Text> : null}
        </View>
        {right}
      </View>
      {children}
    </View>
  );
}

export function Chip({ label, active, onPress }: { label: string; active?: boolean; onPress?: () => void }) {
  return (
    <Pressable onPress={() => { tap(); onPress?.(); }} style={[s.chip, active && s.chipOn]}>
      <Text style={[s.chipText, active && { color: C.bg }]}>{label}</Text>
    </Pressable>
  );
}

export function Pill({ text, color = C.sub, bg = C.surface2 }: { text: string; color?: string; bg?: string }) {
  return (
    <View style={[s.pill, { backgroundColor: bg }]}>
      <Text style={[s.pillText, { color }]}>{text}</Text>
    </View>
  );
}

export function ConfidenceMeter({ value, size = 'm' }: { value: number; size?: 's' | 'm' }) {
  const col = confColor(value);
  const w = size === 's' ? 54 : 86;
  return (
    <View style={{ alignItems: 'flex-end' }}>
      <Text style={[{ color: col, fontWeight: '800', fontSize: size === 's' ? 16 : 22 }, font.num]}>{value}</Text>
      <View style={{ width: w, height: 4, borderRadius: 2, backgroundColor: C.line, marginTop: 3 }}>
        <View style={{ width: (w * value) / 100, height: 4, borderRadius: 2, backgroundColor: col }} />
      </View>
      <Text style={[font.tiny, { marginTop: 3, fontSize: 9 }]}>confidence</Text>
    </View>
  );
}

function Stat({ label, value, color }: { label: string; value: string; color?: string }) {
  return (
    <View style={{ flex: 1 }}>
      <Text style={font.tiny}>{label}</Text>
      <Text style={[{ color: color ?? C.text, fontSize: 15, fontWeight: '700', marginTop: 3 }, font.num]}>{value}</Text>
    </View>
  );
}

export function PickCard({ p, unit, tracked, onTrack, hero, compact }: {
  p: Pick; unit: number; tracked?: boolean; onTrack?: () => void; hero?: boolean; compact?: boolean;
}) {
  const [open, setOpen] = useState(!!hero);
  const stake = Math.max(p.units, 0.25) * unit;
  const body = (
    <>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
        <View style={{ flex: 1, paddingRight: 10 }}>
          <Text style={font.small}>{p.emoji} {p.league} · {p.market} · {timeStr(p.start)}</Text>
          <Text style={[font.h3, { fontSize: hero ? 22 : 17, marginTop: 6 }]}>{p.label}</Text>
          <Text style={[font.small, { marginTop: 3 }]}>{p.game}</Text>
        </View>
        <ConfidenceMeter value={p.confidence} size={hero ? 'm' : 's'} />
      </View>
      <View style={{ flexDirection: 'row', marginTop: 14 }}>
        <Stat label="Best price" value={`${p.price_str}`} color={C.accent} />
        <Stat label="Fair line" value={p.fair_price} />
        <Stat label="Edge" value={evStr(p.ev)} color={p.ev > 0 ? C.accent : C.bad} />
        <Stat label="Win prob" value={pct(p.fair_prob)} />
      </View>
      <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: 12, gap: 6, flexWrap: 'wrap' }}>
        <Pill text={`@ ${p.book}`} color={C.text} />
        <Pill text={`${p.units || 0.25}u · ${money(stake)}`} color={C.accent2} />
        {p.movement >= 0.01 ? <Pill text="▲ steam" color={C.accent} /> : null}
        {p.movement <= -0.01 ? <Pill text="▼ drifting" color={C.warn} /> : null}
        {p.result ? <Pill text={p.result === 'W' ? 'WON' : p.result === 'L' ? 'LOST' : 'PUSH'} color={p.result === 'W' ? C.accent : C.bad} /> : null}
      </View>
      {open && !compact ? (
        <View style={{ marginTop: 14, borderTopWidth: 1, borderTopColor: C.line, paddingTop: 12 }}>
          {p.why.map((w) => <Text key={w} style={s.bullet}>•  {w}</Text>)}
          {p.injuries.map((w) => <Text key={w} style={[s.bullet, { color: C.warn }]}>✚  {w}</Text>)}
          {p.storylines.map((w) => <Text key={w} style={[s.bullet, { color: C.sub }]}>📰  {w}</Text>)}
          <Text style={[font.tiny, { marginTop: 12, marginBottom: 6 }]}>Price at every book</Text>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
            {Object.entries(p.prices).sort((a, b) => b[1] - a[1]).map(([b, v]) => (
              <View key={b} style={[s.book, b === p.book && { borderColor: C.accent }]}>
                <Text style={[font.small, { fontSize: 11 }]}>{b}</Text>
                <Text style={[{ color: b === p.book ? C.accent : C.text, fontWeight: '700' }, font.num]}>{v > 0 ? `+${v}` : v}</Text>
              </View>
            ))}
          </View>
          {onTrack ? (
            <Pressable onPress={() => { tap(); onTrack(); }} style={[s.trackBtn, tracked && { backgroundColor: C.accent }]}>
              <Text style={{ color: tracked ? C.bg : C.accent, fontWeight: '800' }}>{tracked ? '✓ Tracking' : '+ Track this pick'}</Text>
            </Pressable>
          ) : null}
        </View>
      ) : null}
    </>
  );
  if (hero) {
    return (
      <LinearGradient colors={['#0E3B2C', '#0B1A24', '#10141B']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={[s.card, { borderColor: '#1E6B4E' }]}>
        <Text style={[font.tiny, { color: C.accent, marginBottom: 8 }]}>★ Top Play of the day</Text>
        {body}
      </LinearGradient>
    );
  }
  return (
    <Pressable onPress={() => { tap(); setOpen(!open); }}>
      <Card>{body}</Card>
    </Pressable>
  );
}

export const s = StyleSheet.create({
  card: { backgroundColor: C.surface, borderRadius: R.l, padding: 16, borderWidth: 1, borderColor: C.line, marginBottom: 10 },
  chip: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: 999, backgroundColor: C.surface2, borderWidth: 1, borderColor: C.line, marginRight: 8 },
  chipOn: { backgroundColor: C.accent, borderColor: C.accent },
  chipText: { color: C.text, fontWeight: '700', fontSize: 13 },
  pill: { paddingHorizontal: 9, paddingVertical: 4, borderRadius: 8 },
  pillText: { fontSize: 11.5, fontWeight: '700' },
  bullet: { color: C.text, fontSize: 13, lineHeight: 19, marginBottom: 5 },
  book: { borderWidth: 1, borderColor: C.line, borderRadius: 10, paddingHorizontal: 9, paddingVertical: 6, minWidth: 74 },
  trackBtn: { marginTop: 14, borderWidth: 1, borderColor: C.accent, borderRadius: 12, paddingVertical: 11, alignItems: 'center' },
});
