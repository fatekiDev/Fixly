import { useThemedStyles, type ThemeColors } from "@/features/theme/ThemeProvider";
import { useEffect, useState } from "react";
import { Redirect, useRouter, type Href } from "expo-router";
import { Alert, Pressable, StyleSheet, Text, View } from "react-native";
import { AppScreen } from "@/components/AppScreen";
import { AppTabs, type AppTab } from "@/components/AppTabs";
import { AuthenticatedImage } from "@/components/AuthenticatedImage";
import { InfoBanner } from "@/components/InfoBanner";
import { PhotoPicker } from "@/components/PhotoPicker";
import { PrimaryButton } from "@/components/PrimaryButton";
import { ScreenTitle } from "@/components/ScreenTitle";
import { ThemeSelector } from "@/components/ThemeSelector";
import { fontFamily, radii, spacing } from "@/constants/theme";
import { usePhotoPicker } from "@/features/alerts/usePhotoPicker";
import { API_URL } from "@/features/api/apiClient";
import { useAuth } from "@/features/auth/AuthProvider";

const memberTabs: AppTab[] = [
  { href: "/member", label: "Alertas" },
  { href: "/leaderboard" as Href, label: "Destacados" },
  { href: "/member/new-alert", label: "Nueva" },
  { href: "/member/progress" as Href, label: "Progreso" },
  { href: "/member/profile", label: "Perfil" },
];

export function MemberProfileScreen() {
  const styles = useThemedStyles(createStyles);
  const router = useRouter();
  const { user, isRestoring, signOut, updateProfilePhoto, refreshUser } = useAuth();
  const {
    photoUri,
    error: photoPickerError,
    chooseFromLibrary,
    takePhoto,
    clearPhoto,
  } = usePhotoPicker();
  const userId = user?.id;
  const [photoError, setPhotoError] = useState("");
  const [photoMessage, setPhotoMessage] = useState("");
  const [isPhotoUpdating, setIsPhotoUpdating] = useState(false);
  const [showPhotoEditor, setShowPhotoEditor] = useState(false);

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

  const handleUpdatePhoto = async () => {
    if (!photoUri || isPhotoUpdating) return;
    setPhotoError("");
    setPhotoMessage("");
    setIsPhotoUpdating(true);
    try {
      const updateError = await updateProfilePhoto(photoUri);
      if (updateError) {
        setPhotoError(updateError);
        return;
      }
      clearPhoto();
      setShowPhotoEditor(false);
      setPhotoMessage(
        "Tu foto se envió para revisión. El resto de Fixly se habilitará cuando administración la apruebe.",
      );
    } catch (error) {
      setPhotoError(
        error instanceof Error ? error.message : "No pudimos actualizar tu foto.",
      );
    } finally {
      setIsPhotoUpdating(false);
    }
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

  const initials = user.name
    .split(" ")
    .slice(0, 2)
    .map((part) => part[0])
    .join("")
    .toUpperCase();

  return (
    <AppScreen footer={<AppTabs active="Perfil" tabs={memberTabs} />}>
      <ScreenTitle
        title="Perfil"
        subtitle="Administra tu cuenta y personaliza Fixly."
      />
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
          <Text style={styles.roleLabel}>Miembro de la institución</Text>
        </View>
      </View>
      {photoMessage ? (
        <Text accessibilityRole="alert" style={styles.photoMessage}>
          {photoMessage}
        </Text>
      ) : null}

      <View style={styles.accountCard}>
        <View style={styles.accountRow}>
          <Text style={styles.accountLabel}>Tipo de cuenta</Text>
          <Text style={styles.accountValue}>Miembro</Text>
        </View>
        <View style={styles.accountDivider} />
        <View style={styles.accountRow}>
          <Text style={styles.accountLabel}>Estado</Text>
          <Text style={styles.activeStatus}>Activa y verificada</Text>
        </View>
      </View>

      <View style={styles.section}>
        <View style={styles.sectionHeading}>
          <Text style={styles.sectionTitle}>Foto de perfil</Text>
          <Text style={styles.sectionDescription}>
            Mantén tu perfil reconocible para la comunidad.
          </Text>
        </View>
        <Pressable
          accessibilityRole="button"
          accessibilityState={{ expanded: showPhotoEditor }}
          onPress={() => {
            setPhotoError("");
            if (showPhotoEditor) {
              clearPhoto();
            }
            setShowPhotoEditor(!showPhotoEditor);
          }}
          style={({ pressed }) => [
            styles.photoToggle,
            pressed && styles.pressed,
          ]}
        >
          <Text style={styles.photoToggleText}>
            {showPhotoEditor ? "Cancelar cambio de foto" : "Actualizar foto"}
          </Text>
        </Pressable>
        {showPhotoEditor ? (
          <View style={styles.photoEditor}>
            <InfoBanner title="La foto debe aprobarse">
              Al cambiarla, administración revisará la nueva imagen. Mientras
              esté pendiente, algunas funciones de Fixly quedarán limitadas.
            </InfoBanner>
            <PhotoPicker
              emptyLabel="Elige una foto clara donde tu rostro se distinga"
              error={photoPickerError}
              onChooseFromLibrary={chooseFromLibrary}
              onRemove={clearPhoto}
              onTakePhoto={takePhoto}
              photoUri={photoUri}
            />
            {photoError ? (
              <Text accessibilityRole="alert" style={styles.photoError}>
                {photoError}
              </Text>
            ) : null}
            <PrimaryButton
              disabled={!photoUri}
              label="Enviar foto para revisión"
              loading={isPhotoUpdating}
              onPress={() => void handleUpdatePhoto()}
            />
          </View>
        ) : null}
      </View>

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Preferencias</Text>
        <ThemeSelector />
      </View>

      <InfoBanner title="Tu aporte, en un solo lugar">
        Consulta tus puntos, cierres aprobados y posición desde la pestaña
        Progreso. Tu perfil queda dedicado a tu cuenta y preferencias.
      </InfoBanner>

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
  roleLabel: {
    color: colors.primaryDark,
    fontFamily: fontFamily.semiBold,
    fontSize: 13,
  },
  accountCard: {
    gap: spacing.sm,
    borderRadius: radii.card,
    backgroundColor: colors.surface,
    padding: spacing.md,
  },
  accountRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    gap: spacing.sm,
  },
  accountLabel: {
    color: colors.textSecondary,
    fontFamily: fontFamily.regular,
    fontSize: 14,
  },
  accountValue: {
    color: colors.text,
    fontFamily: fontFamily.semiBold,
    fontSize: 14,
  },
  activeStatus: {
    color: colors.successText,
    fontFamily: fontFamily.semiBold,
    fontSize: 14,
  },
  accountDivider: {
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.border,
  },
  section: {
    gap: spacing.md,
  },
  sectionHeading: {
    gap: spacing.xs,
  },
  sectionDescription: {
    color: colors.textSecondary,
    fontFamily: fontFamily.regular,
    fontSize: 14,
    lineHeight: 20,
  },
  photoToggle: {
    minHeight: 48,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: colors.primary,
    borderRadius: radii.field,
    backgroundColor: colors.infoBackground,
  },
  photoToggleText: {
    color: colors.primaryDark,
    fontFamily: fontFamily.semiBold,
    fontSize: 15,
  },
  photoEditor: {
    gap: spacing.md,
  },
  sectionTitle: {
    color: colors.text,
    fontFamily: fontFamily.semiBold,
    fontSize: 20,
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
