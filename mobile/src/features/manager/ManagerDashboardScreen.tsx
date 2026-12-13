import { useEffect, useState } from "react";
import { Redirect, useRouter, type Href } from "expo-router";
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { AlertBadge } from "@/components/AlertBadge";
import { AppScreen } from "@/components/AppScreen";
import { AppTabs, type AppTab } from "@/components/AppTabs";
import { ContentState } from "@/components/ContentState";
import { FilterPills, type FilterOption } from "@/components/FilterPills";
import { ScreenTitle } from "@/components/ScreenTitle";
import { fontFamily, radii, spacing } from "@/constants/theme";
import { apiRequest } from "@/features/api/apiClient";
import { useAlerts } from "@/features/alerts/AlertProvider";
import { useAuth } from "@/features/auth/AuthProvider";
import { useThemedStyles, type ThemeColors } from "@/features/theme/ThemeProvider";
import type { AlertUrgency, IssueAlert } from "@/types/alerts";

type DashboardPeriod = "day" | "week" | "month" | "all";
type TimeBucket = "hour" | "day" | "week" | "month";
type TimelineEntry = { timestamp: number; count: number };
type ManagerStats = {
  resolved: number;
  approved: number;
  awaitingReview: number;
  active: number;
  averageDays: number | null;
  timeline: TimelineEntry[];
  urgency: Record<AlertUrgency, number>;
};
type InfoContent = { title: string; description: string };

const managerTabs: AppTab[] = [
  { href: "/manager", label: "Bandeja" },
  { href: "/manager/history", label: "Bitácora" },
  { href: "/leaderboard" as Href, label: "Destacados" },
  { href: "/manager/profile" as Href, label: "Perfil" },
];

const periodOptions: FilterOption<DashboardPeriod>[] = [
  { value: "day", label: "Hoy" },
  { value: "week", label: "7 días" },
  { value: "month", label: "Este mes" },
  { value: "all", label: "Todo" },
];

const urgencyRows: { value: AlertUrgency; label: string; colorKey: "success" | "warning" | "danger" }[] = [
  { value: "low", label: "Baja", colorKey: "success" },
  { value: "medium", label: "Media", colorKey: "warning" },
  { value: "high", label: "Alta", colorKey: "danger" },
];

