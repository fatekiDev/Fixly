import { useEffect, useMemo, useState } from "react";
import { Redirect, useRouter, type Href } from "expo-router";
import { Modal, Pressable, StyleSheet, Text, View } from "react-native";
import { AlertBadge } from "@/components/AlertBadge";
import { AppScreen } from "@/components/AppScreen";
import { AppTabs, type AppTab } from "@/components/AppTabs";
import { ContentState } from "@/components/ContentState";
import { ScreenTitle } from "@/components/ScreenTitle";
import { fontFamily, radii, spacing } from "@/constants/theme";
import { useAlerts } from "@/features/alerts/AlertProvider";
import { apiRequest } from "@/features/api/apiClient";
import { useAuth } from "@/features/auth/AuthProvider";
import { useThemedStyles, type ThemeColors } from "@/features/theme/ThemeProvider";

type LeaderboardMember = {
  id: string;
  name: string;
  points: number;
  approvedClosures?: number;
  rank: number;
};

const memberTabs: AppTab[] = [
  { href: "/member" as Href, label: "Alertas" },
  { href: "/leaderboard" as Href, label: "Destacados" },
  { href: "/member/new-alert" as Href, label: "Nueva" },
  { href: "/member/progress" as Href, label: "Progreso" },
  { href: "/member/profile" as Href, label: "Perfil" },
];

