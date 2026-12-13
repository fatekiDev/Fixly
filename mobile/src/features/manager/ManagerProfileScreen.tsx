import { Redirect, useRouter, type Href } from "expo-router";
import { Alert, Pressable, StyleSheet, Text, View } from "react-native";
import { AppScreen } from "@/components/AppScreen";
import { AppTabs, type AppTab } from "@/components/AppTabs";
import { MemberLeaderboard } from "@/components/MemberLeaderboard";
import { ScreenTitle } from "@/components/ScreenTitle";
import { ThemeSelector } from "@/components/ThemeSelector";
import { fontFamily, radii, spacing } from "@/constants/theme";
import { useAuth } from "@/features/auth/AuthProvider";
import { useThemedStyles, type ThemeColors } from "@/features/theme/ThemeProvider";

const managerTabs: AppTab[] = [
  { href: "/manager", label: "Bandeja" },
  { href: "/manager/history", label: "Bitácora" },
  { href: "/manager/profile" as Href, label: "Perfil" },
];

export function ManagerProfileScreen() {
  const styles = useThemedStyles(createStyles);
  const router = useRouter();
  const { user, signOut } = useAuth();

  if (!user || user.role !== "manager" || !user.area) {
    return <Redirect href="/home" />;
  }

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
    <AppScreen footer={<AppTabs active="Perfil" tabs={managerTabs} />}>
      <ScreenTitle title="Mi perfil" subtitle="Tu identidad y espacio de trabajo" />
      <ThemeSelector />
      <View style={styles.profileCard}>
        <View style={styles.avatar}>
          <Text style={styles.initials}>{user.name.slice(0, 1).toUpperCase()}</Text>
        </View>
        <Text style={styles.name}>{user.name}</Text>
        <Text style={styles.email}>{user.email}</Text>
        <View style={styles.roleBadge}>
          <Text style={styles.role}>{`Encargado de ${user.area}`}</Text>
        </View>
        <Text style={styles.roleDescription}>
          Gestionas los reportes y cierres correspondientes a esta área.
        </Text>
      </View>
      <Pressable
        accessibilityRole="button"
        onPress={() => router.push("/manager/dashboard" as Href)}
        style={({ pressed }) => [styles.dashboardButton, pressed && styles.pressed]}
      >
        <View style={styles.dashboardIcon}>
          <Text style={styles.dashboardIconText}>▥</Text>
        </View>
        <View style={styles.dashboardCopy}>
          <Text style={styles.dashboardTitle}>Dashboard personal</Text>
          <Text style={styles.dashboardDescription}>
            Revisa tu actividad, tiempos y cierres con gráficos y filtros.
          </Text>
        </View>
        <Text style={styles.chevron}>›</Text>
      </Pressable>
      <MemberLeaderboard />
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
    profileCard: {
      alignItems: "center",
      gap: spacing.sm,
      borderRadius: radii.card,
      backgroundColor: colors.surface,
      padding: spacing.xl,
    },
    avatar: {
      width: 76,
      height: 76,
      alignItems: "center",
      justifyContent: "center",
      borderRadius: 38,
      backgroundColor: colors.infoBackground,
    },
    initials: {
      color: colors.primaryDark,
      fontFamily: fontFamily.bold,
      fontSize: 30,
    },
    name: {
      color: colors.text,
      fontFamily: fontFamily.bold,
      fontSize: 23,
      textAlign: "center",
    },
    email: {
      color: colors.textSecondary,
      fontFamily: fontFamily.regular,
      fontSize: 15,
      textAlign: "center",
    },
    roleBadge: {
      marginTop: spacing.xs,
      borderRadius: radii.pill,
      backgroundColor: colors.infoBackground,
      paddingHorizontal: spacing.lg,
      paddingVertical: spacing.sm,
    },
    role: {
      color: colors.primaryDark,
      fontFamily: fontFamily.bold,
      fontSize: 18,
      textAlign: "center",
    },
    roleDescription: {
      color: colors.textSecondary,
      fontFamily: fontFamily.regular,
      fontSize: 14,
      lineHeight: 21,
      textAlign: "center",
    },
    dashboardButton: {
      flexDirection: "row",
      alignItems: "center",
      gap: spacing.md,
      minHeight: 104,
      borderRadius: radii.card,
      backgroundColor: colors.primary,
      padding: spacing.md,
    },
    dashboardIcon: {
      width: 48,
      height: 48,
      alignItems: "center",
      justifyContent: "center",
      borderRadius: 16,
      backgroundColor: "rgba(255,255,255,0.18)",
    },
    dashboardIconText: {
      color: colors.primaryText,
      fontFamily: fontFamily.bold,
      fontSize: 27,
    },
    dashboardCopy: {
      flex: 1,
      gap: spacing.xs,
    },
    dashboardTitle: {
      color: colors.primaryText,
      fontFamily: fontFamily.bold,
      fontSize: 17,
    },
    dashboardDescription: {
      color: colors.primaryText,
      fontFamily: fontFamily.regular,
      fontSize: 13,
      lineHeight: 19,
      opacity: 0.88,
    },
    chevron: {
      color: colors.primaryText,
      fontFamily: fontFamily.regular,
      fontSize: 30,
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
    signOutText: {
      color: colors.dangerText,
      fontFamily: fontFamily.semiBold,
      fontSize: 16,
    },
    pressed: {
      opacity: 0.75,
    },
  });
}
