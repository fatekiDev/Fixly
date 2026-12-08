import { useThemedStyles, type ThemeColors } from "@/features/theme/ThemeProvider";
import type { ReactNode } from "react";
import { StyleSheet, Text, View } from "react-native";
import { fontFamily, radii, spacing } from "@/constants/theme";

type InfoBannerProps = {
  title: string;
  children: ReactNode;
};

export function InfoBanner({ title, children }: InfoBannerProps) {
  const styles = useThemedStyles(createStyles);
  return (
    <View style={styles.container}>
      <Text style={styles.title}>{title}</Text>
      <Text style={styles.description}>{children}</Text>
    </View>
  );
}

function createStyles(colors: ThemeColors) {
  return StyleSheet.create({
  container: {
    gap: spacing.sm,
    borderRadius: radii.card,
    backgroundColor: colors.infoBackground,
    padding: spacing.md,
  },
  title: {
    color: colors.primaryDark,
    fontFamily: fontFamily.semiBold,
    fontSize: 16,
  },
  description: {
    color: colors.textSecondary,
    fontFamily: fontFamily.regular,
    fontSize: 16,
    lineHeight: 24,
  },
});
}
