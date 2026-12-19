import React, { useEffect, useRef, useState } from 'react';
import { View, Text, Pressable, Animated, Easing, Modal, ScrollView, StyleSheet } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Feather } from '@expo/vector-icons';
import { useTheme } from '../../context/ThemeContext';
import { UP, DOWN } from './kit';
import { getCalendar } from '../../services/dexService';
import { CountUp } from './live';

const WEEK = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const pad = (n) => (n < 10 ? '0' + n : String(n));

const amount = (n) => {
  const v = Math.abs(n);
  const s = v >= 100000 ? (v / 1000).toFixed(0) + 'K' : v >= 10000 ? (v / 1000).toFixed(1) + 'K' : v >= 1000 ? v.toFixed(0) : v >= 100 ? v.toFixed(1) : v.toFixed(2);
  return (n < 0 ? '-' : '+') + '$' + s;
};
const percent = (n) => (n == null ? '' : (n < 0 ? '-' : '+') + Math.abs(n).toFixed(Math.abs(n) >= 100 ? 0 : 1) + '%');
const money = (n) => (n < 0 ? '-' : '+') + '$' + Math.abs(n).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

export default function PnlCalendar({ stamp }) {
  const { colors } = useTheme();
  const styles = getStyles(colors);
  const now = new Date();
  const [ym, setYm] = useState({ y: now.getFullYear(), m: now.getMonth() });
  const [data, setData] = useState(null);
  const [failed, setFailed] = useState(false);
  const [sel, setSel] = useState(null);
  const fade = useRef(new Animated.Value(0)).current;
  const detail = useRef(new Animated.Value(0)).current;

  const key = ym.y + '-' + pad(ym.m + 1);
  const atEnd = ym.y === now.getFullYear() && ym.m === now.getMonth();

  useEffect(() => {
    let alive = true;
    setFailed(false); setSel(null);
    fade.setValue(0);
    getCalendar(key)
      .then((r) => { if (alive) { setData(r); Animated.timing(fade, { toValue: 1, duration: 320, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start(); } })
      .catch(() => { if (alive) { setFailed(true); setData(null); fade.setValue(1); } });
    return () => { alive = false; };
  }, [key, stamp]);

  useEffect(() => {
    detail.setValue(0);
    if (sel) Animated.spring(detail, { toValue: 1, speed: 18, bounciness: 6, useNativeDriver: true }).start();
  }, [sel]);

  const move = (d) => setYm((c) => { const t = new Date(c.y, c.m + d, 1); return { y: t.getFullYear(), m: t.getMonth() }; });

  const byDate = {};
  ((data && data.days) || []).forEach((d) => { byDate[d.date] = d; });
  const first = new Date(ym.y, ym.m, 1).getDay();
  const count = new Date(ym.y, ym.m + 1, 0).getDate();
  const cells = [];
  for (let i = 0; i < first; i++) cells.push(null);
  for (let d = 1; d <= count; d++) cells.push(d);
  while (cells.length % 7) cells.push(null);
  const rows = [];
  for (let i = 0; i < cells.length; i += 7) rows.push(cells.slice(i, i + 7));

  const total = data && data.total;
  const hasPnl = total && (total.winDays + total.lossDays) > 0;
  const up = hasPnl ? total.pnlUsd >= 0 : true;
  const tone = up ? UP : DOWN;
  const picked = sel ? byDate[sel] : null;

  return (
    <View style={[styles.card, hasPnl && { borderColor: tone + '66', shadowColor: tone, shadowOpacity: 0.3, shadowRadius: 14, shadowOffset: { width: 0, height: 4 }, elevation: 4 }]}>
      <View style={styles.head}>
        <Text style={styles.title}>PnL calendar</Text>
        <View style={styles.nav}>
          <Pressable onPress={() => move(-1)} hitSlop={10} style={styles.navBtn}><Feather name="chevron-left" size={18} color={colors.textPrimary} /></Pressable>
          <Text style={styles.month}>{MONTHS[ym.m].slice(0, 3)} {ym.y}</Text>
          <Pressable onPress={() => move(1)} disabled={atEnd} hitSlop={10} style={[styles.navBtn, atEnd && { opacity: 0.3 }]}><Feather name="chevron-right" size={18} color={colors.textPrimary} /></Pressable>
        </View>
      </View>

      <View style={styles.sumRow}>
        <View style={{ flex: 1 }}>
          <Text style={styles.sumLabel}>{MONTHS[ym.m]} result</Text>
          <CountUp value={hasPnl ? total.pnlUsd : 0} format={(v) => (hasPnl ? money(v) : '$0.00')} style={[styles.sumValue, hasPnl && { color: tone }]} textProps={{ numberOfLines: 1, adjustsFontSizeToFit: true }} />
        </View>
        {hasPnl && total.pnlPct != null ? (
          <View style={[styles.sumPill, { backgroundColor: up ? 'rgba(16,185,129,0.14)' : 'rgba(244,63,94,0.14)' }]}>
            <Feather name={up ? 'trending-up' : 'trending-down'} size={14} color={tone} />
            <Text style={[styles.sumPillText, { color: tone }]}>{percent(total.pnlPct)}</Text>
          </View>
        ) : null}
      </View>

      <View style={styles.stats}>
        <View style={styles.stat}><Text style={styles.statValue}>{total ? total.winDays : 0}</Text><Text style={styles.statLabel}>Profit days</Text></View>
        <View style={styles.stat}><Text style={styles.statValue}>{total ? total.lossDays : 0}</Text><Text style={styles.statLabel}>Loss days</Text></View>
        <View style={styles.stat}><Text style={styles.statValue}>{total ? total.trades : 0}</Text><Text style={styles.statLabel}>Trades</Text></View>
      </View>

      <View style={styles.weekRow}>{WEEK.map((w, i) => <Text key={i} style={styles.weekText}>{w}</Text>)}</View>

      <Animated.View style={{ opacity: fade, transform: [{ translateY: fade.interpolate({ inputRange: [0, 1], outputRange: [8, 0] }) }] }}>
        {rows.map((row, ri) => (
          <View key={ri} style={styles.row}>
            {row.map((d, ci) => {
              if (!d) return <View key={ci} style={styles.cell} />;
              const date = key + '-' + pad(d);
              const info = byDate[date];
              const closed = info && info.pnlUsd != null;
              const win = closed && info.pnlUsd >= 0;
              const strength = closed ? Math.min(0.3, 0.1 + Math.abs(info.pnlPct || 0) / 250) : 0;
              const today = atEnd && d === now.getDate();
              return (
                <Pressable key={ci} disabled={!info} onPress={() => setSel(sel === date ? null : date)} style={styles.cell}>
                  <View style={[styles.box, closed && { backgroundColor: win ? 'rgba(16,185,129,' + strength + ')' : 'rgba(244,63,94,' + strength + ')' }, today && styles.today, sel === date && styles.picked]}>
                    <Text style={[styles.day, closed && { color: win ? UP : DOWN }]}>{d}</Text>
                    {closed ? (
                      <>
                        <Text style={[styles.amt, { color: win ? UP : DOWN }]} numberOfLines={1} adjustsFontSizeToFit>{amount(info.pnlUsd)}</Text>
                        {info.pnlPct != null ? <Text style={[styles.pc, { color: win ? UP : DOWN }]} numberOfLines={1}>{percent(info.pnlPct)}</Text> : null}
                      </>
                    ) : info ? <View style={styles.dot} /> : null}
                  </View>
                </Pressable>
              );
            })}
          </View>
        ))}
      </Animated.View>

      {picked ? (
        <Animated.View style={[styles.detail, { opacity: detail, transform: [{ translateY: detail.interpolate({ inputRange: [0, 1], outputRange: [10, 0] }) }] }]}>
          <Text style={styles.detailDate}>{new Date(picked.date + 'T12:00:00').toDateString()}</Text>
          {picked.pnlUsd != null ? (
            <Text style={[styles.detailPnl, { color: picked.pnlUsd >= 0 ? UP : DOWN }]}>{money(picked.pnlUsd)}{picked.pnlPct != null ? '   ' + percent(picked.pnlPct) : ''}</Text>
          ) : <Text style={styles.detailNote}>No closed trade this day, so no profit or loss yet.</Text>}
          <Text style={styles.detailNote}>{picked.buys} bought, {picked.sells} sold{picked.sells ? '  ·  ' + picked.wins + ' won, ' + picked.losses + ' lost' : ''}</Text>
        </Animated.View>
      ) : null}

      {failed ? <Text style={styles.foot}>Could not load this month. Pull down to try again.</Text>
        : data && !data.hasAny ? <Text style={styles.foot}>Your daily results appear here after your first trade.</Text>
        : <Text style={styles.foot}>Profit shows on the day you sell, against what you paid. Base, BNB and Solana together.</Text>}
    </View>
  );
}

const getStyles = (colors) => StyleSheet.create({
  card: { marginHorizontal: 20, marginTop: 18, padding: 16, borderRadius: 26, backgroundColor: colors.bgCard, borderWidth: 1, borderColor: colors.border },
  head: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  title: { color: colors.textPrimary, fontSize: 18, fontWeight: '800' },
  nav: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  navBtn: { width: 32, height: 32, borderRadius: 16, backgroundColor: colors.bg, alignItems: 'center', justifyContent: 'center' },
  month: { color: colors.textPrimary, fontSize: 14, fontWeight: '800', minWidth: 74, textAlign: 'center' },
  sumRow: { flexDirection: 'row', alignItems: 'center', marginTop: 16 },
  sumLabel: { color: colors.textSecondary, fontSize: 12 },
  sumValue: { color: colors.textPrimary, fontSize: 30, fontWeight: '800', marginTop: 2, letterSpacing: -0.5 },
  sumPill: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 12, paddingVertical: 7, borderRadius: 999 },
  sumPillText: { fontSize: 14, fontWeight: '900' },
  stats: { flexDirection: 'row', marginTop: 14, paddingVertical: 12, borderRadius: 18, backgroundColor: colors.bg },
  stat: { flex: 1, alignItems: 'center' },
  statValue: { color: colors.textPrimary, fontSize: 17, fontWeight: '800' },
  statLabel: { color: colors.textSecondary, fontSize: 11, marginTop: 2 },
  weekRow: { flexDirection: 'row', marginTop: 16, marginBottom: 6 },
  weekText: { flex: 1, textAlign: 'center', color: colors.textSecondary, fontSize: 11, fontWeight: '800' },
  row: { flexDirection: 'row' },
  cell: { flex: 1, aspectRatio: 0.82, padding: 2 },
  box: { flex: 1, borderRadius: 12, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 1, borderWidth: 1, borderColor: 'transparent' },
  today: { borderColor: colors.violet },
  picked: { borderColor: colors.textPrimary },
  day: { color: colors.textSecondary, fontSize: 11, fontWeight: '700' },
  amt: { fontSize: 10, fontWeight: '900', marginTop: 2, maxWidth: '100%' },
  pc: { fontSize: 8.5, fontWeight: '700', opacity: 0.85 },
  dot: { width: 5, height: 5, borderRadius: 3, backgroundColor: colors.violet, marginTop: 4 },
  detail: { marginTop: 12, padding: 14, borderRadius: 18, backgroundColor: colors.bg },
  detailDate: { color: colors.textSecondary, fontSize: 12, fontWeight: '700' },
  detailPnl: { fontSize: 22, fontWeight: '800', marginTop: 4 },
  detailNote: { color: colors.textSecondary, fontSize: 12, marginTop: 4, lineHeight: 17 },
  foot: { color: colors.textSecondary, fontSize: 11.5, lineHeight: 17, marginTop: 12, textAlign: 'center' },
});

// Header button: calendar icon with this month's result under it. Opens the full calendar.
export function CalendarButton({ stamp }) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const [open, setOpen] = useState(false);
  const [total, setTotal] = useState(null);
  const sc = useRef(new Animated.Value(1)).current;
  useEffect(() => {
    const d = new Date();
    let alive = true;
    getCalendar(d.getFullYear() + '-' + pad(d.getMonth() + 1)).then((r) => { if (alive) setTotal(r.total); }).catch(() => {});
    return () => { alive = false; };
  }, [stamp, open]);
  const has = total && (total.winDays + total.lossDays) > 0;
  const up = has ? total.pnlUsd >= 0 : true;
  const tone = has ? (up ? '#34D399' : '#FB7185') : 'rgba(255,255,255,0.75)';
  const label = has ? (total.pnlUsd < 0 ? '-' : '+') + '$' + Math.abs(total.pnlUsd).toFixed(2) : '$0.00';
  const press = (v) => Animated.spring(sc, { toValue: v, speed: 40, bounciness: v < 1 ? 0 : 10, useNativeDriver: true }).start();
  return (
    <>
      <Pressable onPress={() => setOpen(true)} onPressIn={() => press(0.9)} onPressOut={() => press(1)} hitSlop={8}>
        <Animated.View style={{ alignItems: 'center', transform: [{ scale: sc }] }}>
          <View style={{ width: 44, height: 44, borderRadius: 16, backgroundColor: 'rgba(255,255,255,0.14)', alignItems: 'center', justifyContent: 'center' }}>
            <Feather name="calendar" size={20} color="#fff" />
          </View>
          <Text style={{ color: has ? tone : 'rgba(255,255,255,0.85)', fontSize: 11, fontWeight: '900', marginTop: 5 }} numberOfLines={1}>{has ? label : 'PnL'}</Text>
        </Animated.View>
      </Pressable>
      <Modal visible={open} transparent animationType="slide" onRequestClose={() => setOpen(false)}>
        <Pressable style={{ flex: 1, backgroundColor: 'rgba(8,4,20,0.6)' }} onPress={() => setOpen(false)} />
        <View style={{ maxHeight: '88%', backgroundColor: colors.bg, borderTopLeftRadius: 32, borderTopRightRadius: 32, paddingBottom: insets.bottom + 12 }}>
          <View style={{ alignItems: 'center', paddingTop: 10 }}><View style={{ width: 42, height: 4, borderRadius: 2, backgroundColor: colors.border }} /></View>
          <Pressable onPress={() => setOpen(false)} hitSlop={12} style={{ position: 'absolute', right: 18, top: 14, zIndex: 2, width: 32, height: 32, borderRadius: 16, backgroundColor: colors.bgCard, alignItems: 'center', justifyContent: 'center' }}>
            <Feather name="x" size={18} color={colors.textPrimary} />
          </Pressable>
          <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingTop: 8, paddingBottom: 12 }}>
            <PnlCalendar stamp={open ? 1 : 0} />
          </ScrollView>
        </View>
      </Modal>
    </>
  );
}
