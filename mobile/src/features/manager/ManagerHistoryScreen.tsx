import { useThemedStyles, type ThemeColors } from "@/features/theme/ThemeProvider";
import { useEffect, useState } from "react";
import { Redirect, useRouter, type Href } from "expo-router";
import { Alert, FlatList, Pressable, StyleSheet, Text, View } from "react-native";
import { AlertBadge } from "@/components/AlertBadge";
import { AppScreen } from "@/components/AppScreen";
import { AppTabs, type AppTab } from "@/components/AppTabs";
import { ContentState } from "@/components/ContentState";
import { ScreenTitle } from "@/components/ScreenTitle";
import { ThemeSelector } from "@/components/ThemeSelector";
import { fontFamily, radii, spacing } from "@/constants/theme";
import { useAlerts } from "@/features/alerts/AlertProvider";
import { apiRequest } from "@/features/api/apiClient";
import { useAuth } from "@/features/auth/AuthProvider";

// Respuesta de GET /api/alerts/stats/manager (agregación $match + $group en MongoDB).
type ManagerStats = {
  resolved: number;
  approved: number;
  averageDays: number | null;
};

const managerTabs: AppTab[] = [
  { href: "/manager", label: "Bandeja" },
  { href: "/manager/history", label: "Bitácora" },
  { href: "/leaderboard" as Href, label: "Destacados" },
  { href: "/manager/profile" as Href, label: "Perfil" },
];

export function ManagerHistoryScreen() {
  const styles = useThemedStyles(createStyles);
  const router = useRouter();
  const { user, signOut } = useAuth();
  const { alerts, error, isLoading, refreshAlerts } = useAlerts();
  const [stats, setStats] = useState<ManagerStats | null>(null);

  // Se recalcula cada vez que cambian las alertas (por ejemplo, al resolver una).
  useEffect(() => {
    if (user?.role !== "manager") return;
    let active = true;
    apiRequest<ManagerStats>("/api/alerts/stats/manager")
      .then((result) => {
        if (active) setStats(result);
      })
      .catch(() => {
        if (active) setStats(null);
      });
    return () => {
      active = false;
    };
  }, [alerts, user?.role]);

  if (!user || user.role !== "manager") {
    return <Redirect href="/home" />;
  }

  const recentCases = alerts.filter(
    (alert) =>
      alert.managerId === user.id &&
      (alert.status === "awaiting_review" ||
        alert.status === "approved" ||
        alert.status === "declined"),
  );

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
      footer={<AppTabs active="Bitácora" tabs={managerTabs} />}
      scrollable={false}
    >
      <FlatList
        data={recentCases}
        keyExtractor={(alert) => alert.id}
        ListEmptyComponent={
          error
            ? undefined
            : isLoading
              ? <ContentState type="loading" title="Cargando tu bitácora" />
              : (
                <ContentState
                  type="empty"
                  title="Tu bitácora está vacía"
                  description="Los casos que resuelvas aparecerán aquí."
                  icon={{ ios: "book.closed", android: "history", web: "history" }}
                />
              )
        }
        ListHeaderComponent={
          <View style={styles.listHeader}>
            <ScreenTitle
              title="Bitácora"
              subtitle="Tu historial de trabajo"
              action={{
                label: "Cerrar sesión",
                onPress: handleSignOut,
                destructive: true,
              }}
            />
            <ThemeSelector />
            {error ? (
              <View style={styles.error}>
                <Text accessibilityRole="alert" style={styles.emptyText}>
                  {error}
                </Text>
                <Pressable
                  accessibilityRole="button"
                  onPress={() => void refreshAlerts()}
                  style={styles.retryButton}
                >
                  <Text style={styles.retry}>Intentar nuevamente</Text>
                </Pressable>
              </View>
            ) : null}
            <View style={styles.stats}>
              <Stat value={stats ? String(stats.resolved) : "–"} label="Resueltos" />
              <Stat
                value={
                  stats?.averageDays != null
                    ? `${stats.averageDays.toLocaleString("es-CL")} d`
                    : "–"
                }
                label="Tiempo prom."
              />
              <Stat value={stats ? String(stats.approved) : "–"} label="Aprobados" />
            </View>
            <Text style={styles.sectionTitle}>Casos recientes</Text>
          </View>
        }
        renderItem={({ item: alert }) => (
          <View style={styles.caseCard}>
            <View style={styles.caseText}>
              <Text numberOfLines={1} style={styles.caseTitle}>
                {alert.title}
              </Text>
              <Text style={styles.caseDate}>{dateLabel(alert.createdAt)}</Text>
            </View>
            <AlertBadge
              kind="status"
              value={alert.status === "awaiting_review" ? "awaiting_review" : alert.status}
            />
          </View>
        )}
        style={styles.list}
        contentContainerStyle={styles.listContent}
        showsVerticalScrollIndicator={false}
      />
    </AppScreen>
  );
}

function Stat({ value, label }: { value: string; label: string }) {
  const styles = useThemedStyles(createStyles);
  return (
    <View style={styles.stat}>
      <Text style={styles.statValue}>{value}</Text>
      <Text style={styles.statLabel}>{label}</Text>
    </View>
  );
}

function dateLabel(timestamp: number) {
  const days = Math.floor((Date.now() - timestamp) / (24 * 60 * 60 * 1000));
  return days === 0 ? "Hoy" : days === 1 ? "Ayer" : `Hace ${days} días`;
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
  stats: {
    flexDirection: "row",
    gap: spacing.sm,
  },
  stat: {
    flex: 1,
    gap: spacing.xs,
    borderRadius: radii.card,
    backgroundColor: colors.surface,
    padding: spacing.md,
  },
  statValue: {
    color: colors.primary,
    fontFamily: fontFamily.bold,
    fontSize: 24,
  },
  statLabel: {
    color: colors.textSecondary,
    fontFamily: fontFamily.regular,
    fontSize: 12,
  },
  sectionTitle: {
    color: colors.text,
    fontFamily: fontFamily.semiBold,
    fontSize: 21,
  },
  caseCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    borderRadius: radii.card,
    backgroundColor: colors.surface,
    padding: spacing.md,
  },
  caseText: {
    flex: 1,
    gap: spacing.xs,
  },
  caseTitle: {
    color: colors.text,
    fontFamily: fontFamily.medium,
    fontSize: 16,
  },
  caseDate: {
    color: colors.textSecondary,
    fontFamily: fontFamily.regular,
    fontSize: 13,
  },
  error: {
    gap: spacing.sm,
    borderRadius: radii.card,
    backgroundColor: colors.surface,
    padding: spacing.md,
  },
  emptyText: {
    color: colors.textSecondary,
    fontFamily: fontFamily.regular,
    fontSize: 16,
  },
  retry: {
    color: colors.primaryDark,
    fontFamily: fontFamily.semiBold,
    fontSize: 14,
  },
  retryButton: {
    alignSelf: "flex-start",
    minHeight: 48,
    justifyContent: "center",
  },
});
}
