import * as Haptics from 'expo-haptics';
import { LinearGradient } from 'expo-linear-gradient';
import { useEffect, useRef, useState } from 'react';
import { StyleSheet, Text, View, type GestureResponderEvent } from 'react-native';
import Animated, {
  Easing,
  FadeIn,
  FadeOut,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withTiming,
} from 'react-native-reanimated';

import type { Bucket } from '@/lib/stats';
import type { AppColors } from '@/lib/theme';

const CHART_HEIGHT = 190;
const TIP_W = 150;
const GAP = 6;

const pct = (done: number, possible: number) =>
  possible > 0 ? `${Math.round((done / possible) * 100)}%` : '–';

type Props = {
  buckets: Bucket[];
  color: string;
  showValues: boolean;
  selected: number | null;
  onSelect: (i: number | null) => void;
  colors: AppColors;
};

/**
 * Tall capsules that fill to each bucket's completion rate. Tap a bar, or press and drag across
 * the chart to scrub; a tooltip follows the finger. A dashed line marks the period average.
 */
export function CapsuleChart({ buckets, color, showValues, selected, onSelect, colors: c }: Props) {
  const [width, setWidth] = useState(0);
  const moved = useRef(false);
  const startedOn = useRef<number | null>(null);
  const n = buckets.length;

  const rates = buckets.filter((b) => !b.future && b.possible > 0).map((b) => b.done / b.possible);
  const avg = rates.length ? rates.reduce((s, r) => s + r, 0) / rates.length : null;

  function indexAt(x: number) {
    if (!width) return null;
    return Math.min(n - 1, Math.max(0, Math.floor(x / (width / n))));
  }

  function pick(e: GestureResponderEvent) {
    const i = indexAt(e.nativeEvent.locationX);
    if (i !== null && i !== selected) {
      Haptics.selectionAsync();
      onSelect(i);
    }
    return i;
  }

  // Tooltip slides between bars instead of jumping.
  const tipX = useSharedValue(0);
  useEffect(() => {
    if (selected === null || !width) return;
    const center = (selected + 0.5) * (width / n);
    const left = Math.min(Math.max(center - TIP_W / 2, 0), width - TIP_W);
    tipX.set(withTiming(left, { duration: 160, easing: Easing.out(Easing.cubic) }));
  }, [selected, width, n, tipX]);
  const tipStyle = useAnimatedStyle(() => ({ transform: [{ translateX: tipX.get() }] }));
  const caretX = selected !== null && width ? (selected + 0.5) * (width / n) - 6 : 0;

  const sel = selected !== null ? buckets[selected] : null;

  return (
    <View style={styles.chart}>
      {/* Tooltip lane */}
      <View style={styles.tipLane}>
        {sel ? (
          <Animated.View entering={FadeIn.duration(150)} exiting={FadeOut.duration(120)} style={[styles.tip, { backgroundColor: c.ink }, tipStyle]}>
            <Text style={styles.tipTitle} numberOfLines={1}>
              {sel.title}
            </Text>
            <Text style={styles.tipBody}>
              {sel.future ? 'Upcoming' : `${sel.done} of ${sel.possible} done · ${pct(sel.done, sel.possible)}`}
            </Text>
          </Animated.View>
        ) : (
          <Text style={[styles.hint, { color: c.textMuted }]}>Tap or drag across the bars</Text>
        )}
        {sel && <View style={[styles.caret, { borderTopColor: c.ink, left: caretX }]} />}
      </View>

      {/* Plot: one responder over everything so locationX is always relative to the plot */}
      <View
        onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
        onStartShouldSetResponder={() => true}
        onMoveShouldSetResponder={() => true}
        onResponderTerminationRequest={() => false}
        onResponderGrant={(e) => {
          moved.current = false;
          startedOn.current = selected;
          pick(e);
        }}
        onResponderMove={(e) => {
          moved.current = true;
          pick(e);
        }}
        onResponderRelease={(e) => {
          // A plain tap on the already-selected bar clears the selection.
          if (!moved.current && indexAt(e.nativeEvent.locationX) === startedOn.current) onSelect(null);
        }}
        accessibilityHint="Tap or drag to see each bar's details"
        style={[styles.plot, { height: CHART_HEIGHT }]}>
        <View style={styles.bars} pointerEvents="none">
          {buckets.map((b, i) => (
            <Bar
              key={i}
              index={i}
              bucket={b}
              color={color}
              showValue={showValues}
              dim={selected !== null && selected !== i}
              active={selected === i}
              colors={c}
            />
          ))}
        </View>

        {avg !== null && (
          <View pointerEvents="none" style={[styles.avgLine, { bottom: avg * CHART_HEIGHT }]}>
            <View style={styles.dashes}>
              {Array.from({ length: 40 }, (_, i) => (
                <View key={i} style={[styles.dash, { backgroundColor: c.text }]} />
              ))}
            </View>
            <View style={[styles.avgPill, { backgroundColor: c.card, borderColor: c.text }]}>
              <Text style={[styles.avgText, { color: c.text }]}>avg {Math.round(avg * 100)}%</Text>
            </View>
          </View>
        )}
      </View>

      <View style={styles.labels}>
        {buckets.map((b, i) => (
          <Text
            key={i}
            style={[
              styles.label,
              { color: selected === i ? c.text : c.textMuted, fontWeight: selected === i ? '800' : '500' },
            ]}>
            {b.label}
          </Text>
        ))}
      </View>
    </View>
  );
}