export function ManagerDashboardScreen() {
  const styles = useThemedStyles(createStyles);
  const router = useRouter();
  const { user } = useAuth();
  const { alerts, refreshAlerts } = useAlerts();
  const managerId = user?.role === "manager" ? user.id : null;
  const [period, setPeriod] = useState<DashboardPeriod>("month");
  const [now, setNow] = useState(() => Date.now());
  const [refreshVersion, setRefreshVersion] = useState(0);
  const [stats, setStats] = useState<ManagerStats | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState("");
  const [activeInfo, setActiveInfo] = useState<InfoContent | null>(null);

  const range = getPeriodRange(period, now);

  useEffect(() => {
    if (!managerId) return;

    let active = true;
    const query = new URLSearchParams({ bucket: range.bucket });
    if (range.from !== undefined) {
      query.set("from", String(range.from));
      query.set("to", String(range.to));
    }

    apiRequest<ManagerStats>(`/api/alerts/stats/manager?${query.toString()}`)
      .then((result) => {
        if (active) setStats(result);
      })
      .catch((loadError: unknown) => {
        if (active) {
          setStats(null);
          setError(
            loadError instanceof Error
              ? loadError.message
              : "No pudimos cargar tus estadísticas.",
          );
        }
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });

    return () => {
      active = false;
    };
  }, [managerId, range.bucket, range.from, range.to, refreshVersion]);

  if (!user || user.role !== "manager" || !user.area) {
    return <Redirect href="/home" />;
  }

  const recentResolved = alerts
    .filter(
      (alert) =>
        alert.managerId === user.id &&
        (alert.status === "awaiting_review" || alert.status === "approved"),
    )
    .map((alert) => ({ alert, resolvedAt: latestResolvedAt(alert) }))
    .filter(
      (item): item is { alert: IssueAlert; resolvedAt: number } =>
        item.resolvedAt !== null &&
        (range.from === undefined || item.resolvedAt >= range.from) &&
        item.resolvedAt < range.to,
    )
    .sort((first, second) => second.resolvedAt - first.resolvedAt)
    .slice(0, 5);

  const handlePeriodChange = (nextPeriod: DashboardPeriod) => {
    setIsLoading(true);
    setError("");
    setPeriod(nextPeriod);
    setNow(Date.now());
  };

  const handleRefresh = () => {
    setIsLoading(true);
    setError("");
    setNow(Date.now());
    setRefreshVersion((current) => current + 1);
    void refreshAlerts();
  };

  const timeline =
    period === "all" ? (stats?.timeline ?? []).slice(-6) : stats?.timeline ?? [];
  const totalUrgency = stats
    ? stats.urgency.low + stats.urgency.medium + stats.urgency.high
    : 0;
  const maxTimelineCount = Math.max(1, ...timeline.map((item) => item.count));

  return (
    <AppScreen footer={<AppTabs active="Perfil" tabs={managerTabs} />}>
      <Pressable
        accessibilityRole="button"
        onPress={() => router.replace("/manager/profile" as Href)}
        style={styles.backButton}
      >
        <Text style={styles.backLabel}>‹ Mi perfil</Text>
      </Pressable>
      <ScreenTitle
        title="Dashboard personal"
        subtitle={`Tu actividad como encargado de ${user.area}`}
      />
      <View style={styles.periodSection}>
        <View style={styles.chartTitleRow}>
          <Text style={styles.periodLabel}>Periodo de análisis</Text>
          <InfoButton
            label="Información sobre el periodo de análisis"
            onPress={() =>
              setActiveInfo({
                title: "Periodo de análisis",
                description: "Hoy considera desde la medianoche local; 7 días incluye hoy y los seis días anteriores; Este mes parte del día 1. Todo muestra los indicadores históricos completos y limita el gráfico de tendencia a los últimos seis meses.",
              })
            }
          />
        </View>
        <FilterPills
          options={periodOptions}
          selected={period}
          onSelect={handlePeriodChange}
        />
      </View>
      <Pressable
        accessibilityRole="button"
        onPress={handleRefresh}
        style={styles.refreshButton}
      >
        <Text style={styles.refreshLabel}>↻ Actualizar datos</Text>
      </Pressable>

      {error ? (
        <View style={styles.errorCard}>
          <Text accessibilityRole="alert" style={styles.errorText}>{error}</Text>
          <Pressable accessibilityRole="button" onPress={handleRefresh} style={styles.retryButton}>
            <Text style={styles.retryLabel}>Intentar nuevamente</Text>
          </Pressable>
        </View>
      ) : isLoading ? (
        <ContentState type="loading" title="Cargando tu dashboard" />
      ) : stats ? (
        <>
          <View style={styles.metricsGrid}>
            <View style={styles.metricsRow}>
              <MetricCard
                label="Cierres enviados"
                value={String(stats.resolved)}
                info="Casos que marcaste como resueltos dentro del periodo. Incluye los cierres que esperan aprobación y los ya aprobados."
                onInfo={setActiveInfo}
              />
              <MetricCard
                label="Aprobados"
                value={String(stats.approved)}
                info="Cierres aprobados por administración dentro del periodo seleccionado."
                onInfo={setActiveInfo}
              />
            </View>
            <View style={styles.metricsRow}>
              <MetricCard
                label="En revisión"
                value={String(stats.awaitingReview)}
                info="Cierres enviados por ti que todavía esperan la revisión del administrador."
                onInfo={setActiveInfo}
              />
              <MetricCard
                label="Tiempo promedio"
                value={stats.averageDays === null ? "—" : `${stats.averageDays.toLocaleString("es-CL")} d`}
                info="Promedio de días entre la creación del reporte y el momento en que lo enviaste como resuelto. Se calcula solo para cierres incluidos en el periodo."
                onInfo={setActiveInfo}
              />
            </View>
          </View>

          <MetricCard
            label="Casos actualmente en atención"
            value={String(stats.active)}
            info="Cantidad de casos que tienes asignados y todavía están en atención ahora. Este dato refleja el estado actual y no cambia con el periodo seleccionado."
            onInfo={setActiveInfo}
            horizontal
          />

          <View style={styles.chartCard}>
            <View style={styles.chartTitleRow}>
              <View style={styles.chartTitleCopy}>
                <Text style={styles.chartTitle}>Cierres en el tiempo</Text>
                <Text style={styles.chartSubtitle}>{timelineSubtitle(period)}</Text>
              </View>
              <InfoButton
                label="Información sobre cierres en el tiempo"
                onPress={() =>
                  setActiveInfo({
                    title: "Cierres en el tiempo",
                    description: "Cada barra muestra cuántos cierres enviaste en ese intervalo. La vista diaria agrupa por hora, la semanal por día y la mensual por semana. En “Todo” se muestran los últimos seis meses; los indicadores superiores siguen considerando todo el historial.",
                  })
                }
              />
            </View>
            {timeline.length ? (
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.chartScrollContent}
              >
                {timeline.map((item) => (
                  <View key={item.timestamp} style={styles.barColumn}>
                    <Text style={styles.barValue}>{item.count}</Text>
                    <View style={styles.barTrack}>
                      <View
                        style={[
                          styles.barFill,
                          { height: `${Math.max(5, (item.count / maxTimelineCount) * 100)}%` },
                        ]}
                      />
                    </View>
                    <Text style={styles.barLabel}>{formatBucket(item.timestamp, period)}</Text>
                  </View>
                ))}
              </ScrollView>
            ) : (
              <Text style={styles.chartEmpty}>No hay cierres en este periodo.</Text>
            )}
          </View>

          <View style={styles.chartCard}>
            <View style={styles.chartTitleRow}>
              <View style={styles.chartTitleCopy}>
                <Text style={styles.chartTitle}>Cierres por urgencia</Text>
                <Text style={styles.chartSubtitle}>
                  {totalUrgency} {totalUrgency === 1 ? "caso" : "casos"} en el periodo
                </Text>
              </View>
              <InfoButton
                label="Información sobre cierres por urgencia"
                onPress={() =>
                  setActiveInfo({
                    title: "Cierres por urgencia",
                    description: "Distribución de los cierres enviados según el nivel de urgencia asignado originalmente al reporte. La barra indica la proporción respecto del total del periodo; los números muestran la cantidad de casos.",
                  })
                }
              />
            </View>
            <View style={styles.urgencyRows}>
              {urgencyRows.map((row) => {
                const count = stats.urgency[row.value];
                const share = totalUrgency ? (count / totalUrgency) * 100 : 0;
                return (
                  <View key={row.value} style={styles.urgencyRow}>
                    <View style={styles.urgencyLabelRow}>
                      <Text style={styles.urgencyLabel}>{row.label}</Text>
                      <Text style={styles.urgencyCount}>{count}</Text>
                    </View>
                    <View style={styles.urgencyTrack}>
                      <View
                        style={[
                          styles.urgencyFill,
                          {
                            backgroundColor: row.colorKey === "success"
                              ? styles.lowColor.color
                              : row.colorKey === "warning"
                                ? styles.mediumColor.color
                                : styles.highColor.color,
                            width: `${share}%`,
                          },
                        ]}
                      />
                    </View>
                  </View>
                );
              })}
            </View>
          </View>

          <View style={styles.recentSection}>
            <View style={styles.chartTitleRow}>
              <Text style={styles.chartTitle}>Últimos cierres</Text>
              <InfoButton
                label="Información sobre últimos cierres"
                onPress={() =>
                  setActiveInfo({
                    title: "Últimos cierres",
                    description: "Muestra hasta cinco reportes que enviaste como resueltos durante el periodo. La lista se basa en los casos recientes cargados por la aplicación; los totales y gráficos se calculan directamente con todos tus registros en el servidor.",
                  })
                }
              />
            </View>
            {recentResolved.length ? (
              recentResolved.map(({ alert, resolvedAt }) => (
                <Pressable
                  accessibilityRole="button"
                  key={alert.id}
                  onPress={() =>
                    router.push({
                      pathname: "/manager/alert/[id]",
                      params: { id: alert.id },
                    })
                  }
                  style={styles.recentCard}
                >
                  <View style={styles.recentCopy}>
                    <Text numberOfLines={1} style={styles.recentTitle}>{alert.title}</Text>
                    <Text style={styles.recentDate}>{formatDate(resolvedAt)}</Text>
                  </View>
                  <AlertBadge kind="status" value={alert.status} />
                </Pressable>
              ))
            ) : (
              <Text style={styles.chartEmpty}>Todavía no hay cierres visibles en este periodo.</Text>
            )}
          </View>
        </>
      ) : null}

      <Modal
        animationType="fade"
        onRequestClose={() => setActiveInfo(null)}
        transparent
        visible={activeInfo !== null}
      >
        <View style={styles.modalBackdrop}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Cerrar información"
            onPress={() => setActiveInfo(null)}
            style={styles.modalDismiss}
          />
          <View style={styles.infoModal}>
            <Text style={styles.infoTitle}>{activeInfo?.title}</Text>
            <Text style={styles.infoDescription}>{activeInfo?.description}</Text>
            <Pressable
              accessibilityRole="button"
              onPress={() => setActiveInfo(null)}
              style={styles.infoClose}
            >
              <Text style={styles.infoCloseLabel}>Entendido</Text>
            </Pressable>
          </View>
        </View>
      </Modal>
    </AppScreen>
  );
}

