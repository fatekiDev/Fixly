import {
  Inter_400Regular,
  Inter_500Medium,
  Inter_600SemiBold,
  Inter_700Bold,
} from "@expo-google-fonts/inter";
import { useFonts } from "expo-font";
import { Stack, usePathname, useRouter } from "expo-router";
import { useEffect } from "react";
import { ActivityIndicator, StyleSheet, View } from "react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { PushNotificationObserver } from "@/components/PushNotificationObserver";
import { AlertProvider } from "@/features/alerts/AlertProvider";
import { AuthProvider, useAuth } from "@/features/auth/AuthProvider";
import { ThemeProvider, useTheme } from "@/features/theme/ThemeProvider";

export default function RootLayout() {
  const [fontsLoaded, fontError] = useFonts({
    Inter_400Regular,
    Inter_500Medium,
    Inter_600SemiBold,
    Inter_700Bold,
  });

  return (
    <SafeAreaProvider>
      <ThemeProvider>
        <AuthProvider>
          <AlertProvider>
            <AppShell fontsLoaded={fontsLoaded} fontError={fontError} />
          </AlertProvider>
        </AuthProvider>
      </ThemeProvider>
    </SafeAreaProvider>
  );
}

function AppShell({
  fontsLoaded,
  fontError,
}: {
  fontsLoaded: boolean;
  fontError: Error | null;
}) {
  const { colors } = useTheme();

  if (fontError) {
    throw fontError;
  }

  if (!fontsLoaded) {
    return (
      <View style={[styles.loading, { backgroundColor: colors.background }]}>
        <ActivityIndicator color={colors.primary} />
      </View>
    );
  }

  return (
    <>
      <ProfilePhotoGate />
      <PushNotificationObserver />
      <Stack
        screenOptions={{
          animation: "fade",
          headerShown: false,
          contentStyle: { backgroundColor: colors.background },
        }}
      />
    </>
  );
}

function ProfilePhotoGate() {
  const { user, isRestoring } = useAuth();
  const pathname = usePathname();
  const router = useRouter();
  const profilePhotoStatus = user?.profilePhotoStatus;

  useEffect(() => {
    if (
      !isRestoring &&
      user?.role === "member" &&
      profilePhotoStatus !== "approved" &&
      pathname !== "/member/profile"
    ) {
      router.replace("/member/profile");
    }
  }, [isRestoring, pathname, profilePhotoStatus, router, user?.role]);

  return null;
}

const styles = StyleSheet.create({
  loading: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
  },
});
