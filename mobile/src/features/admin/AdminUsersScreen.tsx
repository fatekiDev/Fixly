import { useThemedStyles, type ThemeColors } from "@/features/theme/ThemeProvider";
import { useCallback, useEffect, useState } from "react";
import { Redirect, type Href } from "expo-router";
import {
  FlatList,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { AppScreen } from "@/components/AppScreen";
import { AppTabs, type AppTab } from "@/components/AppTabs";
import { AuthenticatedImage } from "@/components/AuthenticatedImage";
import { ContentState } from "@/components/ContentState";
import { ScreenTitle } from "@/components/ScreenTitle";
import { fontFamily, radii, spacing } from "@/constants/theme";
import type { AuthUser } from "@/types/users";
import { ROLE_LABELS } from "@/types/users";
import { API_URL, apiRequest } from "@/features/api/apiClient";
import { useAuth } from "@/features/auth/AuthProvider";

const adminTabs: AppTab[] = [
  { href: "/admin", label: "Moderación" },
  { href: "/admin/users", label: "Usuarios" },
  { href: "/leaderboard" as Href, label: "Destacados" },
  { href: "/admin/profile", label: "Perfil" },
];

export function AdminUsersScreen() {
  const styles = useThemedStyles(createStyles);
  const { user } = useAuth();
  const [users, setUsers] = useState<AuthUser[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [reviewingUserId, setReviewingUserId] = useState<string | null>(null);
  const [error, setError] = useState("");

  const refreshUsers = useCallback(async () => {
    if (user?.role !== "admin") return;
    setIsLoading(true);
    setError("");
    try {
      const response = await apiRequest<{ users: AuthUser[] }>("/api/users");
      setUsers(response.users);
    } catch (loadError) {
      setError(
        loadError instanceof Error
          ? loadError.message
          : "No pudimos cargar los usuarios.",
      );
    } finally {
      setIsLoading(false);
    }
  }, [user]);

  const reviewPhoto = async (account: AuthUser, approved: boolean) => {
    setReviewingUserId(account.id);
    setError("");
    try {
      const response = await apiRequest<{ user: AuthUser }>(
        `/api/users/${encodeURIComponent(account.id)}/profile-photo-review`,
        { method: "POST", body: { approved } },
      );
      setUsers((currentUsers) =>
        currentUsers.map((current) =>
          current.id === account.id ? response.user : current,
        ),
      );
    } catch (reviewError) {
      setError(
        reviewError instanceof Error
          ? reviewError.message
          : "No pudimos revisar la foto de perfil.",
      );
    } finally {
      setReviewingUserId(null);
    }
  };

  useEffect(() => {
    queueMicrotask(() => {
      void refreshUsers();
    });
  }, [refreshUsers]);

  if (!user || user.role !== "admin") {
    return <Redirect href="/home" />;
  }

  return (
    <AppScreen
      footer={<AppTabs active="Usuarios" tabs={adminTabs} />}
      scrollable={false}
    >
      <FlatList
        data={users}
        keyExtractor={(account) => account.id}
        ListEmptyComponent={
          error
            ? undefined
            : isLoading
              ? <ContentState type="loading" title="Cargando usuarios" variant="user" />
              : (
                <ContentState
                  type="empty"
                  title="Todavía no hay usuarios"
                  description="Las cuentas registradas aparecerán aquí."
                  icon={{ ios: "person.2", android: "group", web: "group" }}
                />
              )
        }
        ListHeaderComponent={
          <View style={styles.listHeader}>
            <ScreenTitle
              title="Usuarios"
              subtitle={`${users.length} cuentas registradas`}
            />
            {error ? (
              <View style={styles.message}>
                <Text accessibilityRole="alert" style={styles.error}>
                  {error}
                </Text>
                <Pressable
                  accessibilityRole="button"
                  onPress={() => void refreshUsers()}
                  style={styles.retryButton}
                >
                  <Text style={styles.retry}>Intentar nuevamente</Text>
                </Pressable>
              </View>
            ) : null}
          </View>
        }
        renderItem={({ item: account }) => (
          <View style={styles.card}>
            {account.profilePhotoUrl ? (
              <AuthenticatedImage
                uri={`${API_URL}${account.profilePhotoUrl}`}
                style={styles.avatar}
              />
            ) : (
              <View style={styles.avatar}>
                <Text style={styles.initials}>{initials(account.name)}</Text>
              </View>
            )}
            <View style={styles.details}>
              <Text style={styles.name}>{account.name}</Text>
              <Text style={styles.email}>{account.email}</Text>
              <Text style={styles.role}>
                {ROLE_LABELS[account.role]}
                {account.role === "manager" && account.area
                  ? ` · ${account.area}`
                  : ""}
              </Text>
              {account.role === "member" ? (
                <View style={styles.photoReview}>
                  <Text style={styles.photoStatus}>
                    {photoStatusLabel(account.profilePhotoStatus)}
                    {account.profilePhotoStatus === "rejected" &&
                    account.profilePhotoReviewDeadline
                      ? ` · Hasta ${new Date(
                          account.profilePhotoReviewDeadline,
                        ).toLocaleDateString("es-CL")}`
                      : ""}
                  </Text>
                  {account.profilePhotoRejectionReason ? (
                    <Text style={styles.photoReason}>
                      {account.profilePhotoRejectionReason}
                    </Text>
                  ) : null}
                  {account.profilePhotoStatus === "pending" ? (
                    <View style={styles.reviewButtons}>
                      <Pressable
                        accessibilityRole="button"
                        disabled={reviewingUserId === account.id}
                        onPress={() => void reviewPhoto(account, true)}
                        style={styles.approveButton}
                      >
                        <Text style={styles.approveText}>Aprobar foto</Text>
                      </Pressable>
                      <Pressable
                        accessibilityRole="button"
                        disabled={reviewingUserId === account.id}
                        onPress={() => void reviewPhoto(account, false)}
                        style={styles.rejectButton}
                      >
                        <Text style={styles.rejectText}>Rechazar · 7 días</Text>
                      </Pressable>
                    </View>
                  ) : null}
                </View>
              ) : null}
            </View>
          </View>
        )}
        style={styles.list}
        contentContainerStyle={styles.listContent}
        showsVerticalScrollIndicator={false}
      />
    </AppScreen>
  );
}

function initials(name: string) {
  return name
    .split(" ")
    .slice(0, 2)
    .map((part) => part[0])
    .join("")
    .toUpperCase();
}

function photoStatusLabel(status: AuthUser["profilePhotoStatus"]) {
  switch (status) {
    case "pending":
      return "Foto pendiente de revisión";
    case "approved":
      return "Foto aprobada";
    case "rejected":
      return "Foto rechazada";
    case "deleting":
      return "Cuenta en proceso de eliminación";
    default:
      return "Sin foto de perfil";
  }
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
  message: {
    gap: spacing.sm,
    borderRadius: radii.card,
    backgroundColor: colors.surface,
    padding: spacing.md,
  },
  error: {
    color: colors.dangerText,
    fontFamily: fontFamily.medium,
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
  card: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    borderRadius: radii.card,
    backgroundColor: colors.surface,
    padding: spacing.md,
  },
  avatar: {
    width: 64,
    height: 64,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 24,
    backgroundColor: colors.infoBackground,
  },
  initials: {
    color: colors.primaryDark,
    fontFamily: fontFamily.semiBold,
  },
  details: {
    flex: 1,
    gap: spacing.xs,
  },
  name: {
    color: colors.text,
    fontFamily: fontFamily.semiBold,
    fontSize: 16,
  },
  email: {
    color: colors.textSecondary,
    fontFamily: fontFamily.regular,
    fontSize: 16,
  },
  role: {
    color: colors.primaryDark,
    fontFamily: fontFamily.medium,
    fontSize: 13,
  },
  photoReview: {
    gap: spacing.xs,
    marginTop: spacing.xs,
  },
  photoStatus: {
    color: colors.textSecondary,
    fontFamily: fontFamily.medium,
    fontSize: 14,
  },
  photoReason: {
    color: colors.dangerText,
    fontFamily: fontFamily.regular,
    fontSize: 14,
    lineHeight: 20,
  },
  reviewButtons: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: spacing.sm,
  },
  approveButton: {
    minHeight: 44,
    justifyContent: "center",
    borderRadius: radii.field,
    backgroundColor: colors.successBackground,
    paddingHorizontal: spacing.md,
  },
  approveText: {
    color: colors.successText,
    fontFamily: fontFamily.semiBold,
    fontSize: 14,
  },
  rejectButton: {
    minHeight: 44,
    justifyContent: "center",
    borderRadius: radii.field,
    backgroundColor: colors.dangerBackground,
    paddingHorizontal: spacing.md,
  },
  rejectText: {
    color: colors.dangerText,
    fontFamily: fontFamily.semiBold,
    fontSize: 14,
  },
});
}
