import { useEffect, useRef, useState } from "react";
import { Animated, PanResponder, Pressable, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useToast } from "../context/ToastContext";
import { radius, spacing, typography } from "../theme/theme";

const SLIDE_OFFSET = -72;
const ENTER_DURATION = 280;
const EXIT_DURATION = 220;
const SWIPE_DISMISS_THRESHOLD = -28;

export default function ToastBanner() {
  const insets = useSafeAreaInsets();
  const { toast, hideToast } = useToast();

  const [visible, setVisible] = useState(false);
  const opacity = useRef(new Animated.Value(0)).current;
  const translateY = useRef(new Animated.Value(SLIDE_OFFSET)).current;
  const panY = useRef(new Animated.Value(0)).current;
  const combinedY = useRef(Animated.add(translateY, panY)).current;

  const panResponder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => false,
      onMoveShouldSetPanResponder: (_, g) => Math.abs(g.dy) > 6 && g.dy < 0,
      onPanResponderMove: (_, g) => {
        if (g.dy < 0) panY.setValue(g.dy);
      },
      onPanResponderRelease: (_, g) => {
        if (g.dy < SWIPE_DISMISS_THRESHOLD) {
          hideToast();
        } else {
          Animated.spring(panY, {
            toValue: 0,
            useNativeDriver: true,
            tension: 140,
            friction: 12,
          }).start();
        }
      },
    })
  ).current;

  useEffect(() => {
    if (toast) {
      panY.setValue(0);
      translateY.setValue(SLIDE_OFFSET);
      setVisible(true);
      Animated.parallel([
        Animated.timing(opacity, {
          toValue: 1,
          duration: ENTER_DURATION,
          useNativeDriver: true,
        }),
        Animated.spring(translateY, {
          toValue: 0,
          useNativeDriver: true,
          tension: 120,
          friction: 11,
        }),
      ]).start();
    } else {
      Animated.parallel([
        Animated.timing(opacity, {
          toValue: 0,
          duration: EXIT_DURATION,
          useNativeDriver: true,
        }),
        Animated.timing(translateY, {
          toValue: SLIDE_OFFSET,
          duration: EXIT_DURATION,
          useNativeDriver: true,
        }),
      ]).start(({ finished }) => {
        if (finished) setVisible(false);
      });
    }
  }, [toast]);

  if (!visible) return null;

  const isError = toast?.type === "error";

  return (
    <View pointerEvents="box-none" style={[styles.wrap, { top: insets.top + spacing.sm }]}>
      <Animated.View
        style={{ opacity, transform: [{ translateY: combinedY }] }}
        {...panResponder.panHandlers}
      >
        <Pressable
          onPress={hideToast}
          style={[styles.banner, isError ? styles.bannerError : styles.bannerOk]}
          accessibilityRole="alert"
          accessibilityLiveRegion="assertive"
          accessibilityLabel={toast?.message}
        >
          <View style={styles.row}>
            <Text style={styles.icon} accessibilityElementsHidden>
              {isError ? "✕" : "✓"}
            </Text>
            <Text style={styles.text} numberOfLines={2}>
              {toast?.message}
            </Text>
          </View>
        </Pressable>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    position: "absolute",
    left: 0,
    right: 0,
    alignItems: "center",
    zIndex: 9999,
    elevation: 9999,
  },
  banner: {
    maxWidth: 320,
    paddingVertical: spacing.sm + 2,
    paddingHorizontal: spacing.lg,
    borderRadius: radius.full,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.2,
    shadowRadius: 12,
    elevation: 10,
  },
  bannerOk: {
    backgroundColor: "#1C1C1E",
  },
  bannerError: {
    backgroundColor: "#B91C1C",
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
  },
  icon: {
    color: "rgba(255,255,255,0.85)",
    fontSize: 12,
    fontWeight: "700",
    lineHeight: 18,
  },
  text: {
    ...typography.caption,
    color: "#fff",
    fontWeight: "600",
    flexShrink: 1,
    lineHeight: 18,
  },
});
