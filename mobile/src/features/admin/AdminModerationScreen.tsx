import { useThemedStyles, type ThemeColors } from "@/features/theme/ThemeProvider";
import { useState } from "react";
import { Redirect, useRouter, type Href } from "expo-router";
import { FlatList, StyleSheet, Text, View } from "react-native";
import { AppScreen } from "@/components/AppScreen";
import { AppTabs, type AppTab } from "@/components/AppTabs";
import { ContentState } from "@/components/ContentState";
import { FilterPills } from "@/components/FilterPills";
import { IssueCard } from "@/components/IssueCard";
import { PrimaryButton } from "@/components/PrimaryButton";
import { ScreenTitle } from "@/components/ScreenTitle";
import { fontFamily, spacing } from "@/constants/theme";
import { useAlerts } from "@/features/alerts/AlertProvider";
import { useAuth } from "@/features/auth/AuthProvider";

type ModerationTab = "publications" | "closures";

const adminTabs: AppTab[] = [
  { href: "/admin", label: "Moderación" },
  { href: "/admin/users", label: "Usuarios" },
  { href: "/leaderboard" as Href, label: "Destacados" },
  { href: "/admin/profile", label: "Perfil" },
];

type AdminModerationScreenProps = {
  initialTab?: ModerationTab;
};

export function AdminModerationScreen({
  initialTab = "publications",
}: AdminModerationScreenProps) {
  const styles = useThemedStyles(createStyles);
  const router = useRouter();
  const { user } = useAuth();
  const { alerts, error, isLoading, moderateAlert } = useAlerts();
  const [selectedTab, setSelectedTab] = useState(initialTab);
  const [actionError, setActionError] = useState("");
  const [moderatingId, setModeratingId] = useState<string | null>(null);
  const publications = alerts.filter((alert) => alert.moderationStatus === "pending");
  const closures = alerts.filter((alert) => alert.status === "awaiting_review");
  const visibleAlerts = selectedTab === "publications" ? publications : closures;

  if (!user || user.role !== "admin") {
    return <Redirect href="/home" />;
  }

  const options = [
    { value: "publications" as const, label: `Publicaciones (${publications.length})` },
    { value: "closures" as const, label: `Cierres (${closures.length})` },
  ];

  const handleModerate = async (alertId: string, valid: boolean) => {
    if (moderatingId) return;
    setActionError("");
    setModeratingId(alertId);
    try {
      await moderateAlert(alertId, valid);
    } catch (moderationError) {
      setActionError(
        moderationError instanceof Error
          ? moderationError.message
          : "No pudimos revisar la publicación.",
      );
    } finally {
      setModeratingId(null);
    }
  };

  return (
    <AppScreen
      footer={<AppTabs active="Moderación" tabs={adminTabs} />}
      scrollable={false}
    >
      <FlatList
        data={visibleAlerts}
        keyExtractor={(alert) => alert.id}
        ListEmptyComponent={
          error
            ? undefined
            : isLoading
              ? <ContentState type="loading" title="Cargando revisiones" />
              : (
                <ContentState
                  type="empty"
                  title={
                    selectedTab === "publications"
                      ? "Todo revisado"
                      : "No hay cierres pendientes"
                  }
                  description={
                    selectedTab === "publications"
                      ? "Ya revisaste todas las publicaciones."
                      : "Los cierres que necesitan revisión aparecerán aquí."
                  }
                  icon={{
                    ios: "checkmark.seal",
                    android: "verified_user",
                    web: "verified_user",
                  }}
                />
              )
        }
        ListHeaderComponent={
          <View style={styles.listHeader}>
            <ScreenTitle
              title="Moderación"
              subtitle="Revisa publicaciones y cierres de casos"
            />
            <FilterPills
              onSelect={(value) => {
                setSelectedTab(value);
                router.replace(
                  value === "closures" ? "/admin/closures" : "/admin",
                );
              }}
              options={options}
              selected={selectedTab}
            />
            {actionError || error ? (
              <Text accessibilityRole="alert" style={styles.error}>
                {actionError || error}
              </Text>
            ) : null}
          </View>
        }
        renderItem={({ item }) =>
          selectedTab === "publications" ? (
            <IssueCard alert={item}>
              <View style={styles.actions}>
                <PrimaryButton
                  label="Declinar"
                  onPress={() => void handleModerate(item.id, false)}
                  variant="danger"
                  disabled={moderatingId !== null}
                  loading={moderatingId === item.id}
                />
                <PrimaryButton
                  label="Es válida"
                  onPress={() => void handleModerate(item.id, true)}
                  disabled={moderatingId !== null}
                  loading={moderatingId === item.id}
                />
              </View>
            </IssueCard>
          ) : (
            <IssueCard
              alert={item}
              onPress={() =>
                router.navigate({
                  pathname: "/admin/closure/[id]",
                  params: { id: item.id },
                })
              }
              showReporter
            />
          )
        }
        style={styles.list}
        contentContainerStyle={styles.listContent}
        showsVerticalScrollIndicator={false}
      />
    </AppScreen>
  );
}

function createStyles(colors: ThemeColors) {
  return StyleSheet.create({
  list: {
    flex: 1,
  },
  listContent: {
    flexGrow: 1,
    gap: spacing.md,
    paddingTop: spacing.xl,
    paddingBottom: spacing.lg,
  },
  listHeader: {
    gap: spacing.lg,
    marginBottom: spacing.sm,
  },
  actions: {
    flexDirection: "row",
    gap: spacing.sm,
  },
  error: {
    color: colors.dangerText,
    fontFamily: fontFamily.medium,
    fontSize: 16,
  },
});
}
