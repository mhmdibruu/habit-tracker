import { useEffect, useState } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, {
  cancelAnimation,
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';

type Props = {
  /** Final fill level as a fraction of the screen height. */
  to?: number;
  front?: string;
  back?: string;
};

const BUMPS = 7;
const BUBBLES = 16;
const TWO_PI = Math.PI * 2;

/**
 * Full-screen liquid that rises from the bottom, sloshes (tilts back and forth, settling),
 * and keeps a gentle wave on its surface with bubbles drifting up through it.
 */
export function LiquidFill({ to = 0.88, front = '#DDE8AE', back = '#C2D388' }: Props) {
  const { width: W, height: H } = useWindowDimensions();
  const reduceMotion = useReducedMotion();
  const level = useSharedValue(0);
  const tilt = useSharedValue(0);
  const phase = useSharedValue(0);
  const amp = useSharedValue(reduceMotion ? 3 : 16);

  useEffect(() => {
    const target = H * to;
    if (reduceMotion) {
      level.set(target);
      return;
    }
    // Rise with a small overshoot, then settle.
    level.set(
      withSequence(
        withTiming(target + H * 0.05, { duration: 1300, easing: Easing.out(Easing.cubic) }),
        withTiming(target, { duration: 700, easing: Easing.inOut(Easing.sin) }),
      ),
    );
    // Slosh: decreasing tilts either way.
    const swing = (deg: number, ms = 360) => withTiming(deg, { duration: ms, easing: Easing.inOut(Easing.sin) });
    tilt.set(withDelay(250, withSequence(swing(4.5), swing(-3.5), swing(2.4), swing(-1.4), swing(0.6), swing(0, 500))));
    phase.set(withRepeat(withTiming(TWO_PI, { duration: 2600, easing: Easing.linear }), -1, false));
    amp.set(withDelay(1300, withTiming(5, { duration: 1600, easing: Easing.out(Easing.quad) })));
    return () => {
      cancelAnimation(level);
      cancelAnimation(tilt);
      cancelAnimation(phase);
      cancelAnimation(amp);
    };
  }, [H, to, reduceMotion, level, tilt, phase, amp]);

  // The body is wider than the screen and runs past the bottom so tilting never shows an edge.
  const bodyW = W * 1.6;
  const extra = H * 0.3;
  // The back layer rides slightly higher than the front for depth.
  const backStyle = useAnimatedStyle(() => ({
    height: Math.max(level.get() + extra + 14, 0),
    transform: [{ rotate: `${tilt.get() * 1.15}deg` }],
  }));
  const frontStyle = useAnimatedStyle(() => ({
    height: Math.max(level.get() + extra, 0),
    transform: [{ rotate: `${tilt.get()}deg` }],
  }));

  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      <Animated.View style={[styles.body, { width: bodyW, left: -W * 0.3, bottom: -extra, backgroundColor: back }, backStyle]}>
        <Surface width={bodyW} color={back} phase={phase} amp={amp} offset={1.7} />
      </Animated.View>
      <Animated.View style={[styles.body, { width: bodyW, left: -W * 0.3, bottom: -extra, backgroundColor: front }, frontStyle]}>
        <Surface width={bodyW} color={front} phase={phase} amp={amp} offset={0} />
        {!reduceMotion && <Bubbles width={W} height={H} left={W * 0.3} extra={extra} />}
      </Animated.View>
    </View>
  );
}

/** A scalloped wave: overlapping circle caps bobbing out of phase along the liquid's top edge. */
function Surface({
  width,
  color,
  phase,
  amp,
  offset,
}: {
  width: number;
  color: string;
  phase: SharedValue<number>;
  amp: SharedValue<number>;
  offset: number;
}) {
  const d = (width / BUMPS) * 1.9;
  return (
    <>
      {Array.from({ length: BUMPS + 1 }, (_, i) => (
        <Bump key={i} i={i} d={d} x={(i * width) / BUMPS - d / 2} color={color} phase={phase} amp={amp} offset={offset} />
      ))}
    </>
  );
}

function Bump({
  i,
  d,
  x,
  color,
  phase,
  amp,
  offset,
}: {
  i: number;
  d: number;
  x: number;
  color: string;
  phase: SharedValue<number>;
  amp: SharedValue<number>;
  offset: number;
}) {
  const style = useAnimatedStyle(() => ({
    transform: [{ translateY: Math.sin(phase.get() + i * 1.15 + offset) * amp.get() }],
  }));
  return (
    <Animated.View
      style={[styles.bump, { width: d, height: d, borderRadius: d / 2, left: x, top: -d * 0.12, backgroundColor: color }, style]}
    />
  );
}

function Bubbles({ width, height, left, extra }: { width: number; height: number; left: number; extra: number }) {
  const [bubbles] = useState(() =>
    Array.from({ length: BUBBLES }, () => ({
      x: left + Math.random() * width,
      size: 4 + Math.random() * 9,
      delay: 900 + Math.random() * 2500,
      duration: 3200 + Math.random() * 2600,
      drift: (Math.random() - 0.5) * 30,
    })),
  );
  return (
    <>
      {bubbles.map((b, i) => (
        <Bubble key={i} {...b} rise={height * 0.8} bottom={extra} />
      ))}
    </>
  );
}

function Bubble({
  x,
  size,
  delay,
  duration,
  drift,
  rise,
  bottom,
}: {
  x: number;
  size: number;
  delay: number;
  duration: number;
  drift: number;
  rise: number;
  bottom: number;
}) {
  const t = useSharedValue(0);
  useEffect(() => {
    t.set(withDelay(delay, withRepeat(withTiming(1, { duration, easing: Easing.in(Easing.quad) }), -1, false)));
    return () => cancelAnimation(t);
  }, [t, delay, duration]);
  const style = useAnimatedStyle(() => ({
    opacity: t.get() === 0 ? 0 : 0.55 * (1 - t.get()),
    transform: [{ translateY: -t.get() * rise }, { translateX: Math.sin(t.get() * 6) * drift }],
  }));
  return (
    <Animated.View
      style={[styles.bubble, { left: x, bottom: bottom + 20, width: size, height: size, borderRadius: size / 2 }, style]}
    />
  );
}

const styles = StyleSheet.create({
  body: { position: 'absolute' },
  bump: { position: 'absolute' },
  bubble: {
    position: 'absolute',
    backgroundColor: 'rgba(255,255,255,0.7)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.9)',
  },
});
