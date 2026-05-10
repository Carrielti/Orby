import { useEffect, useRef } from "react";
import { Animated, StyleSheet, Text } from "react-native";

type ToastType = "success" | "error" | "info" | "expense";

type ToastMessageProps = {
  visible: boolean;
  message: string;
  type?: ToastType;
  onHide: () => void;
};

export default function ToastMessage({
  visible,
  message,
  type = "info",
  onHide,
}: ToastMessageProps) {
  const opacity = useRef(new Animated.Value(0)).current;
  const translateY = useRef(new Animated.Value(-20)).current;

  useEffect(() => {
    if (visible) {
      Animated.parallel([
        Animated.timing(opacity, {
          toValue: 1,
          duration: 250,
          useNativeDriver: true,
        }),
        Animated.timing(translateY, {
          toValue: 0,
          duration: 250,
          useNativeDriver: true,
        }),
      ]).start();

      const timer = setTimeout(() => {
        Animated.parallel([
          Animated.timing(opacity, {
            toValue: 0,
            duration: 250,
            useNativeDriver: true,
          }),
          Animated.timing(translateY, {
            toValue: -20,
            duration: 250,
            useNativeDriver: true,
          }),
        ]).start(() => {
          onHide();
        });
      }, 2500);

      return () => clearTimeout(timer);
    }
  }, [visible]);

  if (!visible) {
    return null;
  }

  return (
    <Animated.View
      style={[
        styles.toast,
        type === "success" && styles.success,
        type === "error" && styles.error,
        type === "info" && styles.info,
        type === "expense" && styles.expense,
        {
          opacity,
          transform: [{ translateY }],
        },
      ]}
    >
      <Text style={styles.text}>{message}</Text>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  toast: {
    position: "absolute",
    top: 55,
    left: 20,
    right: 20,
    zIndex: 999,
    elevation: 999,
    paddingVertical: 14,
    paddingHorizontal: 16,
    borderRadius: 16,
    borderWidth: 1,
  },

  success: {
    backgroundColor: "#052E16",
    borderColor: "#22C55E",
  },

  error: {
    backgroundColor: "#450A0A",
    borderColor: "#EF4444",
  },

  expense: {
    backgroundColor: "#7F1D1D",
    borderColor: "#EF4444",
  },

  info: {
    backgroundColor: "#082F49",
    borderColor: "#38BDF8",
  },

  text: {
    color: "#FFFFFF",
    fontSize: 15,
    fontWeight: "bold",
    textAlign: "center",
  },
});