import { useEffect, useRef, useState } from 'react';
import { StyleSheet, View, type LayoutChangeEvent } from 'react-native';
import Animated, {
  cancelAnimation,
  Easing,
  useAnimatedProps,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';
import Svg, { Circle, Defs, LinearGradient, Path, Stop } from 'react-native-svg';

const AnimatedPath = Animated.createAnimatedComponent(Path);
const AnimatedCircle = Animated.createAnimatedComponent(Circle);

type Props = {
  progress: number;
  /** Liquid colour. */
  color: string;
  /** Empty tube colour. */
  track: string;
  height?: number;
};

const TWO_PI = Math.PI * 2;
const BUBBLES = [
  { y: 0.52, r: 1.6, speed: 1, offset: 0 },
  { y: 0.62, r: 2.2, speed: 0.7, offset: 0.35 },
  { y: 0.58, r: 1.3, speed: 1.3, offset: 0.7 },
  { y: 0.72, r: 1.5, speed: 0.85, offset: 0.15 },
];

/**
 * A glass tube with liquid drawn as a vector shape: the front edge ripples like a real
 * surface, thin currents flow through the liquid, and tiny bubbles drift along.
 * All motion stops when the OS asks for reduced motion; the level still eases.
 */
export function LiquidProgress({ progress, color, track, height = 18 }: Props) {
  const reduceMotion = useReducedMotion();
  const [w, setW] = useState(0);
  const level = useSharedValue(0);
  const phase = useSharedValue(0);
  const clock = useSharedValue(0);
  const p = Math.min(Math.max(progress, 0), 1);
  const H = height;

  // Surge: when the level rises the liquid overshoots, sloshes back and settles.
  const surge = useSharedValue(0);
  // Lean: the tip slowly rocks, top and bottom moving opposite ways.
  const lean = useSharedValue(0);
  const prevP = useRef(p);

  useEffect(() => {
    level.set(withTiming(p * w, { duration: 800, easing: Easing.out(Easing.cubic) }));
    const rose = p > prevP.current;
    prevP.current = p;
    if (rose && w > 0 && !reduceMotion) {
      const kick = Math.min(9, 4 + w * 0.02);
      const ease = Easing.inOut(Easing.sin);
      surge.set(
        withSequence(
          withDelay(450, withTiming(kick, { duration: 260, easing: Easing.out(Easing.quad) })),
          withTiming(-kick * 0.45, { duration: 320, easing: ease }),
          withTiming(kick * 0.2, { duration: 300, easing: ease }),
          withTiming(0, { duration: 320, easing: ease }),
        ),
      );
    }
  }, [p, w, level, surge, reduceMotion]);

  useEffect(() => {
    if (reduceMotion) return;
    phase.set(withRepeat(withTiming(TWO_PI, { duration: 1800, easing: Easing.linear }), -1, false));
    clock.set(withRepeat(withTiming(1, { duration: 5200, easing: Easing.linear }), -1, false));
    lean.set(
      withRepeat(
        withSequence(
          withTiming(1, { duration: 1300, easing: Easing.inOut(Easing.sin) }),
          withTiming(-1, { duration: 1300, easing: Easing.inOut(Easing.sin) }),
        ),
        -1,
        true,
      ),
    );
    return () => {
      cancelAnimation(phase);
      cancelAnimation(clock);
      cancelAnimation(lean);
    };
  }, [reduceMotion, phase, clock, lean]);

  // Liquid body. Gravity: the top surface sags down toward the tip and the front edge
  // slumps forward along the bottom of the tube; on top of that the tip bulges, rocks and ripples.
  const bodyProps = useAnimatedProps(() => {
    const x = level.get();
    if (x <= 0.5) return { d: 'M0 0' };
    const full = x >= w - 1;
    const amp = full ? 0 : Math.min(3.5, x / 6); // ripple size
    const bulge = full ? 0 : Math.min(3, x / 10); // convex front
    const slump = full ? 0 : Math.min(4, x / 8); // bottom runs ahead of the top
    const sag = full ? 0 : Math.min(H * 0.22, x / 7) * (1 + 0.15 * lean.get()); // top dips at the tip
    const tilt = full ? 0 : 2 * lean.get();
    const ph = phase.get();
    const sg = surge.get();
    const run = Math.min(H * 3.2, x * 0.6); // length of the sagging top surface

    // Front edge, from where the sagging top meets it (t = 0) down to the floor (t = 1).
    const steps = 14;
    const pts: string[] = [];
    let topX = x;
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const mid = Math.sin(t * Math.PI);
      const ripple = amp * (0.65 * Math.sin(ph + t * TWO_PI) + 0.35 * Math.sin(2 * ph - t * 3 * Math.PI + 1));
      const edge =
        x +
        slump * (t - 0.5) * 2 +
        bulge * mid +
        tilt * (0.5 - t) * 2 +
        ripple * (0.4 + 0.6 * t) +
        sg * (0.5 + 0.5 * t);
      const y = sag + (H - sag) * t;
      if (i === 0) topX = Math.max(edge, 0);
      pts.push(`L${Math.max(edge, 0)} ${y}`);
    }

    // Top surface: flat against the tube, then curving down into the tip.
    const flatEnd = Math.max(topX - run, 0);
    const d =
      `M0 0 L${flatEnd} 0 Q${flatEnd + run * 0.55} 0 ${topX} ${sag} ` + pts.join(' ') + ` L0 ${H} Z`;
    return { d };
  });

  // Two thin currents flowing left → right through the liquid.
  const currentA = useAnimatedProps(() => ({ d: currentPath(level.get(), H * 0.38, 7, phase.get()) }));
  const currentB = useAnimatedProps(() => ({ d: currentPath(level.get(), H * 0.66, 10, phase.get() * 0.7) }));

  return (
    <View
      onLayout={(e: LayoutChangeEvent) => setW(e.nativeEvent.layout.width)}
      style={[styles.tube, { height: H, borderRadius: H / 2, backgroundColor: track }]}
      accessibilityRole="progressbar"
      accessibilityValue={{ min: 0, max: 100, now: Math.round(p * 100) }}>
      {w > 0 && (
        <Svg width={w} height={H}>
          <Defs>
            <LinearGradient id="liquid" x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0" stopColor="#FFFFFF" stopOpacity="0.55" />
              <Stop offset="0.45" stopColor={color} stopOpacity="1" />
              <Stop offset="1" stopColor={color} stopOpacity="1" />
            </LinearGradient>
          </Defs>
          {/* Back layer sits a touch behind for depth */}
          <AnimatedPath animatedProps={bodyProps} fill={color} opacity={0.45} translateX={-3} />
          <AnimatedPath animatedProps={bodyProps} fill="url(#liquid)" />
          <AnimatedPath animatedProps={currentA} stroke="#FFFFFF" strokeOpacity={0.6} strokeWidth={1.2} fill="none" />
          <AnimatedPath animatedProps={currentB} stroke="#FFFFFF" strokeOpacity={0.3} strokeWidth={1} fill="none" />
          {!reduceMotion &&
            BUBBLES.map((b, i) => <Bubble key={i} {...b} H={H} level={level} clock={clock} />)}
        </Svg>
      )}
      {/* Glass highlight */}
      <View pointerEvents="none" style={[styles.sheen, { borderRadius: H / 2, height: H * 0.28 }]} />
    </View>
  );
}

