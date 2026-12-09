import { useThemedStyles, type ThemeColors } from "@/features/theme/ThemeProvider";
import { useCallback, useEffect, useState } from "react";
import { Redirect, useRouter } from "expo-router";
import { Alert, Pressable, StyleSheet, Text, View } from "react-native";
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

const memberTabs: AppTab[] = [
  { href: "/member", label: "Alertas" },
  { href: "/member/new-alert", label: "Nueva" },
  { href: "/member/profile", label: "Perfil" },
];

export function MemberProfileScreen() {
  const styles = useThemedStyles(createStyles);
  const router = useRouter();
  const { user, signOut } = useAuth();
  const { alerts } = useAlerts();
  const userId = user?.id;
  const [points, setPoints] = useState<number | null>(null);
  const [isPointsLoading, setIsPointsLoading] = useState(true);
  const [pointsError, setPointsError] = useState("");

  const fetchPoints = useCallback(
    () =>
      userId
        ? apiRequest<{ points: number }>(
            `/api/alerts/points/${encodeURIComponent(userId)}`,
          )
        : Promise.resolve(null),
    [userId],
  );

  useEffect(() => {
    let active = true;
    void fetchPoints()
      .then((response) => {
        if (active && response) {
          setPoints(response.points);
          setPointsError("");
        }
      })
      .catch((error: unknown) => {
        if (active) {
          setPointsError(
            error instanceof Error
              ? error.message
              : "No pudimos cargar tus puntos.",
          );
        }
      })
      .finally(() => {
        if (active) {
          setIsPointsLoading(false);
        }
      });

    return () => {
      active = false;
    };
  }, [alerts, fetchPoints]);

  const retryPoints = async () => {
    setIsPointsLoading(true);
    setPointsError("");
    try {
      const response = await fetchPoints();
      if (response) {
        setPoints(response.points);
      }
    } catch (error) {
      setPointsError(
        error instanceof Error ? error.message : "No pudimos cargar tus puntos.",
      );
    } finally {
      setIsPointsLoading(false);
    }
  };

  if (!user) {
    return <Redirect href="/" />;
  }

  const myAlerts = alerts.filter((alert) => alert.reporterId === user.id);
  const approved = myAlerts.filter((alert) => alert.status === "approved");
  const awaitingReview = myAlerts.filter((alert) => alert.status === "awaiting_review");
  const initials = user.name
    .split(" ")
    .slice(0, 2)
    .map((part) => part[0])
    .join("")
    .toUpperCase();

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
    <AppScreen footer={<AppTabs active="Perfil" tabs={memberTabs} />}>
      <ScreenTitle title="Perfil" />
      <ThemeSelector />
      <View style={styles.identity}>
        <View style={styles.avatar}>
          <Text style={styles.initials}>{initials}</Text>
        </View>
        <View style={styles.identityText}>
          <Text style={styles.name}>{user.name}</Text>
          <Text style={styles.email}>{user.email}</Text>
        </View>
      </View>

      <View style={styles.pointsCard}>
        <Text style={styles.pointsLabel}>Mis puntos</Text>
        <Text style={styles.points}>
          {isPointsLoading ? "…" : points ?? "—"}
        </Text>
        <Text style={styles.pointsSummary}>
          {approved.length} reportes aprobados · {awaitingReview.length} en revisión
        </Text>
        {pointsError ? (
          <View style={styles.pointsError}>
            <Text accessibilityRole="alert" style={styles.pointsErrorText}>
              {pointsError}
            </Text>
            <Pressable
              accessibilityRole="button"
              onPress={() => void retryPoints()}
              style={styles.pointsRetry}
            >
              <Text style={styles.pointsRetryText}>Reintentar</Text>
            </Pressable>
          </View>
        ) : null}
      </View>

      <Text style={styles.sectionTitle}>Reportes aprobados</Text>
      {approved.length ? (
        <View style={styles.reportList}>
          {approved.map((alert) => (
            <View key={alert.id} style={styles.reportCard}>
              <View style={styles.reportText}>
                <Text numberOfLines={1} style={styles.reportTitle}>
                  {alert.title}
                </Text>
                <Text style={styles.reportTime}>{relativeDate(alert.createdAt)}</Text>
              </View>
              <AlertBadge kind="status" value="approved" />
            </View>
          ))}
        </View>
      ) : (
        <ContentState
          type="empty"
          title="Aún no tienes reportes aprobados"
          description="Los reportes aprobados aparecerán aquí."
          icon={{ ios: "checkmark.seal", android: "verified_user", web: "verified_user" }}
        />
      )}

      <Pressable
        accessibilityRole="button"
        onPress={handleSignOut}
        style={({ pressed }) => [styles.signOut, pressed && styles.pressed]}
      >
        <Text style={styles.signOutText}>Cerrar sesión</Text>
      </Pressable>
    </AppScreen>
  );
}

