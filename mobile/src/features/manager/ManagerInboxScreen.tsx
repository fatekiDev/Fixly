import { useThemedStyles, type ThemeColors } from "@/features/theme/ThemeProvider";
import { useState } from "react";
import { Redirect, useRouter, type Href } from "expo-router";
import { Alert, FlatList, Pressable, StyleSheet, Text, View } from "react-native";
import { AppScreen } from "@/components/AppScreen";
import { AppTabs, type AppTab } from "@/components/AppTabs";
import { ContentState } from "@/components/ContentState";
import { FilterPills } from "@/components/FilterPills";
import { IssueCard } from "@/components/IssueCard";
import { ScreenTitle } from "@/components/ScreenTitle";
import { fontFamily, spacing } from "@/constants/theme";
import type { IssueAlert } from "@/types/alerts";
import { useAlerts } from "@/features/alerts/AlertProvider";
import { useAuth } from "@/features/auth/AuthProvider";

type InboxFilter = "new" | "in_progress" | "resolved";

const managerTabs: AppTab[] = [
  { href: "/manager", label: "Bandeja" },
  { href: "/manager/history", label: "Bitácora" },
  { href: "/leaderboard" as Href, label: "Destacados" },
  { href: "/manager/profile" as Href, label: "Perfil" },
];

export function ManagerInboxScreen() {
  const styles = useThemedStyles(createStyles);
  const router = useRouter();
  const { user, signOut } = useAuth();
  const { alerts, error, isLoading, refreshAlerts } = useAlerts();
  const [filter, setFilter] = useState<InboxFilter>("new");
  const [sortByUrgency, setSortByUrgency] = useState(true);

  if (!user || user.role !== "manager" || !user.area) {
    return <Redirect href="/home" />;
  }

  const assignedOrNew = alerts.filter(
    (alert) =>
      alert.area === user.area &&
      ((alert.status === "new" && alert.moderationStatus === "approved") ||
        alert.managerId === user.id),
  );
  const newAlerts = assignedOrNew.filter(
    (alert) => alert.status === "new" && alert.moderationStatus === "approved",
  );
  const inProgressAlerts = assignedOrNew.filter(
    (alert) => alert.status === "in_progress",
  );
  const resolvedAlerts = assignedOrNew.filter(
    (alert) =>
      alert.status === "awaiting_review" ||
      alert.status === "approved" ||
      alert.status === "declined",
  );
  const alertsByFilter: Record<InboxFilter, IssueAlert[]> = {
    new: newAlerts,
    in_progress: inProgressAlerts,
    resolved: resolvedAlerts,
  };
  const urgencyOrder = { high: 0, medium: 1, low: 2 };
  const visibleAlerts = [...alertsByFilter[filter]].sort((first, second) =>
    sortByUrgency
      ? urgencyOrder[first.urgency] - urgencyOrder[second.urgency]
      : second.createdAt - first.createdAt,
  );

  const options = [
    { value: "new" as const, label: `Nuevas (${newAlerts.length})` },
    { value: "in_progress" as const, label: `En atención (${inProgressAlerts.length})` },
    { value: "resolved" as const, label: "Resueltas" },
  ];

  const handleSignOut = async () => {
    try {
      await signOut();
      router.replace("/");
    } catch (error) {
      Alert.alert(
        "No pudimos cerrar sesión",
        error instanceof Error ? error.message : "Inténtalo nuevamente.",
      );
    }
  };

  return (
    <AppScreen
      footer={<AppTabs active="Bandeja" tabs={managerTabs} />}
      scrollable={false}
    >
      <FlatList
        data={visibleAlerts}
        keyExtractor={(alert) => alert.id}
        ListEmptyComponent={
          error
            ? undefined
            : isLoading
              ? <ContentState type="loading" title="Cargando alertas" />
              : (
                <ContentState
                  type="empty"
                  title="No hay casos en esta sección"
                  description="Las alertas nuevas aparecerán en tu bandeja."
                  icon={{ ios: "tray.full", android: "inbox", web: "inbox" }}
                />
              )
        }
        ListHeaderComponent={
          <View style={styles.listHeader}>
            <ScreenTitle
              title="Bandeja"
              subtitle={`Área: ${user.area} · ${newAlerts.length} alertas nuevas`}
              action={{
                label: "Cerrar sesión",
                onPress: handleSignOut,
                destructive: true,
              }}
            />
            <FilterPills options={options} onSelect={setFilter} selected={filter} />
            {error ? (
              <View style={styles.error}>
                <Text style={styles.emptyText}>{error}</Text>
                <Pressable
                  accessibilityRole="button"
                  onPress={() => void refreshAlerts()}
                  style={styles.retryButton}
                >
                  <Text style={styles.retry}>Intentar nuevamente</Text>
                </Pressable>
              </View>
            ) : null}
            <View style={styles.sortRow}>
              <Text style={styles.sortLabel}>Ordenar por</Text>
              <Pressable
                accessibilityRole="button"
                onPress={() => setSortByUrgency((current) => !current)}
                style={styles.sortButton}
              >
                <Text style={styles.sortValue}>
                  {sortByUrgency ? "Urgencia  ▾" : "Más recientes  ▾"}
                </Text>
              </Pressable>
            </View>
          </View>
        }
        renderItem={({ item }) => (
          <IssueCard
            alert={item}
            onPress={() =>
              router.navigate({
                pathname: "/manager/alert/[id]",
                params: { id: item.id },
              })
            }
            showReporter
          />
        )}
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
  sortRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  sortLabel: {
    color: colors.textSecondary,
    fontFamily: fontFamily.regular,
    fontSize: 14,
  },
  sortButton: {
    minHeight: 48,
    justifyContent: "center",
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 999,
    backgroundColor: colors.surface,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
  },
  sortValue: {
    color: colors.text,
    fontFamily: fontFamily.medium,
    fontSize: 14,
  },
  error: {
    gap: spacing.sm,
    borderRadius: 20,
    backgroundColor: colors.surface,
    padding: spacing.md,
  },
  retry: {
    color: colors.primary,
    fontFamily: fontFamily.semiBold,
    fontSize: 14,
  },
  retryButton: {
    alignSelf: "flex-start",
    minHeight: 48,
    justifyContent: "center",
  },
  emptyText: {
    color: colors.textSecondary,
    fontFamily: fontFamily.regular,
    fontSize: 16,
    textAlign: "center",
  },
});
}
