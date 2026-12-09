import { ActivityIndicator, StyleSheet, Text, View } from "react-native";
import { SymbolView, type SymbolViewProps } from "expo-symbols";
import { fontFamily, radii, spacing } from "@/constants/theme";
import { useTheme, useThemedStyles, type ThemeColors } from "@/features/theme/ThemeProvider";

type ContentStateProps =
  | {
      type: "loading";
      title: string;
      variant?: "alert" | "user";
    }
  | {
      type: "empty";
      title: string;
      description: string;
      icon: SymbolViewProps["name"];
    };

export function ContentState(props: ContentStateProps) {
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);

  if (props.type === "loading") {
    return (
      <View
        accessibilityLabel={props.title}
        accessibilityRole="progressbar"
        style={styles.loadingContainer}
      >
        <View style={styles.loadingHeader}>
          <ActivityIndicator color={colors.primary} size="large" />
          <Text style={styles.loadingTitle}>{props.title}</Text>
        </View>
        {[0, 1, 2].map((item) => (
          <View key={item} style={styles.skeletonCard}>
            <View
              style={[
                styles.skeletonPhoto,
                props.variant === "user" && styles.skeletonAvatar,
              ]}
            />
            <View style={styles.skeletonDetails}>
              <View style={[styles.skeletonLine, styles.skeletonTitle]} />
              <View style={[styles.skeletonLine, styles.skeletonSubtitle]} />
              {props.variant === "user" ? null : (
                <View style={styles.skeletonPills}>
                  <View style={[styles.skeletonLine, styles.skeletonPill]} />
                  <View style={[styles.skeletonLine, styles.skeletonPill]} />
                </View>
              )}
            </View>
          </View>
        ))}
      </View>
    );
  }

  return (
    <View accessibilityLiveRegion="polite" style={styles.emptyContainer}>
      <View style={styles.emptyIcon}>
        <SymbolView name={props.icon} size={32} tintColor={colors.primary} />
      </View>
      <Text style={styles.emptyTitle}>{props.title}</Text>
      <Text style={styles.emptyDescription}>{props.description}</Text>
    </View>
  );
}

function createStyles(colors: ThemeColors) {
  return StyleSheet.create({
    loadingContainer: {
      gap: spacing.md,
    },
    loadingHeader: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      gap: spacing.sm,
      paddingVertical: spacing.sm,
    },
    loadingTitle: {
      color: colors.textSecondary,
      fontFamily: fontFamily.medium,
      fontSize: 16,
    },
    skeletonCard: {
      flexDirection: "row",
      alignItems: "center",
      gap: spacing.md,
      borderRadius: radii.card,
      backgroundColor: colors.surface,
      padding: spacing.md,
    },
    skeletonPhoto: {
      width: 72,
      height: 72,
      borderRadius: 18,
      backgroundColor: colors.neutralBackground,
    },
    skeletonAvatar: {
      width: 48,
      height: 48,
      borderRadius: 24,
    },
    skeletonDetails: {
      flex: 1,
      gap: spacing.sm,
    },
    skeletonLine: {
      height: 12,
      borderRadius: radii.pill,
      backgroundColor: colors.neutralBackground,
    },
    skeletonTitle: {
      width: "82%",
      height: 16,
    },
    skeletonSubtitle: {
      width: "58%",
    },
    skeletonPills: {
      flexDirection: "row",
      gap: spacing.xs,
    },
    skeletonPill: {
      width: 54,
      height: 20,
    },
    emptyContainer: {
      alignItems: "center",
      gap: spacing.sm,
      borderRadius: radii.card,
      backgroundColor: colors.surface,
      padding: spacing.xl,
    },
    emptyIcon: {
      width: 64,
      height: 64,
      alignItems: "center",
      justifyContent: "center",
      borderRadius: 32,
      backgroundColor: colors.infoBackground,
      marginBottom: spacing.xs,
    },
    emptyTitle: {
      color: colors.text,
      fontFamily: fontFamily.semiBold,
      fontSize: 17,
      textAlign: "center",
    },
    emptyDescription: {
      color: colors.textSecondary,
      fontFamily: fontFamily.regular,
      fontSize: 16,
      lineHeight: 24,
      textAlign: "center",
    },
  });
}