function relativeDate(timestamp: number) {
  const days = Math.max(0, Math.floor((Date.now() - timestamp) / (24 * 60 * 60 * 1000)));
  if (days === 0) {
    return "Hoy";
  }
  return days === 1 ? "Hace 1 día" : `Hace ${days} días`;
}

function createStyles(colors: ThemeColors) {
  return StyleSheet.create({
  identity: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    borderRadius: radii.card,
    backgroundColor: colors.surface,
    padding: spacing.md,
  },
  avatar: {
    width: 56,
    height: 56,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 28,
    backgroundColor: colors.infoBackground,
  },
  initials: {
    color: colors.primaryDark,
    fontFamily: fontFamily.semiBold,
    fontSize: 17,
  },
  identityText: {
    flex: 1,
    gap: spacing.xs,
  },
  name: {
    color: colors.text,
    fontFamily: fontFamily.semiBold,
    fontSize: 18,
  },
  email: {
    color: colors.textSecondary,
    fontFamily: fontFamily.regular,
    fontSize: 16,
  },
  pointsCard: {
    gap: spacing.xs,
    borderRadius: radii.card,
    backgroundColor: colors.primary,
    padding: spacing.lg,
  },
  pointsLabel: {
    color: colors.primaryText,
    fontFamily: fontFamily.medium,
    fontSize: 15,
  },
  points: {
    color: colors.primaryText,
    fontFamily: fontFamily.bold,
    fontSize: 44,
  },
  pointsSummary: {
    color: colors.primaryText,
    fontFamily: fontFamily.regular,
    fontSize: 16,
  },
  pointsError: {
    gap: spacing.xs,
  },
  pointsErrorText: {
    color: colors.primaryText,
    fontFamily: fontFamily.medium,
    fontSize: 16,
  },
  pointsRetry: {
    minHeight: 48,
    alignSelf: "flex-start",
    justifyContent: "center",
    paddingHorizontal: spacing.sm,
  },
  pointsRetryText: {
    color: colors.primaryText,
    fontFamily: fontFamily.semiBold,
    fontSize: 16,
    textDecorationLine: "underline",
  },
  sectionTitle: {
    color: colors.text,
    fontFamily: fontFamily.semiBold,
    fontSize: 20,
  },
  reportList: {
    gap: spacing.md,
  },
  reportCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    borderRadius: radii.card,
    backgroundColor: colors.surface,
    padding: spacing.md,
  },
  reportText: {
    flex: 1,
    gap: spacing.xs,
  },
  reportTitle: {
    color: colors.text,
    fontFamily: fontFamily.medium,
    fontSize: 16,
  },
  reportTime: {
    color: colors.textSecondary,
    fontFamily: fontFamily.regular,
    fontSize: 13,
  },
  signOut: {
    minHeight: 54,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: colors.danger,
    borderRadius: radii.field,
    backgroundColor: colors.dangerBackground,
  },
  pressed: {
    opacity: 0.7,
  },
  signOutText: {
    color: colors.dangerText,
    fontFamily: fontFamily.semiBold,
    fontSize: 16,
  },
});
}
