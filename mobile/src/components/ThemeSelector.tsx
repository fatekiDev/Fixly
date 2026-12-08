import { Alert, Pressable, StyleSheet, Text, View } from "react-native";
import { fontFamily, radii, spacing } from "@/constants/theme";
import {
  useTheme,
  useThemedStyles,
  type ThemeColors,
  type ThemePreference,
} from "@/features/theme/ThemeProvider";

const choices: { value: ThemePreference; label: string }[] = [
  { value: "light", label: "Claro" },
  { value: "dark", label: "Oscuro" },
  { value: "system", label: "Sistema" },
];

export function ThemeSelector() {
  const { preference, setPreference } = useTheme();
  const styles = useThemedStyles(createStyles);

  const selectPreference = (next: ThemePreference) => {
    void setPreference(next).catch((error: unknown) => {
      Alert.alert(
        "No pudimos guardar la apariencia",
        error instanceof Error ? error.message : "Inténtalo nuevamente.",
      );
    });
  };

  return (
    <View style={styles.container}>
      <View>
        <Text style={styles.title}>Apariencia</Text>
        <Text style={styles.subtitle}>Colores neón para Fixly</Text>
      </View>
      <View style={styles.options}>
        {choices.map((choice) => {
          const selected = preference === choice.value;
          return (
            <Pressable
              key={choice.value}
              accessibilityRole="button"
              accessibilityState={{ selected }}
              onPress={() => selectPreference(choice.value)}
              style={[styles.option, selected && styles.optionSelected]}
            >
              <Text
                style={[
                  styles.optionLabel,
                  selected && styles.optionLabelSelected,
                ]}
              >
                {choice.label}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

function createStyles(colors: ThemeColors) {
  return StyleSheet.create({
    container: {
      gap: spacing.sm,
      borderRadius: radii.card,
      backgroundColor: colors.surface,
      padding: spacing.md,
    },
    title: {
      color: colors.text,
      fontFamily: fontFamily.semiBold,
      fontSize: 16,
    },
    subtitle: {
      color: colors.textSecondary,
      fontFamily: fontFamily.regular,
      fontSize: 14,
    },
    options: {
      flexDirection: "row",
      gap: spacing.xs,
      borderRadius: radii.pill,
      backgroundColor: colors.neutralBackground,
      padding: spacing.xs,
    },
    option: {
      flex: 1,
      minHeight: 44,
      alignItems: "center",
      justifyContent: "center",
      borderRadius: radii.pill,
    },
    optionSelected: {
      backgroundColor: colors.primary,
    },
    optionLabel: {
      color: colors.textSecondary,
      fontFamily: fontFamily.medium,
      fontSize: 14,
    },
    optionLabelSelected: {
      color: colors.primaryText,
      fontFamily: fontFamily.semiBold,
    },
  });
}
