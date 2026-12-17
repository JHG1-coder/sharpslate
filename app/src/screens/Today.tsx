import React, { useMemo, useState } from 'react';
import { RefreshControl, ScrollView, Text, View } from 'react-native';
import { C, font } from '../theme';
import { Card as CardT, Parlay, Settings, evStr, money, pct, timeStr } from '../data';
import { Card, Chip, PickCard, Pill, Section } from '../components';

export function ParlayCard({ p, unit }: { p: Parlay; unit: number }) {
  return (
    <Card>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
        <View style={{ flex: 1 }}>
          <Text style={font.h3}>{p.name}</Text>
          <Text style={[font.small, { marginTop: 2 }]}>{p.blurb}</Text>
        </View>
        <View style={{ alignItems: 'flex-end' }}>
          <Text style={{ color: C.accent, fontWeight: '800', fontSize: 20 }}>{p.price_str}</Text>
          <Text style={font.small}>@ {p.book}</Text>
        </View>
      </View>
      <View style={{ marginTop: 12 }}>
        {p.legs.map((l) => (
          <View key={l.id} style={{ flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 7, borderTopWidth: 1, borderTopColor: C.line }}>
            <View style={{ flex: 1 }}>
              <Text style={[font.body, { fontWeight: '700' }]}>{l.emoji} {l.label}</Text>
              <Text style={font.small}>{l.game} · {timeStr(l.start)}</Text>
            </View>
            <View style={{ alignItems: 'flex-end' }}>
              <Text style={[font.body, { fontWeight: '700' }]}>{l.price_str}</Text>
              <Text style={font.small}>{pct(l.fair_prob)}</Text>
            </View>
          </View>
        ))}
      </View>
      <View style={{ flexDirection: 'row', gap: 6, marginTop: 10, flexWrap: 'wrap' }}>
        <Pill text={`Hits ${pct(p.hit_prob)} of the time`} color={C.text} />
        <Pill text={`Edge ${evStr(p.ev)}`} color={p.ev >= 0 ? C.accent : C.warn} />
        <Pill text={`$10 pays ${money(p.payout_per_10)}`} color={C.accent2} />
      </View>
      {p.ev < 0 ? (
        <Text style={[font.small, { marginTop: 10, color: C.warn }]}>
          Heads up: parlays stack the book's margin on every leg. This is the safest combo today, not a +EV one. Straight bets above are the better value.
        </Text>
      ) : null}
    </Card>
  );
}

