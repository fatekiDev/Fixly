import { useThemedStyles, type ThemeColors } from "@/features/theme/ThemeProvider";
import { useCallback, useEffect, useState } from "react";
import { Redirect, useRouter } from "expo-router";
import { Alert, Pressable, StyleSheet, Text, View } from "react-native";
import { AlertBadge } from "@/components/AlertBadge";
import { AppScreen } from "@/components/AppScreen";
import { AppTabs, type AppTab } from "@/components/AppTabs";
import { AuthenticatedImage } from "@/components/AuthenticatedImage";
import { ContentState } from "@/components/ContentState";
import { InfoBanner } from "@/components/InfoBanner";
import { PhotoPicker } from "@/components/PhotoPicker";
import { PrimaryButton } from "@/components/PrimaryButton";
import { ScreenTitle } from "@/components/ScreenTitle";
import { ThemeSelector } from "@/components/ThemeSelector";
import { fontFamily, radii, spacing } from "@/constants/theme";
import { useAlerts } from "@/features/alerts/AlertProvider";
import { usePhotoPicker } from "@/features/alerts/usePhotoPicker";
import { API_URL, apiRequest } from "@/features/api/apiClient";
import { useAuth } from "@/features/auth/AuthProvider";

const memberTabs: AppTab[] = [
  { href: "/member", label: "Alertas" },
  { href: "/member/new-alert", label: "Nueva" },
  { href: "/member/profile", label: "Perfil" },
];