function MetricCard({
  label,
  value,
  info,
  onInfo,
  horizontal = false,
}: {
  label: string;
  value: string;
  info: string;
  onInfo: (content: InfoContent) => void;
  horizontal?: boolean;
}) {
  const styles = useThemedStyles(createStyles);
  return (
    <View style={[styles.metricCard, horizontal && styles.metricCardHorizontal]}>
      <View style={styles.metricTitleRow}>
        <Text style={styles.metricLabel}>{label}</Text>
        <InfoButton
          label={`Información: ${label}`}
          onPress={() => onInfo({ title: label, description: info })}
        />
      </View>
      <Text style={styles.metricValue}>{value}</Text>
    </View>
  );
}

function InfoButton({ label, onPress }: { label: string; onPress: () => void }) {
  const styles = useThemedStyles(createStyles);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      style={styles.infoButton}
    >
      <Text style={styles.infoButtonLabel}>?</Text>
    </Pressable>
  );
}

function getPeriodRange(period: DashboardPeriod, now: number) {
  const end = now;
  const date = new Date(now);
  let from: number | undefined;
  let bucket: TimeBucket;

  if (period === "day") {
    date.setHours(0, 0, 0, 0);
    from = date.getTime();
    bucket = "hour";
  } else if (period === "week") {
    date.setHours(0, 0, 0, 0);
    date.setDate(date.getDate() - 6);
    from = date.getTime();
    bucket = "day";
  } else if (period === "month") {
    date.setDate(1);
    date.setHours(0, 0, 0, 0);
    from = date.getTime();
    bucket = "week";
  } else {
    bucket = "month";
  }

  return { from, to: end, bucket };
}