export default function Today({ data, settings, update, refreshing, reload }: {
  data: CardT; settings: Settings; update: (p: Partial<Settings>) => void; refreshing: boolean; reload: () => void;
}) {
  const [league, setLeague] = useState('All');
  const unit = (settings.bankroll * settings.unitPct) / 100;
  const f = <T extends { league: string }>(xs: T[]) => (league === 'All' ? xs : xs.filter((x) => x.league === league));
  const track = (id: string) =>
    update({ tracked: settings.tracked.includes(id) ? settings.tracked.filter((t) => t !== id) : [...settings.tracked, id] });
  const date = useMemo(() => new Date(data.date + 'T12:00:00').toLocaleDateString([], { weekday: 'long', month: 'long', day: 'numeric' }), [data.date]);

  if (settings.coolOffUntil > Date.now()) {
    return (
      <View style={{ flex: 1, justifyContent: 'center', padding: 30 }}>
        <Text style={[font.h1, { textAlign: 'center' }]}>Taking a break 🌿</Text>
        <Text style={[font.body, { textAlign: 'center', color: C.sub, marginTop: 10 }]}>
          Picks are hidden until {new Date(settings.coolOffUntil).toLocaleString()}. Good call. If gambling stops being fun, call {data.responsible.helpline}.
        </Text>
      </View>
    );
  }

  return (
    <ScrollView contentContainerStyle={{ padding: 18, paddingBottom: 120 }}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={reload} tintColor={C.accent} />}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
        <Text style={font.tiny}>{date}</Text>
        {data.demo ? <Pill text="DEMO DATA" color={C.warn} bg="#2A2110" /> : <Pill text="● LIVE" color={C.accent} bg="#0D2A1F" />}
      </View>
      <Text style={[font.h1, { marginTop: 6 }]}>Today's Card</Text>
      <Text style={[font.small, { marginTop: 4 }]}>
        {data.markets_scanned} markets · {data.games} games · {data.leagues.join(', ')} · updated {timeStr(data.generated_at)}
      </Text>

      <Card style={{ marginTop: 16, backgroundColor: C.surface2 }}>
        <Text style={[font.tiny, { color: C.accent2, marginBottom: 6 }]}>Daily brief</Text>
        <Text style={font.body}>{data.brief}</Text>
      </Card>

      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginTop: 8 }}>
        {['All', ...data.leagues].map((l) => <Chip key={l} label={l} active={league === l} onPress={() => setLeague(l)} />)}
      </ScrollView>

      <View style={{ marginTop: 16 }}>
        {data.top_play && f([data.top_play]).length ? (
          <PickCard p={data.top_play} unit={unit} hero tracked={settings.tracked.includes(data.top_play.id)} onTrack={() => track(data.top_play!.id)} />
        ) : (
          <Card><Text style={font.h3}>No Top Play today</Text><Text style={[font.small, { marginTop: 4 }]}>Nothing cleared our confidence bar. Passing is part of winning.</Text></Card>
        )}
      </View>

      <Section title="Best Bets" sub="Positive edge after shopping every book. Tap for the why.">
        {f(data.best_bets).length ? f(data.best_bets).map((p) => (
          <PickCard key={p.id} p={p} unit={unit} tracked={settings.tracked.includes(p.id)} onTrack={() => track(p.id)} />
        )) : <Text style={font.small}>No edges here today.</Text>}
      </Section>

      <Section title="Safest Parlays" sub="Highest hit-rate combos, priced at one real book.">
        {data.parlays.map((p) => <ParlayCard key={p.name} p={p} unit={unit} />)}
      </Section>

      <Section title="Low Risk · High Reward" sub="Plus-money prices with a real edge. Small stakes only.">
        {f(data.longshots).length ? f(data.longshots).map((p) => (
          <PickCard key={p.id} p={p} unit={unit} tracked={settings.tracked.includes(p.id)} onTrack={() => track(p.id)} />
        )) : <Text style={font.small}>None today.</Text>}
      </Section>

      <Section title="Skip These" sub="Where the smart move is no bet.">
        {f(data.skips).map((k) => (
          <Card key={k.game}>
            <Text style={font.h3}>{k.emoji} {k.game}</Text>
            {k.reasons.map((r) => <Text key={r} style={[font.small, { marginTop: 5, color: C.warn }]}>⛔  {r}</Text>)}
          </Card>
        ))}
      </Section>

      {data.movers.length ? (
        <Section title="Line Movers" sub="Where the market has shifted since open.">
          {f(data.movers).map((m) => (
            <Card key={m.id} style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
              <View style={{ flex: 1 }}>
                <Text style={font.h3}>{m.emoji} {m.label}</Text>
                <Text style={font.small}>{m.game}</Text>
              </View>
              <Text style={{ color: m.movement > 0 ? C.accent : C.bad, fontWeight: '800', fontSize: 16 }}>
                {m.movement > 0 ? '▲' : '▼'} {Math.abs(m.movement * 100).toFixed(1)} pts
              </Text>
            </Card>
          ))}
        </Section>
      ) : null}

      <Text style={[font.small, { marginTop: 24, textAlign: 'center', color: C.dim }]}>
        {data.responsible.text} {data.responsible.age}+ · {data.responsible.helpline}
      </Text>
    </ScrollView>
  );
}
