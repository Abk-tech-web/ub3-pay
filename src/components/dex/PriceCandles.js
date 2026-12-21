import React, { useState, useRef } from 'react';
import { View, PanResponder } from 'react-native';
import Svg, { Line, Rect } from 'react-native-svg';
import { UP, DOWN } from './kit';

const MAX = 70;

// Points come as {time, price} (price is the close). When open/high/low are present they are used,
// otherwise they are worked out from the neighbouring closes so the chart still draws.
export function toCandles(points) {
  const list = (points || []).map((p, i) => {
    const close = Number(p.price);
    const open = p.open != null ? Number(p.open) : (i ? Number(points[i - 1].price) : close);
    const high = p.high != null ? Number(p.high) : Math.max(open, close);
    const low = p.low != null ? Number(p.low) : Math.min(open, close);
    return { time: p.time, open, high: Math.max(high, open, close), low: Math.min(low, open, close), close };
  }).filter((c) => isFinite(c.open) && isFinite(c.high) && isFinite(c.low) && isFinite(c.close));
  if (list.length <= MAX) return list;
  const size = Math.ceil(list.length / MAX);
  const out = [];
  for (let i = 0; i < list.length; i += size) {
    const g = list.slice(i, i + size);
    out.push({
      time: g[g.length - 1].time,
      open: g[0].open,
      high: Math.max.apply(null, g.map((c) => c.high)),
      low: Math.min.apply(null, g.map((c) => c.low)),
      close: g[g.length - 1].close,
    });
  }
  return out;
}

export function layout(points, width, height) {
  const cs = toCandles(points);
  if (!cs.length || width <= 0) return { cs: [], items: [], slot: 1, lastY: 0 };
  let min = Math.min.apply(null, cs.map((c) => c.low));
  let max = Math.max.apply(null, cs.map((c) => c.high));
  if (max === min) { const d = Math.abs(max) * 0.01 || 1; max += d; min -= d; }
  const pad = 12;
  const y = (v) => pad + (1 - (v - min) / (max - min)) * (height - pad * 2);
  const slot = (width - 8) / cs.length;
  const bw = Math.max(2, Math.min(14, slot * 0.68));
  const items = cs.map((c, i) => {
    const up = c.close >= c.open;
    const top = y(Math.max(c.open, c.close));
    const bot = y(Math.min(c.open, c.close));
    return { cx: 4 + slot * (i + 0.5), bw, up, wickTop: y(c.high), wickBot: y(c.low), bodyTop: top, bodyH: Math.max(1.5, bot - top) };
  });
  return { cs, items, slot, lastY: y(cs[cs.length - 1].close) };
}

// Candlestick chart you can drag across. onScrub gets {time, price} of the touched candle, then null on release.
export default function PriceCandles({ points, height = 210, onScrub }) {
  const [width, setWidth] = useState(0);
  const [at, setAt] = useState(null);
  const live = useRef({});
  const L = layout(points, width, height);
  live.current = { L, width, onScrub };

  const move = (x) => {
    const { L: l, width: w, onScrub: cb } = live.current;
    if (!w || !l.cs.length) return;
    const i = Math.max(0, Math.min(l.cs.length - 1, Math.floor((x - 4) / l.slot)));
    setAt(i);
    if (cb) cb({ time: l.cs[i].time, price: l.cs[i].close });
  };
  const end = () => {
    setAt(null);
    if (live.current.onScrub) live.current.onScrub(null);
  };
  const pan = useRef(PanResponder.create({
    onMoveShouldSetPanResponder: (e, g) => Math.abs(g.dx) > Math.abs(g.dy) && Math.abs(g.dx) > 4,
    onPanResponderGrant: (e) => move(e.nativeEvent.locationX),
    onPanResponderMove: (e) => move(e.nativeEvent.locationX),
    onPanResponderTerminationRequest: () => false,
    onPanResponderRelease: end,
    onPanResponderTerminate: end,
  })).current;

  const lastUp = L.cs.length ? L.cs[L.cs.length - 1].close >= L.cs[L.cs.length - 1].open : true;
  return (
    <View style={{ height }} onLayout={(e) => setWidth(e.nativeEvent.layout.width)} {...pan.panHandlers}>
      {width > 0 && L.items.length ? (
        <Svg width={width} height={height} pointerEvents="none">
          {[0.25, 0.5, 0.75].map((f) => (
            <Line key={f} x1="0" x2={width} y1={height * f} y2={height * f} stroke="#94A3B8" strokeOpacity="0.16" strokeWidth="1" strokeDasharray="2 6" />
          ))}
          <Line x1="0" x2={width} y1={L.lastY} y2={L.lastY} stroke={lastUp ? UP : DOWN} strokeOpacity="0.45" strokeWidth="1" strokeDasharray="3 5" />
          {L.items.map((c, i) => {
            const col = c.up ? UP : DOWN;
            return (
              <React.Fragment key={i}>
                <Line x1={c.cx} x2={c.cx} y1={c.wickTop} y2={c.wickBot} stroke={col} strokeWidth="1.5" strokeLinecap="round" />
                <Rect x={c.cx - c.bw / 2} y={c.bodyTop} width={c.bw} height={c.bodyH} rx="1.5" fill={col} />
              </React.Fragment>
            );
          })}
          {at != null && L.items[at] ? <Line x1={L.items[at].cx} x2={L.items[at].cx} y1="0" y2={height} stroke="#94A3B8" strokeOpacity="0.6" strokeWidth="1" /> : null}
        </Svg>
      ) : null}
    </View>
  );
}
