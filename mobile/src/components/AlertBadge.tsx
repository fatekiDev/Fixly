import { StyleSheet, Text } from "react-native";
import type { AlertStatus, AlertUrgency } from "@/types/alerts";
import { fontFamily, radii } from "@/constants/theme";
import { getAlertStatusLabel } from "@/features/alerts/AlertProvider";
import { useTheme, useThemedStyles, type ThemeColors } from "@/features/theme/ThemeProvider";

type AlertBadgeProps =
  | { kind: "urgency"; value: AlertUrgency }
  | { kind: "status"; value: AlertStatus };

export function AlertBadge({ kind, value }: AlertBadgeProps) {
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);
  const detail =
    kind === "urgency"
      ? getUrgencyStyle(value, colors)
      : { ...getStatusStyle(value, colors), label: getAlertStatusLabel(value) };

  return (
    <Text style={[styles.badge, { backgroundColor: detail.backgroundColor, color: detail.color }]}>
      {detail.label}
    </Text>
  );
}

function getUrgencyStyle(value: AlertUrgency, colors: ThemeColors) {
  const options = {
    low: { backgroundColor: colors.successBackground, color: colors.successText, label: "Urgencia baja" },
    medium: { backgroundColor: colors.warningBackground, color: colors.warningText, label: "Urgencia media" },
    high: { backgroundColor: colors.dangerBackground, color: colors.dangerText, label: "Urgencia alta" },
  };
  return options[value];
}

function getStatusStyle(value: AlertStatus, colors: ThemeColors) {
  const options: Record<AlertStatus, { backgroundColor: string; color: string }> = {
    new: { backgroundColor: colors.neutralBackground, color: colors.textSecondary },
    in_progress: { backgroundColor: colors.infoBackground, color: colors.primaryDark },
    awaiting_review: { backgroundColor: colors.warningBackground, color: colors.warningText },
    approved: { backgroundColor: colors.successBackground, color: colors.successText },
    declined: { backgroundColor: colors.dangerBackground, color: colors.dangerText },
  };
  return options[value];
}

function createStyles(_colors: ThemeColors) {
  return StyleSheet.create({
  badge: {
    overflow: "hidden",
    borderRadius: radii.pill,
    paddingHorizontal: 12,
    paddingVertical: 5,
    fontFamily: fontFamily.medium,
    fontSize: 13,
  },
  });
}
