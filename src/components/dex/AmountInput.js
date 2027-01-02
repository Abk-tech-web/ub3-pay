// An amount that opens the phone keyboard when tapped. What shows is plain text; the input sits unseen on top,
// so the figure keeps its size and is never hidden by the keyboard's own quirks.
import React, { useState, useEffect, useRef } from 'react';
import { Text, TextInput, Pressable, Keyboard, StyleSheet } from 'react-native';

export default function AmountInput({ show, raw, decimal = true, onType, onStart, reveal, auto, style, accent }) {
  const box = useRef(null);
  const input = useRef(null);
  const [on, setOn] = useState(false);
  useEffect(() => {
    const hide = Keyboard.addListener('keyboardDidHide', () => { if (input.current) input.current.blur(); });
    const up = Keyboard.addListener('keyboardDidShow', () => { if (input.current && input.current.isFocused() && reveal) reveal(box.current); });
    const t = auto ? setTimeout(() => { if (input.current) input.current.focus(); }, 450) : null;
    return () => { hide.remove(); up.remove(); if (t) clearTimeout(t); };
  }, []);
  return (
    <Pressable ref={box} collapsable={false} onPress={() => input.current && input.current.focus()} style={{ flex: 1, minHeight: 46, justifyContent: 'center', borderBottomWidth: 2, borderBottomColor: on ? accent : 'transparent' }}>
      <Text style={style} numberOfLines={1} adjustsFontSizeToFit>{show}</Text>
      <TextInput
        ref={input}
        value={raw}
        selection={{ start: raw.length, end: raw.length }}
        onChangeText={onType}
        onFocus={() => { setOn(true); if (onStart) onStart(); if (reveal) reveal(box.current); }}
        onBlur={() => setOn(false)}
        keyboardType={decimal ? 'decimal-pad' : 'number-pad'}
        returnKeyType="done"
        caretHidden
        style={[StyleSheet.absoluteFill, { opacity: 0 }]}
      />
    </Pressable>
  );
}