export function MemberProfileScreen() {
  const styles = useThemedStyles(createStyles);
  const router = useRouter();
  const { user, isRestoring, signOut, updateProfilePhoto, refreshUser } = useAuth();
  const { alerts } = useAlerts();
  const {
    photoUri,
    error: photoPickerError,
    chooseFromLibrary,
    takePhoto,
    clearPhoto,
  } = usePhotoPicker();
  const userId = user?.id;
  const profilePhotoStatus = user?.profilePhotoStatus;
  const [points, setPoints] = useState<number | null>(null);
  const [isPointsLoading, setIsPointsLoading] = useState(true);
  const [pointsError, setPointsError] = useState("");
  const [photoError, setPhotoError] = useState("");
  const [photoMessage, setPhotoMessage] = useState("");
  const [isPhotoUpdating, setIsPhotoUpdating] = useState(false);

  useEffect(() => {
    if (isRestoring || !userId) return;
    let active = true;
    void refreshUser().catch((error: unknown) => {
      if (active) {
        setPhotoError(
          error instanceof Error
            ? error.message
            : "No pudimos actualizar el estado de tu foto.",
        );
      }
    });
    return () => {
      active = false;
    };
  }, [isRestoring, refreshUser, userId]);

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
    if (profilePhotoStatus !== "approved") return;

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
  }, [alerts, fetchPoints, profilePhotoStatus]);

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

  const handleUpdatePhoto = async () => {
    if (!photoUri || isPhotoUpdating) return;
    setPhotoError("");
    setPhotoMessage("");
    setIsPhotoUpdating(true);
    const updateError = await updateProfilePhoto(photoUri);
    setIsPhotoUpdating(false);
    if (updateError) {
      setPhotoError(updateError);
      return;
    }
    clearPhoto();
    setPhotoMessage(
      "Tu foto se envió para revisión. El resto de Fixly se habilitará cuando administración la apruebe.",
    );
  };

  const handleRefreshProfile = async () => {
    setPhotoError("");
    try {
      await refreshUser();
    } catch (error) {
      setPhotoError(
        error instanceof Error
          ? error.message
          : "No pudimos actualizar el estado de tu foto.",
      );
    }
  };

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

  if (!user) {
    return <Redirect href="/" />;
  }

  if (user.profilePhotoStatus !== "approved") {
    const canReplacePhoto =
      user.profilePhotoStatus === "rejected" || !user.profilePhotoUrl;
    const deadline = user.profilePhotoReviewDeadline
      ? new Date(user.profilePhotoReviewDeadline).toLocaleDateString("es-CL")
      : null;
    const guidance =
      user.profilePhotoStatus === "rejected"
        ? `${user.profilePhotoRejectionReason ?? "Tu foto no se distingue con claridad."} Cámbiala antes del ${deadline ?? "plazo indicado"}; si vence, tu cuenta se eliminará y tus alertas se anonimizarán.`
        : user.profilePhotoStatus === "deleting"
          ? "El plazo para cambiar tu foto venció y la cuenta está en proceso de eliminación."
          : user.profilePhotoUrl
            ? "Ya recibimos esta foto y está pendiente de revisión. No necesitas tomar otra ni enviarla nuevamente."
            : "Adjunta una foto clara para que administración pueda revisar tu perfil.";

    return (
      <AppScreen>
        <ScreenTitle title="Verificación de perfil" />
        <InfoBanner
          title={
            user.profilePhotoStatus === "rejected"
              ? "Debes cambiar tu foto"
              : user.profilePhotoStatus === "deleting"
                ? "Cuenta en eliminación"
                : "Foto pendiente de aprobación"
          }
        >
          {guidance}
        </InfoBanner>
        {user.profilePhotoUrl ? (
          <AuthenticatedImage
            uri={`${API_URL}${user.profilePhotoUrl}`}
            style={styles.profilePhoto}
          />
        ) : null}
        {user.profilePhotoStatus !== "deleting" && canReplacePhoto ? (
          <PhotoPicker
            emptyLabel="Adjunta una foto clara donde tu rostro se distinga"
            error={photoPickerError}
            onChooseFromLibrary={chooseFromLibrary}
            onRemove={clearPhoto}
            onTakePhoto={takePhoto}
            photoUri={photoUri}
          />
        ) : null}
        {photoMessage ? (
          <Text accessibilityRole="alert" style={styles.photoMessage}>
            {photoMessage}
          </Text>
        ) : null}
        {photoError ? (
          <Text accessibilityRole="alert" style={styles.photoError}>
            {photoError}
          </Text>
        ) : null}
        {user.profilePhotoStatus !== "deleting" && canReplacePhoto ? (
          <PrimaryButton
            disabled={!photoUri}
            label="Enviar foto para revisión"
            loading={isPhotoUpdating}
            onPress={handleUpdatePhoto}
          />
        ) : null}
        <Pressable
          accessibilityRole="button"
          onPress={() => void handleRefreshProfile()}
          style={styles.refreshReviewButton}
        >
          <Text style={styles.refreshReviewText}>Actualizar estado de revisión</Text>
        </Pressable>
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

  const myAlerts = alerts.filter((alert) => alert.reporterId === user.id);
  const approved = myAlerts.filter((alert) => alert.status === "approved");
  const awaitingReview = myAlerts.filter((alert) => alert.status === "awaiting_review");
  const initials = user.name
    .split(" ")
    .slice(0, 2)
    .map((part) => part[0])
    .join("")
    .toUpperCase();

  return (
    <AppScreen footer={<AppTabs active="Perfil" tabs={memberTabs} />}>
      <ScreenTitle title="Perfil" />
      <ThemeSelector />
      <View style={styles.identity}>
        {user.profilePhotoUrl ? (
          <AuthenticatedImage
            uri={`${API_URL}${user.profilePhotoUrl}`}
            style={styles.avatar}
          />
        ) : (
          <View style={styles.avatar}>
            <Text style={styles.initials}>{initials}</Text>
          </View>
        )}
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
  profilePhoto: {
    width: 160,
    height: 160,
    alignSelf: "center",
    borderRadius: 80,
  },
  photoMessage: {
    color: colors.successText,
    fontFamily: fontFamily.medium,
    fontSize: 16,
    lineHeight: 22,
  },
  photoError: {
    color: colors.dangerText,
    fontFamily: fontFamily.medium,
    fontSize: 16,
    lineHeight: 22,
  },
  refreshReviewButton: {
    minHeight: 48,
    alignItems: "center",
    justifyContent: "center",
  },
  refreshReviewText: {
    color: colors.primaryDark,
    fontFamily: fontFamily.semiBold,
    fontSize: 15,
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