function latestResolvedAt(alert: IssueAlert): number | null {
  return alert.history
    .filter((entry) => entry.type === "resolved")
    .reduce<number | null>(
      (latest, entry) => latest === null || entry.at > latest ? entry.at : latest,
      null,
    );
}

function timelineSubtitle(period: DashboardPeriod) {
  const labels: Record<DashboardPeriod, string> = {
    day: "Por hora · hoy",
    week: "Por día · últimos 7 días",
    month: "Por semana · este mes",
    all: "Por mes · últimos 6 meses",
  };
  return labels[period];
}

function formatBucket(timestamp: number, period: DashboardPeriod) {
  const date = new Date(timestamp);
  if (period === "day") {
    return `${String(date.getHours()).padStart(2, "0")} h`;
  }
  if (period === "week") {
    return date.toLocaleDateString("es-CL", { weekday: "short" });
  }
  if (period === "month") {
    return date.toLocaleDateString("es-CL", { day: "numeric", month: "short" });
  }
  return date.toLocaleDateString("es-CL", { month: "short" });
}

function formatDate(timestamp: number) {
  return new Date(timestamp).toLocaleDateString("es-CL", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

function createStyles(colors: ThemeColors) {
  return StyleSheet.create({
    backButton: {
      alignSelf: "flex-start",
      minHeight: 40,
      justifyContent: "center",
    },
    backLabel: {
      color: colors.primary,
      fontFamily: fontFamily.semiBold,
      fontSize: 15,
    },
    periodSection: {
      gap: spacing.sm,
    },
    periodLabel: {
      color: colors.textSecondary,
      fontFamily: fontFamily.medium,
      fontSize: 14,
    },
    refreshButton: {
      alignSelf: "flex-end",
      minHeight: 44,
      justifyContent: "center",
      paddingHorizontal: spacing.xs,
    },
    refreshLabel: {
      color: colors.primary,
      fontFamily: fontFamily.semiBold,
      fontSize: 14,
    },
    errorCard: {
      gap: spacing.sm,
      borderRadius: radii.card,
      backgroundColor: colors.surface,
      padding: spacing.md,
    },
    errorText: {
      color: colors.dangerText,
      fontFamily: fontFamily.medium,
      fontSize: 15,
      lineHeight: 22,
    },
    retryButton: {
      alignSelf: "flex-start",
      minHeight: 44,
      justifyContent: "center",
    },
    retryLabel: {
      color: colors.primary,
      fontFamily: fontFamily.semiBold,
    },
    metricsGrid: {
      gap: spacing.sm,
    },
    metricsRow: {
      flexDirection: "row",
      gap: spacing.sm,
    },
    metricCard: {
      flex: 1,
      minHeight: 115,
      justifyContent: "space-between",
      gap: spacing.md,
      borderRadius: radii.card,
      backgroundColor: colors.surface,
      padding: spacing.md,
    },
    metricCardHorizontal: {
      flexDirection: "row",
      alignItems: "center",
      minHeight: 80,
    },
    metricTitleRow: {
      flexDirection: "row",
      alignItems: "flex-start",
      justifyContent: "space-between",
      gap: spacing.xs,
    },
    metricLabel: {
      flex: 1,
      color: colors.textSecondary,
      fontFamily: fontFamily.medium,
      fontSize: 13,
      lineHeight: 18,
    },
    metricValue: {
      color: colors.primary,
      fontFamily: fontFamily.bold,
      fontSize: 27,
    },
    infoButton: {
      width: 30,
      height: 30,
      alignItems: "center",
      justifyContent: "center",
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: 15,
      backgroundColor: colors.infoBackground,
    },
    infoButtonLabel: {
      color: colors.primaryDark,
      fontFamily: fontFamily.bold,
      fontSize: 15,
    },
    chartCard: {
      gap: spacing.md,
      borderRadius: radii.card,
      backgroundColor: colors.surface,
      padding: spacing.md,
    },
    chartTitleRow: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      gap: spacing.sm,
    },
    chartTitleCopy: {
      flex: 1,
      gap: spacing.xs,
    },
    chartTitle: {
      color: colors.text,
      fontFamily: fontFamily.semiBold,
      fontSize: 17,
    },
    chartSubtitle: {
      color: colors.textSecondary,
      fontFamily: fontFamily.regular,
      fontSize: 13,
    },
    chartScrollContent: {
      alignItems: "flex-end",
      gap: spacing.sm,
      minHeight: 142,
      paddingTop: spacing.sm,
    },
    barColumn: {
      width: 34,
      height: 130,
      alignItems: "center",
      justifyContent: "flex-end",
      gap: spacing.xs,
    },
    barValue: {
      color: colors.textSecondary,
      fontFamily: fontFamily.medium,
      fontSize: 11,
    },
    barTrack: {
      width: 20,
      height: 86,
      justifyContent: "flex-end",
      overflow: "hidden",
      borderRadius: radii.pill,
      backgroundColor: colors.neutralBackground,
    },
    barFill: {
      width: "100%",
      borderRadius: radii.pill,
      backgroundColor: colors.primary,
    },
    barLabel: {
      color: colors.textSecondary,
      fontFamily: fontFamily.regular,
      fontSize: 10,
    },
    chartEmpty: {
      color: colors.textSecondary,
      fontFamily: fontFamily.regular,
      fontSize: 14,
      lineHeight: 21,
    },
    urgencyRows: {
      gap: spacing.md,
    },
    urgencyRow: {
      gap: spacing.xs,
    },
    urgencyLabelRow: {
      flexDirection: "row",
      justifyContent: "space-between",
    },
    urgencyLabel: {
      color: colors.text,
      fontFamily: fontFamily.medium,
      fontSize: 14,
    },
    urgencyCount: {
      color: colors.textSecondary,
      fontFamily: fontFamily.semiBold,
      fontSize: 14,
    },
    urgencyTrack: {
      height: 9,
      overflow: "hidden",
      borderRadius: radii.pill,
      backgroundColor: colors.neutralBackground,
    },
    urgencyFill: {
      height: "100%",
      borderRadius: radii.pill,
    },
    lowColor: {
      color: colors.success,
    },
    mediumColor: {
      color: colors.warning,
    },
    highColor: {
      color: colors.danger,
    },
    recentSection: {
      gap: spacing.sm,
    },
    recentCard: {
      flexDirection: "row",
      alignItems: "center",
      gap: spacing.sm,
      minHeight: 70,
      borderRadius: radii.card,
      backgroundColor: colors.surface,
      padding: spacing.md,
    },
    recentCopy: {
      flex: 1,
      gap: spacing.xs,
    },
    recentTitle: {
      color: colors.text,
      fontFamily: fontFamily.medium,
      fontSize: 15,
    },
    recentDate: {
      color: colors.textSecondary,
      fontFamily: fontFamily.regular,
      fontSize: 12,
    },
    modalBackdrop: {
      flex: 1,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: "rgba(0, 0, 0, 0.48)",
      padding: spacing.lg,
    },
    modalDismiss: {
      ...StyleSheet.absoluteFill,
    },
    infoModal: {
      width: "100%",
      maxWidth: 420,
      gap: spacing.md,
      borderRadius: radii.card,
      backgroundColor: colors.surface,
      padding: spacing.lg,
    },
    infoTitle: {
      color: colors.text,
      fontFamily: fontFamily.bold,
      fontSize: 21,
    },
    infoDescription: {
      color: colors.textSecondary,
      fontFamily: fontFamily.regular,
      fontSize: 15,
      lineHeight: 23,
    },
    infoClose: {
      minHeight: 48,
      alignItems: "center",
      justifyContent: "center",
      borderRadius: radii.field,
      backgroundColor: colors.primary,
    },
    infoCloseLabel: {
      color: colors.primaryText,
      fontFamily: fontFamily.semiBold,
      fontSize: 15,
    },
  });
}
