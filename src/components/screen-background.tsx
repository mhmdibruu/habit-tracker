import { LinearGradient } from 'expo-linear-gradient';
import { StyleSheet, View } from 'react-native';

import { useAppColors } from '@/lib/theme';

/** Limestone wall gradient with a soft leaf-shadow blob bleeding off the top-right corner. */
export function ScreenBackground() {
  const c = useAppColors();
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      <LinearGradient colors={[c.bgTop, c.bgBottom]} style={StyleSheet.absoluteFill} />
      <View style={[styles.blob, { backgroundColor: c.blob }]} />
      <View style={[styles.blobSmall, { backgroundColor: c.blob }]} />
    </View>
  );
}

const styles = StyleSheet.create({
  blob: {
    position: 'absolute',
    top: -150,
    right: -120,
    width: 320,
    height: 280,
    borderRadius: 160,
    opacity: 0.75,
    transform: [{ rotate: '-18deg' }],
  },
  blobSmall: {
    position: 'absolute',
    top: 60,
    right: -60,
    width: 140,
    height: 120,
    borderRadius: 70,
    opacity: 0.45,
  },
});
