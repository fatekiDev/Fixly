import {
  Inter_400Regular,
  Inter_500Medium,
  Inter_600SemiBold,
  Inter_700Bold,
} from "@expo-google-fonts/inter";
import { useFonts } from "expo-font";
import { Stack } from "expo-router";
import { ActivityIndicator, StyleSheet, View } from "react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { AlertProvider } from "@/features/alerts/AlertProvider";
import { AuthProvider } from "@/features/auth/AuthProvider";
import { PushNotificationObserver } from "@/components/PushNotificationObserver";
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
        <AppShell fontsLoaded={fontsLoaded} fontError={fontError} />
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
    <AuthProvider>
      <AlertProvider>
        <PushNotificationObserver />
        <Stack
          screenOptions={{
            animation: "fade",
            headerShown: false,
            contentStyle: { backgroundColor: colors.background },
          }}
        />
      </AlertProvider>
    </AuthProvider>
  );
}

const styles = StyleSheet.create({
  loading: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
  },
});
