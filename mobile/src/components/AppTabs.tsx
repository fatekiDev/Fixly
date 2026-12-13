import { Fragment } from "react";
import { useThemedStyles, useTheme, type ThemeColors } from "@/features/theme/ThemeProvider";
import { useRouter, type Href } from "expo-router";
import { SymbolView } from "expo-symbols";
import * as Haptics from "expo-haptics";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { fontFamily, spacing } from "@/constants/theme";

const tabSymbols = {
  Alertas: { ios: "bell", android: "notifications", web: "notifications" },
  Nueva: { ios: "plus", android: "add", web: "add" },
  Perfil: {
    ios: "person.crop.circle",
    android: "account_circle",
    web: "account_circle",
  },
  Progreso: {
    ios: "chart.bar.xaxis",
    android: "trending_up",
    web: "trending_up",
  },
  Bandeja: { ios: "tray.full", android: "inbox", web: "inbox" },
  "Bitácora": { ios: "book.closed", android: "history", web: "history" },
  "Moderación": {
    ios: "checkmark.shield",
    android: "verified_user",
    web: "verified_user",
  },
  Usuarios: { ios: "person.2", android: "group", web: "group" },
  Destacados: { ios: "medal", android: "emoji_events", web: "emoji_events" },
} as const;

export type AppTab = {
  href: Href;
  label: keyof typeof tabSymbols;
};

type AppTabsProps = {
  active: string;
  tabs: AppTab[];
};

export function AppTabs({ active, tabs }: AppTabsProps) {
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);
  const router = useRouter();
  const hasCreateTab = tabs.some((tab) => tab.label === "Nueva");
  const hasMemberLeaderboard =
    hasCreateTab && tabs.some((tab) => tab.label === "Destacados");
  const hasMemberProgress =
    hasCreateTab && tabs.some((tab) => tab.label === "Progreso");

  const handleTabPress = (href: Href) => {
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    router.replace(href);
  };

  return (
    <View style={[styles.container, hasCreateTab && styles.memberContainer]}>
      {tabs.map((tab) => {
        const selected = tab.label === active;
        const isCreateTab = tab.label === "Nueva";
        if (isCreateTab) {
          return (
            <Fragment key={tab.href.toString()}>
              <View style={[styles.tab, styles.memberTab, styles.createSlot]}>
                <Pressable
                  accessibilityRole="tab"
                  accessibilityLabel="Crear nueva alerta"
                  accessibilityState={{ selected }}
                  onPress={() => handleTabPress(tab.href)}
                  style={({ pressed }) => [
                    styles.createButton,
                    pressed && styles.createButtonPressed,
                  ]}
                >
                  <View style={styles.createButtonCore}>
                    <SymbolView
                      name={tabSymbols.Nueva}
                      size={28}
                      tintColor={colors.primaryText}
                    />
                  </View>
                </Pressable>
                <Text style={styles.createLabel}>Nueva</Text>
              </View>
              {hasMemberLeaderboard && !hasMemberProgress ? (
                <View
                  key="member-tab-spacer"
                  style={[styles.tab, styles.memberTab]}
                />
              ) : null}
            </Fragment>
          );
        }

        const symbol = tabSymbols[tab.label];
        return (
          <Pressable
            accessibilityRole="tab"
            accessibilityLabel={tab.label}
            accessibilityState={{ selected }}
            key={tab.href.toString()}
            onPress={() => handleTabPress(tab.href)}
            style={[
              styles.tab,
              hasCreateTab && styles.memberTab,
            ]}
          >
            {hasCreateTab ? (
              <View
                style={[
                  styles.iconBadge,
                  selected && styles.iconBadgeSelected,
                ]}
              >
                <SymbolView
                  name={symbol}
                  size={20}
                  tintColor={selected ? colors.primary : colors.textSecondary}
                />
              </View>
            ) : (
              <SymbolView
                name={symbol}
                size={22}
                tintColor={selected ? colors.primary : colors.textSecondary}
              />
            )}
            <Text
              style={[
                styles.label,
                hasMemberLeaderboard &&
                  tab.label === "Destacados" &&
                  styles.memberLeaderboardLabel,
                hasMemberProgress &&
                  tab.label === "Progreso" &&
                  styles.memberProgressLabel,
                selected && styles.labelSelected,
              ]}
            >
              {tab.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

function createStyles(colors: ThemeColors) {
  return StyleSheet.create({
  container: {
    flexDirection: "row",
    justifyContent: "space-around",
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.border,
    backgroundColor: colors.surface,
    paddingTop: spacing.sm,
    paddingBottom: spacing.xs,
  },
  memberContainer: {
    position: "relative",
    overflow: "visible",
    minHeight: 82,
    marginHorizontal: spacing.md,
    marginBottom: spacing.md,
    borderTopWidth: 0,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 30,
    backgroundColor: colors.surface,
    paddingHorizontal: 6,
    paddingTop: 5,
    paddingBottom: 5,
    shadowColor: colors.primaryDark,
    shadowOffset: { width: 0, height: 7 },
    shadowOpacity: 0.16,
    shadowRadius: 16,
    elevation: 9,
  },
  tab: {
    flex: 1,
    minHeight: 48,
    alignItems: "center",
    justifyContent: "center",
    gap: spacing.xs,
    paddingVertical: spacing.xs,
  },
  memberTab: {
    minHeight: 64,
    justifyContent: "center",
  },
  memberLeaderboardLabel: {
    fontSize: 10,
  },
  memberProgressLabel: {
    fontSize: 10,
  },
  iconBadge: {
    width: 34,
    height: 34,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: "transparent",
    borderRadius: 17,
  },
  iconBadgeSelected: {
    borderColor: colors.border,
    backgroundColor: colors.infoBackground,
  },
  createSlot: {
    position: "relative",
    justifyContent: "flex-end",
    paddingBottom: 1,
  },
  createLabel: {
    color: colors.primaryDark,
    fontFamily: fontFamily.semiBold,
    fontSize: 12,
    letterSpacing: 0.15,
  },
  createButton: {
    position: "absolute",
    top: -28,
    left: "50%",
    transform: [{ translateX: -35 }],
    width: 70,
    height: 70,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 2,
    borderColor: colors.primary,
    borderRadius: 35,
    backgroundColor: colors.primary,
    shadowColor: colors.primary,
    shadowOffset: { width: 0, height: 5 },
    shadowOpacity: 0.34,
    shadowRadius: 10,
    elevation: 10,
    zIndex: 1,
  },
  createButtonCore: {
    width: 54,
    height: 54,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: colors.primary,
    borderRadius: 27,
    backgroundColor: colors.primary,
  },
  createButtonPressed: {
    opacity: 0.82,
  },
  label: {
    color: colors.textSecondary,
    fontFamily: fontFamily.medium,
    fontSize: 13,
  },
  labelSelected: {
    color: colors.primary,
  },
});
}