/** A gentle sine line from the tube start to just behind the liquid edge. */
function currentPath(x: number, y0: number, waveLen: number, phase: number): string {
  'worklet';
  if (x < 12) return 'M0 0';
  let d = `M2 ${y0}`;
  for (let xx = 2; xx <= x - 4; xx += 4) {
    d += ` L${xx} ${y0 + Math.sin(xx / waveLen - phase) * 1.4}`;
  }
  return d;
}

function Bubble({
  y,
  r,
  speed,
  offset,
  H,
  level,
  clock,
}: {
  y: number;
  r: number;
  speed: number;
  offset: number;
  H: number;
  level: SharedValue<number>;
  clock: SharedValue<number>;
}) {
  const props = useAnimatedProps(() => {
    const x = level.get();
    const t = (clock.get() * speed + offset) % 1;
    const visible = x > 24;
    return {
      cx: 6 + t * Math.max(x - 14, 0),
      cy: H * y + Math.sin(t * TWO_PI * 2) * 1.2,
      opacity: visible ? Math.sin(t * Math.PI) * 0.8 : 0,
    };
  });
  return <AnimatedCircle animatedProps={props} r={r} fill="#FFFFFF" />;
}

const styles = StyleSheet.create({
  tube: {
    width: '100%',
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.4)',
  },
  sheen: {
    position: 'absolute',
    top: 2,
    left: 8,
    right: 8,
    backgroundColor: 'rgba(255,255,255,0.3)',
  },
});