function Bar({
  index,
  bucket: b,
  color,
  showValue,
  dim,
  active,
  colors: c,
}: {
  index: number;
  bucket: Bucket;
  color: string;
  showValue: boolean;
  dim: boolean;
  active: boolean;
  colors: AppColors;
}) {
  const rate = b.possible > 0 ? b.done / b.possible : 0;
  const target = b.future || rate === 0 ? 0 : Math.max(rate * CHART_HEIGHT, 30);
  const h = useSharedValue(0);

  // Grow in, staggered left to right; morph smoothly when the data changes.
  useEffect(() => {
    h.set(withDelay(index * 40, withTiming(target, { duration: 550, easing: Easing.out(Easing.cubic) })));
  }, [target, index, h]);

  const fillStyle = useAnimatedStyle(() => ({ height: h.get() }));

  return (
    <View
      style={[
        styles.track,
        {
          backgroundColor: c.empty,
          borderColor: active ? c.text : 'transparent',
          opacity: b.future ? 0.45 : dim ? 0.4 : 1,
        },
      ]}>
      <Animated.View style={[styles.fill, fillStyle]}>
        <LinearGradient colors={[color + 'A6', color]} style={StyleSheet.absoluteFill} />
        {showValue && target >= 44 && <Text style={styles.fillText}>{Math.round(rate * 100)}</Text>}
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  chart: { marginTop: 10 },
  tipLane: { height: 58, justifyContent: 'center' },
  tip: {
    position: 'absolute',
    top: 0,
    left: 0,
    width: TIP_W,
    borderRadius: 14,
    paddingVertical: 7,
    paddingHorizontal: 10,
    alignItems: 'center',
  },
  tipTitle: { color: '#F7F4EE', fontSize: 12, fontWeight: '800' },
  tipBody: { color: 'rgba(247,244,238,0.8)', fontSize: 12, fontWeight: '500', marginTop: 1 },
  caret: {
    position: 'absolute',
    top: 47,
    width: 0,
    height: 0,
    borderLeftWidth: 6,
    borderRightWidth: 6,
    borderTopWidth: 7,
    borderLeftColor: 'transparent',
    borderRightColor: 'transparent',
  },
  hint: { fontSize: 13, fontWeight: '500', textAlign: 'center' },
  plot: { justifyContent: 'flex-end' },
  bars: { flexDirection: 'row', alignItems: 'flex-end', gap: GAP, height: '100%' },
  track: {
    flex: 1,
    height: '100%',
    borderRadius: 999,
    justifyContent: 'flex-end',
    overflow: 'hidden',
    borderWidth: 1.5,
  },
  fill: { width: '100%', borderRadius: 999, overflow: 'hidden', alignItems: 'center', paddingTop: 10 },
  fillText: { color: '#F7F4EE', fontSize: 11, fontWeight: '800' },
  avgLine: { position: 'absolute', left: 0, right: 0, height: 0, justifyContent: 'center' },
  dashes: { flexDirection: 'row', justifyContent: 'space-between', overflow: 'hidden', opacity: 0.45 },
  dash: { width: 5, height: 1.5, borderRadius: 1 },
  avgPill: {
    position: 'absolute',
    right: 0,
    top: -20,
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 999,
    borderWidth: StyleSheet.hairlineWidth,
  },
  avgText: { fontSize: 10, fontWeight: '800' },
  labels: { flexDirection: 'row', gap: GAP, marginTop: 8 },
  label: { flex: 1, textAlign: 'center', fontSize: 11 },
});
