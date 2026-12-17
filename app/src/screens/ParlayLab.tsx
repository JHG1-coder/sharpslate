import React, { useMemo, useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { C, font } from '../theme';
import { Card as CardT, evStr, fmtAm, money, pct, toAmerican, toDecimal } from '../data';
import { Card, Chip, Pill, tap } from '../components';

type Leg = { key: string; event_id: string; game: string; emoji: string; label: string; price: number; fair: number; ev: number };

export default function ParlayLab({ data }: { data: CardT }) {
  const [legs, setLegs] = useState<Leg[]>([]);
  const [stake, setStake] = useState(10);
  const [filter, setFilter] = useState<'edge' | 'all'>('edge');

  const options = useMemo(() => data.slate.flatMap((g) => g.markets.map((m) => ({
    key: `${g.event_id}|${m.label}`, event_id: g.event_id, game: g.game, emoji: g.emoji, label: m.label,
    price: parseInt(m.price_str, 10), fair: m.fair_prob, ev: m.ev,
  }))).filter((o) => (filter === 'all' ? true : o.ev > -0.01)).sort((a, b) => b.fair - a.fair), [data, filter]);

  const toggle = (o: Leg) => { tap(); setLegs((ls) => (ls.find((l) => l.key === o.key) ? ls.filter((l) => l.key !== o.key) : [...ls, o].slice(0, 8))); };
  const hit = legs.reduce((p, l) => p * l.fair, 1);
  const dec = legs.reduce((d, l) => d * toDecimal(l.price), 1);
  const ev = hit * dec - 1;
  const sameGame = new Set(legs.map((l) => l.event_id)).size < legs.length;

  return (
    <ScrollView contentContainerStyle={{ padding: 18, paddingBottom: 120 }}>
      <Text style={font.h1}>Parlay Lab</Text>
      <Text style={[font.small, { marginTop: 4 }]}>Build any parlay and see its true odds of hitting, before you place it.</Text>

      <Card style={{ marginTop: 16, borderColor: legs.length ? C.accent : C.line }}>
        {legs.length === 0 ? <Text style={font.small}>Tap bets below to add legs.</Text> : (
          <>
            {legs.map((l) => (
              <Pressable key={l.key} onPress={() => toggle(l)} style={{ flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 5 }}>
                <Text style={[font.body, { flex: 1 }]}>{l.emoji} {l.label}</Text>
                <Text style={[font.body, { color: C.sub }]}>{fmtAm(l.price)}  ✕</Text>
              </Pressable>
            ))}
            <View style={{ flexDirection: 'row', marginTop: 14 }}>
              <View style={{ flex: 1 }}><Text style={font.tiny}>Payout odds</Text><Text style={{ color: C.accent, fontSize: 22, fontWeight: '800' }}>{legs.length > 1 ? fmtAm(toAmerican(dec)) : '—'}</Text></View>
              <View style={{ flex: 1 }}><Text style={font.tiny}>Real hit chance</Text><Text style={{ color: C.text, fontSize: 22, fontWeight: '800' }}>{pct(hit, 1)}</Text></View>
              <View style={{ flex: 1 }}><Text style={font.tiny}>Edge</Text><Text style={{ color: ev >= 0 ? C.accent : C.bad, fontSize: 22, fontWeight: '800' }}>{evStr(ev)}</Text></View>
            </View>
            <View style={{ flexDirection: 'row', marginTop: 12, alignItems: 'center' }}>
              {[5, 10, 25, 50].map((v) => <Chip key={v} label={`$${v}`} active={stake === v} onPress={() => setStake(v)} />)}
            </View>
            <Text style={[font.body, { marginTop: 10 }]}>
              {money(stake)} pays <Text style={{ color: C.accent, fontWeight: '800' }}>{money(stake * dec)}</Text>. Expected result over the long run: <Text style={{ color: ev >= 0 ? C.accent : C.bad, fontWeight: '800' }}>{ev >= 0 ? '+' : '-'}{money(Math.abs(stake * ev))}</Text> per bet.
            </Text>
            <Text style={[font.small, { marginTop: 8 }]}>Fails {pct(1 - hit)} of the time — about {Math.max(1, Math.round(1 / Math.max(hit, 0.001)))} tries per win.</Text>
            {sameGame ? <Text style={[font.small, { color: C.warn, marginTop: 8 }]}>⚠ Two legs from the same game are correlated, so the real hit chance differs from this estimate and books price same-game parlays differently.</Text> : null}
            <Text style={[font.small, { marginTop: 8, color: C.dim }]}>Payout uses the best price for each leg. One book may pay a little less.</Text>
          </>
        )}
      </Card>

      <View style={{ flexDirection: 'row', marginVertical: 12 }}>
        <Chip label="Fair or better" active={filter === 'edge'} onPress={() => setFilter('edge')} />
        <Chip label="All bets" active={filter === 'all'} onPress={() => setFilter('all')} />
      </View>
      {options.map((o) => {
        const on = !!legs.find((l) => l.key === o.key);
        return (
          <Pressable key={o.key} onPress={() => toggle(o)}>
            <View style={{ flexDirection: 'row', alignItems: 'center', paddingVertical: 11, paddingHorizontal: 12, borderRadius: 14, marginBottom: 6, backgroundColor: on ? '#0D2A1F' : C.surface, borderWidth: 1, borderColor: on ? C.accent : C.line }}>
              <View style={{ flex: 1 }}>
                <Text style={[font.body, { fontWeight: '700' }]}>{o.emoji} {o.label}</Text>
                <Text style={font.small}>{o.game}</Text>
              </View>
              <View style={{ alignItems: 'flex-end' }}>
                <Text style={[font.body, { fontWeight: '700' }]}>{fmtAm(o.price)}</Text>
                <Pill text={`${pct(o.fair)} · ${evStr(o.ev)}`} color={o.ev > 0 ? C.accent : C.sub} />
              </View>
            </View>
          </Pressable>
        );
      })}
    </ScrollView>
  );
}
