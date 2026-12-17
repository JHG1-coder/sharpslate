import React, { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { C, font } from './src/theme';
import { useSettings, useSlateData } from './src/data';
import { tap } from './src/components';
import Today from './src/screens/Today';
import Games from './src/screens/Games';
import ParlayLab from './src/screens/ParlayLab';
import Record from './src/screens/Record';
import Me from './src/screens/Me';

const TABS = [
  { key: 'today', label: 'Today', icon: '◎' },
  { key: 'games', label: 'Games', icon: '▦' },
  { key: 'lab', label: 'Parlay Lab', icon: '⚗' },
  { key: 'record', label: 'Record', icon: '↗' },
  { key: 'me', label: 'Bankroll', icon: '◈' },
] as const;

function AgeGate({ onOk }: { onOk: () => void }) {
  const [no, setNo] = useState(false);
  return (
    <View style={{ flex: 1, justifyContent: 'center', padding: 28 }}>
      <Text style={{ color: C.accent, fontSize: 44, fontWeight: '900', letterSpacing: -1.5 }}>SharpSlate</Text>
      <Text style={[font.body, { color: C.sub, marginTop: 8, fontSize: 16 }]}>Daily betting research: fair odds, real edges, honest results.</Text>
      {no ? (
        <Text style={[font.body, { marginTop: 40, color: C.warn }]}>Sorry, SharpSlate is only for adults 21 and over.</Text>
      ) : (
        <>
          <Text style={[font.h2, { marginTop: 48 }]}>Are you 21 or older?</Text>
          <Pressable onPress={() => { tap(); onOk(); }} style={{ backgroundColor: C.accent, borderRadius: 16, paddingVertical: 16, alignItems: 'center', marginTop: 18 }}>
            <Text style={{ color: C.bg, fontWeight: '900', fontSize: 16 }}>Yes, I'm 21+</Text>
          </Pressable>
          <Pressable onPress={() => setNo(true)} style={{ borderRadius: 16, paddingVertical: 16, alignItems: 'center', marginTop: 10, borderWidth: 1, borderColor: C.line }}>
            <Text style={{ color: C.text, fontWeight: '700' }}>No</Text>
          </Pressable>
          <Text style={[font.small, { marginTop: 22, color: C.dim }]}>
            SharpSlate gives research and information only. It doesn't take bets, and no pick is guaranteed. If gambling is causing problems, call 1-800-GAMBLER.
          </Text>
        </>
      )}
    </View>
  );
}

export default function App() {
  const [tab, setTab] = useState<(typeof TABS)[number]['key']>('today');
  const { card, record, refreshing, reload } = useSlateData();
  const { settings, update } = useSettings();

  return (
    <SafeAreaProvider>
      <SafeAreaView style={{ flex: 1, backgroundColor: C.bg }} edges={['top']}>
        <StatusBar style="light" />
        {!settings ? null : !settings.ageOk ? (
          <AgeGate onOk={() => update({ ageOk: true })} />
        ) : (
          <View style={{ flex: 1 }}>
            <View style={{ flex: 1 }}>
              {tab === 'today' && <Today data={card} settings={settings} update={update} refreshing={refreshing} reload={reload} />}
              {tab === 'games' && <Games data={card} />}
              {tab === 'lab' && <ParlayLab data={card} />}
              {tab === 'record' && <Record record={record} demo={card.demo} />}
              {tab === 'me' && <Me data={card} settings={settings} update={update} />}
            </View>
            <SafeAreaView edges={['bottom']} style={{ backgroundColor: '#0B0E13', borderTopWidth: 1, borderTopColor: C.line }}>
              <View style={{ flexDirection: 'row', paddingTop: 8, paddingBottom: 6 }}>
                {TABS.map((t) => {
                  const on = tab === t.key;
                  return (
                    <Pressable key={t.key} onPress={() => { tap(); setTab(t.key); }} style={{ flex: 1, alignItems: 'center', paddingVertical: 4 }}>
                      <Text style={{ fontSize: 18, color: on ? C.accent : C.dim }}>{t.icon}</Text>
                      <Text style={{ fontSize: 10.5, marginTop: 2, fontWeight: '700', color: on ? C.accent : C.dim }}>{t.label}</Text>
                    </Pressable>
                  );
                })}
              </View>
            </SafeAreaView>
          </View>
        )}
      </SafeAreaView>
    </SafeAreaProvider>
  );
}
