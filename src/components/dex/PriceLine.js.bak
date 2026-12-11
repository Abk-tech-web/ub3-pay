import React, { useState, useRef } from 'react';
import { View, PanResponder } from 'react-native';
import Svg, { Path, Defs, LinearGradient, Stop, Circle, Line } from 'react-native-svg';

// Price line you can drag across. onScrub gets the touched point, then null on release.
export default function PriceLine({ points, color, height = 200, onScrub }) {
  const [width, setWidth] = useState(0);
  const [at, setAt] = useState(null);
  const live = useRef({});
  live.current = { points, width, onScrub };

  const move = (x) => {
    const { points: p, width: w, onScrub: cb } = live.current;
    if (!w || !p.length) return;
    const i = Math.max(0, Math.min(p.length - 1, Math.round((x / w) * (p.length - 1))));
    setAt(i);
    if (cb) cb(p[i]);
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

  const values = points.map((p) => p.price);
  const min = Math.min(...values);
  const range = Math.max(...values) - min || 1;
  const x = (i) => (i / Math.max(1, values.length - 1)) * (width - 8);
  const y = (v) => 12 + (1 - (v - min) / range) * (height - 24);
  const d = values.map((v, i) => (i ? 'L' : 'M') + x(i).toFixed(1) + ' ' + y(v).toFixed(1)).join(' ');
  const i = at == null ? values.length - 1 : at;

  return (
    <View style={{ height }} onLayout={(e) => setWidth(e.nativeEvent.layout.width)} {...pan.panHandlers}>
      {width > 0 && values.length > 1 ? (
        <Svg width={width} height={height} pointerEvents="none">
          <Defs>
            <LinearGradient id="dexFill" x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0" stopColor={color} stopOpacity="0.28" />
              <Stop offset="1" stopColor={color} stopOpacity="0" />
            </LinearGradient>
          </Defs>
          <Line x1="0" x2={width} y1={y(values[0])} y2={y(values[0])} stroke={color} strokeOpacity="0.3" strokeWidth="1" strokeDasharray="2 6" />
          <Path d={d + ' L' + x(values.length - 1) + ' ' + height + ' L0 ' + height + ' Z'} fill="url(#dexFill)" />
          <Path d={d} stroke={color} strokeWidth="2.4" fill="none" strokeLinejoin="round" strokeLinecap="round" />
          {at != null ? <Line x1={x(i)} x2={x(i)} y1="0" y2={height} stroke={color} strokeOpacity="0.6" strokeWidth="1" /> : null}
          <Circle cx={x(i)} cy={y(values[i])} r="9" fill={color} fillOpacity="0.2" />
          <Circle cx={x(i)} cy={y(values[i])} r="4" fill={color} />
        </Svg>
      ) : null}
    </View>
  );
}
