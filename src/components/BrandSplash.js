import React, { useEffect, useRef, useState } from 'react';
import { View, Image, Text, Animated, Easing, StyleSheet } from 'react-native';

const BG = '#0A0A0C';
const LETTERS = ['U', 'B', '3', ' ', 'P', 'a', 'y'];

// Opening screen: the logo is already on screen from the system splash, it lifts a little
// and "UB3 Pay" writes itself in underneath. About one second, and it never waits longer than
// the app needs: as soon as the app is ready it fades away.
export default function BrandSplash({ ready, onDone }) {
  const lift = useRef(new Animated.Value(0)).current;
  const letters = useRef(LETTERS.map(() => new Animated.Value(0))).current;
  const fade = useRef(new Animated.Value(1)).current;
  const [played, setPlayed] = useState(false);
  const [giveUp, setGiveUp] = useState(false);
  const closing = useRef(false);

  useEffect(() => {
    Animated.timing(lift, { toValue: 1, duration: 380, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start();
    Animated.stagger(55, letters.map((v) => Animated.timing(v, { toValue: 1, duration: 300, easing: Easing.out(Easing.cubic), useNativeDriver: true }))).start(() => setPlayed(true));
    const t = setTimeout(() => setGiveUp(true), 6000); // never get stuck here
    return () => clearTimeout(t);
  }, []);

  useEffect(() => {
    if (closing.current || !played || !(ready || giveUp)) return;
    closing.current = true;
    Animated.timing(fade, { toValue: 0, duration: 220, easing: Easing.out(Easing.quad), useNativeDriver: true }).start(() => onDone && onDone());
  }, [played, ready, giveUp]);

  const logoY = lift.interpolate({ inputRange: [0, 1], outputRange: [0, -26] });
  return (
    <Animated.View pointerEvents="auto" style={[StyleSheet.absoluteFill, styles.root, { opacity: fade }]}>
      <Animated.View style={{ transform: [{ translateY: logoY }] }}>
        <Image source={require('../../assets/icon.png')} style={styles.logo} resizeMode="cover" />
      </Animated.View>
      <View style={styles.word}>
        {LETTERS.map((ch, i) => (
          <Animated.Text
            key={i}
            style={[styles.letter, i > 3 && { color: '#A78BFA' }, {
              opacity: letters[i],
              transform: [{ translateY: letters[i].interpolate({ inputRange: [0, 1], outputRange: [14, 0] }) }],
            }]}
          >
            {ch === ' ' ? ' ' : ch}
          </Animated.Text>
        ))}
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  root: { backgroundColor: BG, alignItems: 'center', justifyContent: 'center', zIndex: 999, elevation: 999 },
  logo: { width: 112, height: 112, borderRadius: 32 },
  word: { position: 'absolute', flexDirection: 'row', top: '50%', marginTop: 52 },
  letter: { color: '#FFFFFF', fontSize: 30, fontWeight: '800', letterSpacing: 1.5 },
});
