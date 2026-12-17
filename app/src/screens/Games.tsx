import React, { useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { C, confColor, font } from '../theme';
import { Card as CardT, evStr, pct, timeStr } from '../data';
import { Card, Chip, tap } from '../components';

export default function Games({ data }: { data: CardT }) {
  const [league, setLeague] = useState('All');
  const [open, setOpen] = useState<string | null>(null);
  const games = data.slate.filter((g) => league === 'All' || g.league === league);
  return (
    <ScrollView contentContainerStyle={{ padding: 18, paddingBottom: 120 }}>
      <Text style={font.h1}>Every Game</Text>
      <Text style={[font.small, { marginTop: 4 }]}>Fair lines, edges, injuries and storylines for the whole slate.</Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginTop: 14, marginBottom: 12 }}>
        {['All', ...data.leagues].map((l) => <Chip key={l} label={l} active={league === l} onPress={() => setLeague(l)} />)}
      </ScrollView>
      {games.map((g) => {
        const isOpen = open === g.event_id;
        const inj = Object.entries(g.injuries);
        return (
          <Pressable key={g.event_id} onPress={() => { tap(); setOpen(isOpen ? null : g.event_id); }}>
            <Card>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                <Text style={font.small}>{g.emoji} {g.league} · {timeStr(g.start)}</Text>
                {inj.length ? <Text style={[font.small, { color: C.warn }]}>✚ {inj.reduce((n, [, v]) => n + v.length, 0)} injuries</Text> : null}
              </View>
              <Text style={[font.h3, { marginTop: 6, fontSize: 16 }]}>{g.game}</Text>
              {isOpen ? (
                <View style={{ marginTop: 12 }}>
                  <View style={{ flexDirection: 'row', paddingBottom: 6 }}>
                    <Text style={[font.tiny, { flex: 2.2 }]}>Bet</Text>
                    <Text style={[font.tiny, { flex: 1 }]}>Best</Text>
                    <Text style={[font.tiny, { flex: 1 }]}>Fair</Text>
                    <Text style={[font.tiny, { flex: 1 }]}>Edge</Text>
                    <Text style={[font.tiny, { flex: 0.7, textAlign: 'right' }]}>Conf</Text>
                  </View>
                  {g.markets.map((m) => (
                    <View key={m.label} style={{ flexDirection: 'row', paddingVertical: 7, borderTopWidth: 1, borderTopColor: C.line }}>
                      <View style={{ flex: 2.2 }}>
                        <Text style={[font.body, { fontSize: 13, fontWeight: '600' }]}>{m.label}</Text>
                        <Text style={[font.small, { fontSize: 11 }]}>{m.book} · {pct(m.fair_prob)}</Text>
                      </View>
                      <Text style={[font.body, { flex: 1, fontSize: 13 }]}>{m.price_str}</Text>
                      <Text style={[font.body, { flex: 1, fontSize: 13, color: C.sub }]}>{m.fair_price}</Text>
                      <Text style={[font.body, { flex: 1, fontSize: 13, color: m.ev > 0 ? C.accent : C.dim }]}>{evStr(m.ev)}</Text>
                      <Text style={{ flex: 0.7, textAlign: 'right', color: confColor(m.confidence), fontWeight: '800' }}>{m.confidence}</Text>
                    </View>
                  ))}
                  {inj.length ? <Text style={[font.tiny, { marginTop: 12, marginBottom: 4 }]}>Injury report</Text> : null}
                  {inj.map(([team, rows]) => rows.map((r) => (
                    <Text key={team + r.player} style={[font.small, { marginTop: 3 }]}>
                      <Text style={{ color: r.status.toLowerCase() === 'out' ? C.bad : C.warn, fontWeight: '700' }}>{r.status}</Text>  {r.player} ({r.position}) · {team.split(' ').slice(-1)[0]} · {r.detail}
                    </Text>
                  )))}
                  {g.storylines.length ? <Text style={[font.tiny, { marginTop: 12, marginBottom: 4 }]}>Storylines</Text> : null}
                  {g.storylines.map((t) => <Text key={t} style={[font.small, { marginTop: 3 }]}>📰 {t}</Text>)}
                </View>
              ) : null}
            </Card>
          </Pressable>
        );
      })}
    </ScrollView>
  );
}
