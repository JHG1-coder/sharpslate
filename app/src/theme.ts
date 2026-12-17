export const C = {
  bg: '#07090D',
  surface: '#10141B',
  surface2: '#161B24',
  line: '#232A36',
  text: '#F3F5F8',
  sub: '#9AA4B2',
  dim: '#5F6978',
  accent: '#3DF5A7', // signal green
  accent2: '#2BB8FF',
  warn: '#FFB547',
  bad: '#FF5C6C',
  gold: '#FFD66B',
};

export const R = { s: 10, m: 16, l: 22 };

export const font = {
  h1: { fontSize: 28, fontWeight: '800' as const, color: C.text, letterSpacing: -0.5 },
  h2: { fontSize: 19, fontWeight: '700' as const, color: C.text, letterSpacing: -0.2 },
  h3: { fontSize: 15, fontWeight: '700' as const, color: C.text },
  body: { fontSize: 14, color: C.text, lineHeight: 20 },
  small: { fontSize: 12, color: C.sub },
  tiny: { fontSize: 10.5, color: C.dim, letterSpacing: 0.6, textTransform: 'uppercase' as const, fontWeight: '700' as const },
  num: { fontVariant: ['tabular-nums' as const] },
};

export const confColor = (c: number) => (c >= 70 ? C.accent : c >= 60 ? C.accent2 : c >= 50 ? C.warn : C.bad);
