import {
  useTheme,
  useThemedStyles,
  type ThemeColors,
} from "@/features/theme/ThemeProvider";
import { Image } from "expo-image";
import { StyleSheet, Text, View } from "react-native";
import { fontFamily } from "@/constants/theme";

export function BrandHeader() {
  const { scheme } = useTheme();
  const styles = useThemedStyles(createStyles);
  return (
    <View style={styles.container}>
      <Image
        accessibilityLabel="Logo de Fixly"
        contentFit="contain"
        source={
          scheme === "dark"
            ? require("../../assets/images/fixly-logo-horizontal-dark.png")
            : require("../../assets/images/fixly-logo-horizontal-cropped.png")
        }
        style={styles.logo}
      />
      <Text style={styles.tagline}>Tu comunidad, en buenas manos.</Text>
    </View>
  );
}

function createStyles(colors: ThemeColors) {
  return StyleSheet.create({
  container: {
    gap: 4,
    width: "100%",
  },
  logo: {
    width: 320,
    maxWidth: "100%",
    height: 136,
  },
  tagline: {
    color: colors.textSecondary,
    fontFamily: fontFamily.medium,
    fontSize: 16,
  },
});
}
