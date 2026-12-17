import React, { useEffect, useRef } from 'react';
import { Animated, Easing, View } from 'react-native';
import Svg, { Defs, LinearGradient, Stop, Rect, Path, Circle, Ellipse } from 'react-native-svg';

// A wallet that floats and turns slowly, with a gold coin bobbing out of it. Used so people can find where their tokens are.
export default function WalletIcon3D({ size = 48, style }) {
  const t = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const loop = Animated.loop(Animated.timing(t, { toValue: 1, duration: 3800, easing: Easing.inOut(Easing.sin), useNativeDriver: true }));
    loop.start();
    return () => loop.stop();
  }, [t]);
  const turn = t.interpolate({ inputRange: [0, 0.5, 1], outputRange: ['-16deg', '16deg', '-16deg'] });
  const lift = t.interpolate({ inputRange: [0, 0.5, 1], outputRange: [0, -size * 0.06, 0] });
  const coinUp = t.interpolate({ inputRange: [0, 0.5, 1], outputRange: [size * 0.02, -size * 0.1, size * 0.02] });
  const shadow = t.interpolate({ inputRange: [0, 0.5, 1], outputRange: [1, 0.82, 1] });
  const box = { width: size, height: size };
  return (
    <View style={[box, { alignItems: 'center', justifyContent: 'center' }, style]}>
      <Animated.View style={{ position: 'absolute', bottom: 0, transform: [{ scaleX: shadow }] }}>
        <Svg width={size * 0.8} height={size * 0.2} viewBox="0 0 80 20">
          <Ellipse cx="40" cy="10" rx="34" ry="7" fill="#000" opacity="0.28" />
        </Svg>
      </Animated.View>
      <Animated.View style={[box, { transform: [{ perspective: 400 }, { translateY: lift }, { rotateY: turn }] }]}>
        <Animated.View style={[box, { position: 'absolute', transform: [{ translateY: coinUp }] }]}>
          <Svg width={size} height={size} viewBox="0 0 100 100">
            <Defs>
              <LinearGradient id="wiCoin" x1="0" y1="0" x2="1" y2="1">
                <Stop offset="0" stopColor="#FDE68A" />
                <Stop offset="1" stopColor="#F59E0B" />
              </LinearGradient>
            </Defs>
            <Circle cx="48" cy="30" r="17" fill="url(#wiCoin)" />
            <Circle cx="48" cy="30" r="11" fill="none" stroke="#B45309" strokeOpacity="0.55" strokeWidth="2.5" />
          </Svg>
        </Animated.View>
        <Svg width={size} height={size} viewBox="0 0 100 100">
          <Defs>
            <LinearGradient id="wiBack" x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0" stopColor="#5B21B6" />
              <Stop offset="1" stopColor="#2E1065" />
            </LinearGradient>
            <LinearGradient id="wiFront" x1="0" y1="0" x2="1" y2="1">
              <Stop offset="0" stopColor="#C4B5FD" />
              <Stop offset="0.45" stopColor="#8B5CF6" />
              <Stop offset="1" stopColor="#5B21B6" />
            </LinearGradient>
            <LinearGradient id="wiClasp" x1="0" y1="0" x2="1" y2="1">
              <Stop offset="0" stopColor="#FDE68A" />
              <Stop offset="1" stopColor="#F59E0B" />
            </LinearGradient>
          </Defs>
          <Rect x="9" y="36" width="82" height="50" rx="14" fill="url(#wiBack)" />
          <Rect x="9" y="47" width="82" height="42" rx="14" fill="#3B0F8C" />
          <Rect x="9" y="42" width="82" height="42" rx="14" fill="url(#wiFront)" />
          <Path d="M20 48 Q50 40 80 48" stroke="#FFFFFF" strokeOpacity="0.4" strokeWidth="2.5" fill="none" strokeLinecap="round" />
          <Rect x="58" y="54" width="40" height="22" rx="11" fill="url(#wiClasp)" />
          <Circle cx="72" cy="65" r="4.5" fill="#4C1D95" />
        </Svg>
      </Animated.View>
    </View>
  );
}
