import {
  useTheme,
  useThemedStyles,
  type ThemeColors,
} from "@/features/theme/ThemeProvider";
import {
  Image,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { SymbolView } from "expo-symbols";
import { fontFamily, radii, spacing } from "@/constants/theme";

type PhotoPickerProps = {
  photoUri: string | null;
  error?: string;
  onChooseFromLibrary: () => void;
  onTakePhoto: () => void;
  onRemove?: () => void;
  emptyLabel?: string;
};

export function PhotoPicker({
  photoUri,
  error,
  onChooseFromLibrary,
  onTakePhoto,
  onRemove,
  emptyLabel = "Adjunta una foto del problema",
}: PhotoPickerProps) {
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);
  return (
    <View style={styles.container}>
      <View style={styles.preview}>
        {photoUri ? (
          <Image source={{ uri: photoUri }} resizeMode="cover" style={styles.image} />
        ) : (
          <Text style={styles.emptyLabel}>{emptyLabel}</Text>
        )}
      </View>
      <View style={styles.actions}>
        <Pressable
          accessibilityRole="button"
          onPress={onTakePhoto}
          hitSlop={8}
          style={styles.actionButton}
        >
          <Text style={styles.action}>Tomar foto</Text>
        </Pressable>
        <Pressable
          accessibilityRole="button"
          onPress={onChooseFromLibrary}
          hitSlop={8}
          style={styles.actionButton}
        >
          <Text style={styles.action}>Elegir de galería</Text>
        </Pressable>
      </View>
      {photoUri && onRemove ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Quitar foto seleccionada"
          onPress={onRemove}
          style={({ pressed }) => [
            styles.removeButton,
            pressed && styles.removePressed,
          ]}
        >
          <SymbolView
            name={{ ios: "trash", android: "delete", web: "delete" }}
            size={18}
            tintColor={colors.dangerText}
          />
          <Text style={styles.remove}>Quitar foto</Text>
        </Pressable>
      ) : null}
      {error ? <Text accessibilityRole="alert" style={styles.error}>{error}</Text> : null}
    </View>
  );
}

function createStyles(colors: ThemeColors) {
  return StyleSheet.create({
  container: {
    gap: spacing.sm,
  },
  preview: {
    minHeight: 180,
    overflow: "hidden",
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1.5,
    borderStyle: "dashed",
    borderColor: colors.border,
    borderRadius: radii.card,
    backgroundColor: colors.surface,
  },
  image: {
    width: "100%",
    height: 190,
  },
  emptyLabel: {
    color: colors.textSecondary,
    fontFamily: fontFamily.medium,
    fontSize: 16,
    textAlign: "center",
  },
  actions: {
    flexDirection: "row",
    gap: spacing.sm,
  },
  actionButton: {
    flex: 1,
    minHeight: 48,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: colors.primary,
    borderRadius: radii.field,
    backgroundColor: colors.infoBackground,
    paddingHorizontal: spacing.sm,
  },
  action: {
    color: colors.primaryDark,
    fontFamily: fontFamily.semiBold,
    fontSize: 14,
    textAlign: "center",
  },
  removeButton: {
    flexDirection: "row",
    alignItems: "center",
    alignSelf: "flex-end",
    gap: spacing.xs,
    minHeight: 48,
    justifyContent: "center",
    paddingVertical: spacing.xs,
    paddingHorizontal: spacing.sm,
  },
  removePressed: {
    opacity: 0.65,
  },
  remove: {
    color: colors.dangerText,
    fontFamily: fontFamily.semiBold,
    fontSize: 15,
  },
  error: {
    color: colors.dangerText,
    fontFamily: fontFamily.medium,
    fontSize: 16,
    lineHeight: 22,
  },
});
}