export function MemberProgressScreen() {
  const styles = useThemedStyles(createStyles);
  const router = useRouter();
  const { user } = useAuth();
  const { alerts, error: alertsError, refreshAlerts } = useAlerts();
  const [members, setMembers] = useState<LeaderboardMember[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState("");
  const [showInfo, setShowInfo] = useState(false);
  const [reloadId, setReloadId] = useState(0);

  useEffect(() => {
    if (!user?.id || user.role !== "member") return;
    let active = true;

    apiRequest<{ members: LeaderboardMember[] }>("/api/users/members/leaderboard")
      .then((response) => {
        if (active) setMembers(response.members);
      })
      .catch((loadError: unknown) => {
        if (active) {
          setError(
            loadError instanceof Error
              ? loadError.message
              : "No pudimos cargar tu progreso.",
          );
        }
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });

    return () => {
      active = false;
    };
  }, [reloadId, user?.id, user?.role]);

  const myAlerts = useMemo(
    () => alerts.filter((alert) => alert.reporterId === user?.id),
    [alerts, user?.id],
  );
  const awaitingReview = myAlerts.filter(
    (alert) => alert.status === "awaiting_review",
  ).length;
  const recentApproved = useMemo(
    () =>
      myAlerts
        .filter((alert) => alert.status === "approved")
        .map((alert) => ({
          alert,
          approvedAt:
            alert.history.find((entry) => entry.type === "closure_approved")
              ?.at ?? alert.createdAt,
        }))
        .sort((first, second) => second.approvedAt - first.approvedAt)
        .slice(0, 3),
    [myAlerts],
  );

  if (!user) {
    return <Redirect href="/" />;
  }
  if (user.role !== "member") {
    return <Redirect href={user.role === "admin" ? "/admin" : "/manager"} />;
  }

  const myStanding = members.find((member) => member.id === user.id);
  const approvedClosures =
    myStanding?.approvedClosures ?? (myStanding?.points ?? 0) / 10;
  const memberAbove = myStanding
    ? members.find((member) => member.rank === myStanding.rank - 1)
    : undefined;
  const pointsToPass = memberAbove && myStanding
    ? memberAbove.points - myStanding.points + 10
    : null;

  const retry = () => {
    setIsLoading(true);
    setError("");
    setReloadId((current) => current + 1);
  };

  return (
    <AppScreen footer={<AppTabs active="Progreso" tabs={memberTabs} />}>
      <ScreenTitle
        title="Mi progreso"
        subtitle="Tu aporte reconocido a la comunidad."
      />

      {error ? (
        <View style={styles.errorCard}>
          <Text accessibilityRole="alert" style={styles.errorText}>{error}</Text>
          <Pressable
            accessibilityRole="button"
            onPress={retry}
            style={styles.retryButton}
          >
            <Text style={styles.retryLabel}>Intentar nuevamente</Text>
          </Pressable>
        </View>
      ) : isLoading ? (
        <ContentState type="loading" title="Cargando tu progreso" variant="user" />
      ) : !myStanding ? (
        <View style={styles.errorCard}>
          <Text accessibilityRole="alert" style={styles.errorText}>
            No encontramos tu cuenta en el ranking. Intenta actualizar tus datos.
          </Text>
          <Pressable
            accessibilityRole="button"
            onPress={retry}
            style={styles.retryButton}
          >
            <Text style={styles.retryLabel}>Actualizar</Text>
          </Pressable>
        </View>
      ) : (
        <>
          <View style={styles.pointsCard}>
            <View style={styles.pointsHeader}>
              <View style={styles.pointsLabelGroup}>
                <Text style={styles.pointsLabel}>Puntos acumulados</Text>
                <Text style={styles.pointsHint}>
                  {approvedClosures}{" "}
                  {approvedClosures === 1
                    ? "reporte efectivo"
                    : "reportes efectivos"}
                </Text>
              </View>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Cómo se calculan tus puntos"
                onPress={() => setShowInfo(true)}
                style={styles.infoButton}
              >
                <Text style={styles.infoLabel}>?</Text>
              </Pressable>
            </View>
            <View style={styles.scoreLine}>
              <Text style={styles.points}>{myStanding.points}</Text>
              <Text style={styles.pointsUnit}>pts</Text>
            </View>
            <View style={styles.rankLine}>
              <Text style={styles.rankLabel}>Tu puesto</Text>
              <Text style={styles.rankValue}>
                #{myStanding.rank} de {members.length}
              </Text>
            </View>
          </View>

          <View style={styles.statsGrid}>
            <View style={styles.statCard}>
              <Text style={styles.statValue}>{approvedClosures}</Text>
              <Text style={styles.statLabel}>Cierres aprobados</Text>
            </View>
            <View style={styles.statCard}>
              <Text style={styles.statValue}>{awaitingReview}</Text>
              <Text style={styles.statLabel}>En revisión</Text>
            </View>
          </View>

          <View style={styles.nextRankCard}>
            {memberAbove && pointsToPass !== null ? (
              <>
                <Text style={styles.sectionTitle}>Siguiente objetivo</Text>
                <Text style={styles.nextRankText}>
                  Te faltan {pointsToPass}{" "}
                  {pointsToPass === 1 ? "punto" : "puntos"} para superar a{" "}
                  {memberAbove.name} (puesto #{memberAbove.rank}).
                </Text>
              </>
            ) : (
              <>
                <Text style={styles.sectionTitle}>¡Vas en el primer lugar!</Text>
                <Text style={styles.nextRankText}>
                  Tu aporte lidera actualmente el ranking de la institución.
                </Text>
              </>
            )}
            <Pressable
              accessibilityRole="button"
              onPress={() => router.push("/leaderboard" as Href)}
              style={({ pressed }) => [
                styles.rankingButton,
                pressed && styles.pressed,
              ]}
            >
              <Text style={styles.rankingButtonLabel}>Ver miembros destacados</Text>
            </Pressable>
          </View>
        </>
      )}

      <View style={styles.activitySection}>
        <View style={styles.sectionHeading}>
          <Text style={styles.sectionTitle}>Actividad reconocida</Text>
          <Text style={styles.sectionSubtitle}>Tus cierres aprobados más recientes</Text>
        </View>
        {alertsError ? (
          <View style={styles.errorCard}>
            <Text accessibilityRole="alert" style={styles.errorText}>
              {alertsError}
            </Text>
            <Pressable
              accessibilityRole="button"
              onPress={() => void refreshAlerts()}
              style={styles.retryButton}
            >
              <Text style={styles.retryLabel}>Actualizar actividad</Text>
            </Pressable>
          </View>
        ) : recentApproved.length ? (
          <View style={styles.activityList}>
            {recentApproved.map(({ alert, approvedAt }) => (
              <View key={alert.id} style={styles.activityCard}>
                <View style={styles.activityCopy}>
                  <Text numberOfLines={2} style={styles.activityTitle}>
                    {alert.title}
                  </Text>
                  <Text style={styles.activityDate}>
                    Aprobado el {formatDate(approvedAt)}
                  </Text>
                </View>
                <AlertBadge kind="status" value="approved" />
              </View>
            ))}
          </View>
        ) : (
          <ContentState
            type="empty"
            title="Aún no tienes cierres aprobados"
            description="Cuando administración apruebe un cierre, aparecerá aquí y sumará puntos."
            icon={{ ios: "checkmark.seal", android: "verified_user", web: "verified_user" }}
          />
        )}
      </View>

      <Modal
        animationType="fade"
        onRequestClose={() => setShowInfo(false)}
        transparent
        visible={showInfo}
      >
        <View style={styles.modalBackdrop}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Cerrar información"
            onPress={() => setShowInfo(false)}
            style={styles.modalDismiss}
          />
          <View style={styles.infoModal}>
            <Text style={styles.modalTitle}>¿Cómo sumas puntos?</Text>
            <Text style={styles.modalText}>
              Cada reporte suma 10 puntos solo cuando su cierre es aprobado por
              administración. Crear un reporte o dejarlo en revisión no suma
              puntos. El puesto se calcula con el total acumulado de la
              institución.
            </Text>
            <Pressable
              accessibilityRole="button"
              onPress={() => setShowInfo(false)}
              style={styles.closeButton}
            >
              <Text style={styles.closeLabel}>Entendido</Text>
            </Pressable>
          </View>
        </View>
      </Modal>
    </AppScreen>
  );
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
    pointsCard: {
      gap: spacing.sm,
      borderRadius: radii.card,
      backgroundColor: colors.primary,
      padding: spacing.lg,
    },
    pointsHeader: {
      flexDirection: "row",
      alignItems: "flex-start",
      justifyContent: "space-between",
      gap: spacing.sm,
    },
    pointsLabelGroup: {
      gap: spacing.xs,
    },
    pointsLabel: {
      color: colors.primaryText,
      fontFamily: fontFamily.semiBold,
      fontSize: 17,
    },
    pointsHint: {
      color: colors.primaryText,
      fontFamily: fontFamily.regular,
      fontSize: 14,
      opacity: 0.88,
    },
    infoButton: {
      width: 36,
      height: 36,
      alignItems: "center",
      justifyContent: "center",
      borderWidth: 1,
      borderColor: colors.primaryText,
      borderRadius: 18,
    },
    infoLabel: {
      color: colors.primaryText,
      fontFamily: fontFamily.bold,
      fontSize: 17,
    },
    scoreLine: {
      flexDirection: "row",
      alignItems: "baseline",
      gap: spacing.xs,
    },
    points: {
      color: colors.primaryText,
      fontFamily: fontFamily.bold,
      fontSize: 48,
    },
    pointsUnit: {
      color: colors.primaryText,
      fontFamily: fontFamily.semiBold,
      fontSize: 17,
    },
    rankLine: {
      flexDirection: "row",
      justifyContent: "space-between",
      borderTopWidth: StyleSheet.hairlineWidth,
      borderTopColor: colors.primaryText,
      paddingTop: spacing.sm,
    },
    rankLabel: {
      color: colors.primaryText,
      fontFamily: fontFamily.medium,
      fontSize: 15,
    },
    rankValue: {
      color: colors.primaryText,
      fontFamily: fontFamily.bold,
      fontSize: 15,
    },
    statsGrid: {
      flexDirection: "row",
      gap: spacing.sm,
    },
    statCard: {
      flex: 1,
      minHeight: 104,
      justifyContent: "center",
      gap: spacing.xs,
      borderRadius: radii.card,
      backgroundColor: colors.surface,
      padding: spacing.md,
    },
    statValue: {
      color: colors.primaryDark,
      fontFamily: fontFamily.bold,
      fontSize: 28,
    },
    statLabel: {
      color: colors.textSecondary,
      fontFamily: fontFamily.medium,
      fontSize: 14,
    },
    nextRankCard: {
      gap: spacing.sm,
      borderRadius: radii.card,
      backgroundColor: colors.surface,
      padding: spacing.md,
    },
    sectionTitle: {
      color: colors.text,
      fontFamily: fontFamily.semiBold,
      fontSize: 18,
    },
    nextRankText: {
      color: colors.textSecondary,
      fontFamily: fontFamily.regular,
      fontSize: 15,
      lineHeight: 22,
    },
    rankingButton: {
      minHeight: 48,
      alignItems: "center",
      justifyContent: "center",
      borderRadius: radii.field,
      backgroundColor: colors.infoBackground,
      paddingHorizontal: spacing.md,
    },
    rankingButtonLabel: {
      color: colors.primaryDark,
      fontFamily: fontFamily.semiBold,
      fontSize: 15,
      textAlign: "center",
    },
    activitySection: {
      gap: spacing.md,
    },
    sectionHeading: {
      gap: spacing.xs,
    },
    sectionSubtitle: {
      color: colors.textSecondary,
      fontFamily: fontFamily.regular,
      fontSize: 14,
    },
    activityList: {
      gap: spacing.sm,
    },
    activityCard: {
      flexDirection: "row",
      alignItems: "center",
      gap: spacing.sm,
      borderRadius: radii.card,
      backgroundColor: colors.surface,
      padding: spacing.md,
    },
    activityCopy: {
      flex: 1,
      gap: spacing.xs,
    },
    activityTitle: {
      color: colors.text,
      fontFamily: fontFamily.medium,
      fontSize: 15,
    },
    activityDate: {
      color: colors.textSecondary,
      fontFamily: fontFamily.regular,
      fontSize: 13,
    },
    errorCard: {
      gap: spacing.sm,
      borderRadius: radii.card,
      backgroundColor: colors.dangerBackground,
      padding: spacing.md,
    },
    errorText: {
      color: colors.dangerText,
      fontFamily: fontFamily.medium,
      fontSize: 15,
      lineHeight: 22,
    },
    retryButton: {
      minHeight: 44,
      alignSelf: "flex-start",
      justifyContent: "center",
      paddingHorizontal: spacing.xs,
    },
    retryLabel: {
      color: colors.dangerText,
      fontFamily: fontFamily.semiBold,
      fontSize: 14,
      textDecorationLine: "underline",
    },
    modalBackdrop: {
      flex: 1,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: "rgba(0, 0, 0, 0.55)",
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
    modalTitle: {
      color: colors.text,
      fontFamily: fontFamily.bold,
      fontSize: 20,
    },
    modalText: {
      color: colors.textSecondary,
      fontFamily: fontFamily.regular,
      fontSize: 15,
      lineHeight: 23,
    },
    closeButton: {
      minHeight: 48,
      alignItems: "center",
      justifyContent: "center",
      borderRadius: radii.field,
      backgroundColor: colors.primary,
    },
    closeLabel: {
      color: colors.primaryText,
      fontFamily: fontFamily.semiBold,
      fontSize: 15,
    },
    pressed: {
      opacity: 0.7,
    },
  });
}
