import React from 'react';
import { ScrollView, Text, View } from 'react-native';
import { C, font } from '../theme';
import { TrackRecord as RecordT, evStr, pct } from '../data';
import { Card, Pill, Section } from '../components';

const ORDER = ['All Picks', 'Top Play', 'Best Bets', 'Low Risk / High Reward', 'Parlays'];

export default function Record({ record, demo }: { record: RecordT; demo: boolean }) {
  const all = record.summary['All Picks'];
  const days = record.daily;
  const max = Math.max(1, ...days.map((d) => Math.abs(d.cumulative)));
  return (
    <ScrollView contentContainerStyle={{ padding: 18, paddingBottom: 120 }}>
      <Text style={font.h1}>Track Record</Text>
      <Text style={[font.small, { marginTop: 4 }]}>Every pick we publish is graded automatically, wins and losses. Nothing gets deleted.{demo ? ' (Demo: simulated results.)' : ''}</Text>

      {all ? (
        <Card style={{ marginTop: 16 }}>
          <View style={{ flexDirection: 'row' }}>
            <View style={{ flex: 1 }}><Text style={font.tiny}>Units</Text><Text style={{ color: all.units >= 0 ? C.accent : C.bad, fontSize: 26, fontWeight: '800' }}>{all.units >= 0 ? '+' : ''}{all.units}u</Text></View>
            <View style={{ flex: 1 }}><Text style={font.tiny}>ROI</Text><Text style={{ color: C.text, fontSize: 26, fontWeight: '800' }}>{all.roi != null ? evStr(all.roi) : '—'}</Text></View>
            <View style={{ flex: 1 }}><Text style={font.tiny}>Record</Text><Text style={{ color: C.text, fontSize: 20, fontWeight: '800', marginTop: 4 }}>{all.record}</Text></View>
          </View>
          <View style={{ flexDirection: 'row', alignItems: 'center', height: 90, marginTop: 16, gap: 2 }}>
            {days.map((d) => (
              <View key={d.date} style={{ flex: 1, height: 90, justifyContent: 'center' }}>
                <View style={{ height: 45, justifyContent: 'flex-end' }}>
                  {d.cumulative > 0 ? <View style={{ height: (45 * d.cumulative) / max, backgroundColor: C.accent, borderRadius: 2 }} /> : null}
                </View>
                <View style={{ height: 45 }}>
                  {d.cumulative < 0 ? <View style={{ height: (45 * -d.cumulative) / max, backgroundColor: C.bad, borderRadius: 2 }} /> : null}
                </View>
              </View>
            ))}
          </View>
          <Text style={[font.small, { marginTop: 6 }]}>Running profit, last {days.length} days</Text>
        </Card>
      ) : null}

      <Section title="By category">
        {ORDER.filter((k) => record.summary[k]).map((k) => {
          const c = record.summary[k];
          return (
            <Card key={k} style={{ flexDirection: 'row', alignItems: 'center' }}>
              <View style={{ flex: 1 }}>
                <Text style={font.h3}>{k}</Text>
                <Text style={font.small}>{c.record}{c.win_rate != null ? ` · ${pct(c.win_rate)} win` : ''}{c.beat_close_pct != null ? ` · beat close ${pct(c.beat_close_pct)}` : ''}</Text>
              </View>
              <View style={{ alignItems: 'flex-end' }}>
                <Text style={{ color: c.units >= 0 ? C.accent : C.bad, fontWeight: '800', fontSize: 17 }}>{c.units >= 0 ? '+' : ''}{c.units}u</Text>
                <Text style={font.small}>{c.roi != null ? `ROI ${evStr(c.roi)}` : ''}</Text>
              </View>
            </Card>
          );
        })}
      </Section>

      <Section title="Are our numbers honest?" sub="When we say 40%, it should happen about 40% of the time.">
        <Card>
          {record.calibration.map((b) => (
            <View key={b.bucket} style={{ marginBottom: 10 }}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                <Text style={font.small}>Predicted {b.bucket}</Text>
                <Text style={font.small}>Actual {pct(b.actual)} · n={b.n}</Text>
              </View>
              <View style={{ height: 8, backgroundColor: C.line, borderRadius: 4, marginTop: 4 }}>
                <View style={{ position: 'absolute', left: `${b.predicted * 100}%`, width: 2, height: 8, backgroundColor: C.text }} />
                <View style={{ width: `${b.actual * 100}%`, height: 8, borderRadius: 4, backgroundColor: C.accent2, opacity: 0.85 }} />
              </View>
            </View>
          ))}
          <Text style={[font.small, { color: C.dim }]}>White tick = what we predicted. Blue bar = what happened. Small samples swing a lot.</Text>
        </Card>
        <Card>
          <Text style={font.h3}>Closing Line Value</Text>
          <Text style={[font.small, { marginTop: 4 }]}>
            {all?.avg_clv != null ? `Our picks averaged ${evStr(all.avg_clv)} better than the closing line. ` : ''}
            Beating the closing line is the strongest long-run sign of a real edge, even through losing streaks.
          </Text>
        </Card>
      </Section>

      <Section title="Recent results">
        {record.recent.map((r, i) => (
          <View key={i} style={{ flexDirection: 'row', paddingVertical: 9, borderBottomWidth: 1, borderBottomColor: C.line, alignItems: 'center' }}>
            <Pill text={r.result} color={r.result === 'W' ? C.accent : r.result === 'L' ? C.bad : C.sub} />
            <View style={{ flex: 1, marginLeft: 10 }}>
              <Text style={[font.body, { fontSize: 13, fontWeight: '600' }]}>{r.label} {r.price_str}</Text>
              <Text style={[font.small, { fontSize: 11 }]}>{r.date.slice(5)} · {r.category} · {r.game}</Text>
            </View>
            <Text style={{ color: r.profit >= 0 ? C.accent : C.bad, fontWeight: '700' }}>{r.profit >= 0 ? '+' : ''}{r.profit.toFixed(2)}u</Text>
          </View>
        ))}
      </Section>
    </ScrollView>
  );
}
