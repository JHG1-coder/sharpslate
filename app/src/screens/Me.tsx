import React from 'react';
import { Linking, Pressable, ScrollView, Text, View } from 'react-native';
import { C, font } from '../theme';
import { Card as CardT, Settings, money } from '../data';
import { Card, Chip, Section, tap } from '../components';

function Stepper({ label, value, display, onChange, step, min, max }: {
  label: string; value: number; display: string; onChange: (v: number) => void; step: number; min: number; max: number;
}) {
  const btn = (d: number) => (
    <Pressable onPress={() => { tap(); onChange(Math.min(max, Math.max(min, +(value + d).toFixed(2)))); }}
      style={{ width: 40, height: 40, borderRadius: 12, backgroundColor: C.surface2, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: C.line }}>
      <Text style={{ color: C.text, fontSize: 20, fontWeight: '700' }}>{d > 0 ? '+' : '−'}</Text>
    </Pressable>
  );
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', paddingVertical: 8 }}>
      <Text style={[font.body, { flex: 1 }]}>{label}</Text>
      {btn(-step)}
      <Text style={{ color: C.text, fontWeight: '800', fontSize: 16, width: 86, textAlign: 'center' }}>{display}</Text>
      {btn(step)}
    </View>
  );
}

export default function Me({ data, settings, update }: { data: CardT; settings: Settings; update: (p: Partial<Settings>) => void }) {
  const unit = (settings.bankroll * settings.unitPct) / 100;
  const all = [data.top_play, ...data.best_bets, ...data.longshots].filter(Boolean) as NonNullable<CardT['top_play']>[];
  const tracked = all.filter((p) => settings.tracked.includes(p.id));
  const exposure = tracked.reduce((s, p) => s + Math.max(p.units, 0.25) * unit, 0);
  const coolOff = (days: number) => { tap(); update({ coolOffUntil: Date.now() + days * 86400000 }); };

  return (
    <ScrollView contentContainerStyle={{ padding: 18, paddingBottom: 120 }}>
      <Text style={font.h1}>My Bankroll</Text>
      <Text style={[font.small, { marginTop: 4 }]}>Stakes on every pick are sized from these numbers using fractional Kelly.</Text>

      <Card style={{ marginTop: 16 }}>
        <Stepper label="Bankroll" value={settings.bankroll} display={money(settings.bankroll)} step={50} min={50} max={100000} onChange={(v) => update({ bankroll: v })} />
        <Stepper label="1 unit = % of bankroll" value={settings.unitPct} display={`${settings.unitPct}%`} step={0.5} min={0.5} max={5} onChange={(v) => update({ unitPct: v })} />
        <Stepper label="Daily stop-loss" value={settings.dailyLimit} display={money(settings.dailyLimit)} step={10} min={10} max={10000} onChange={(v) => update({ dailyLimit: v })} />
        <Text style={[font.small, { marginTop: 6 }]}>1 unit = <Text style={{ color: C.accent, fontWeight: '800' }}>{money(unit)}</Text>. Pros keep units at 1–2% so a cold streak can't wipe them out.</Text>
      </Card>

      <Section title="Tracked today" sub={tracked.length ? `${tracked.length} picks · ${money(exposure)} at risk` : 'Tap "Track this pick" on any pick.'}>
        {exposure > settings.dailyLimit ? (
          <Card style={{ borderColor: C.warn }}><Text style={[font.body, { color: C.warn }]}>You're over your {money(settings.dailyLimit)} daily limit. Consider dropping a pick.</Text></Card>
        ) : null}
        {tracked.map((p) => (
          <Card key={p.id} style={{ flexDirection: 'row', alignItems: 'center' }}>
            <View style={{ flex: 1 }}>
              <Text style={font.h3}>{p.emoji} {p.label} {p.price_str}</Text>
              <Text style={font.small}>{p.game} · {p.book}</Text>
            </View>
            <Text style={{ color: C.accent2, fontWeight: '800' }}>{money(Math.max(p.units, 0.25) * unit)}</Text>
          </Card>
        ))}
      </Section>

      <Section title="Play smart" sub="Tools to keep betting fun.">
        <Card>
          <Text style={font.h3}>Take a break</Text>
          <Text style={[font.small, { marginTop: 4, marginBottom: 10 }]}>Hide all picks for a while. Can't be undone early.</Text>
          <View style={{ flexDirection: 'row' }}>
            <Chip label="24 hours" onPress={() => coolOff(1)} />
            <Chip label="7 days" onPress={() => coolOff(7)} />
            <Chip label="30 days" onPress={() => coolOff(30)} />
          </View>
        </Card>
        <Pressable onPress={() => Linking.openURL('tel:18004262537')}>
          <Card>
            <Text style={font.h3}>Need to talk? {data.responsible.helpline}</Text>
            <Text style={[font.small, { marginTop: 4 }]}>Free, confidential, 24/7. Tap to call.</Text>
          </Card>
        </Pressable>
        <Card>
          <Text style={font.h3}>Know your state's law</Text>
          <Text style={[font.small, { marginTop: 4 }]}>SharpSlate is research only and takes no bets. Sports betting isn't legal in every state. Only bet where it's legal for you, and only if you're {data.responsible.age}+.</Text>
        </Card>
      </Section>

      <Section title="About">
        <Text style={font.small}>
          Data: {data.demo ? 'demo slate (connect the engine for live odds)' : 'live odds from major US books + Pinnacle; injuries and headlines from public league feeds'}.
          {'\n'}Fair lines are vig-free consensus prices weighted toward sharp books. Edge = how much the best available price beats the fair price.
          {'\n\n'}{data.responsible.text}
        </Text>
      </Section>
    </ScrollView>
  );
}
