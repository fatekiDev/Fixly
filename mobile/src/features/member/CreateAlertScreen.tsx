import { useState } from "react";
import { Redirect, useRouter } from "expo-router";
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { AuthField } from "@/components/AuthField";
import { AreaGuidanceButton } from "@/components/AreaGuidanceButton";
import { PhotoPicker } from "@/components/PhotoPicker";
import { PrimaryButton } from "@/components/PrimaryButton";
import type { AlertArea, AlertUrgency } from "@/types/alerts";
import { fontFamily, radii, spacing } from "@/constants/theme";
import { useAlerts } from "@/features/alerts/AlertProvider";
import { usePhotoPicker } from "@/features/alerts/usePhotoPicker";
import { useAuth } from "@/features/auth/AuthProvider";
import { useTheme, useThemedStyles, type ThemeColors } from "@/features/theme/ThemeProvider";

const areas: AlertArea[] = ["Aseo", "TI", "Mantenimiento", "Construcción"];
const urgencies: { value: AlertUrgency; label: string }[] = [
  { value: "low", label: "Baja" },
  { value: "medium", label: "Media" },
  { value: "high", label: "Alta" },
];
const urgencyGuidance: Record<
  AlertUrgency,
  { description: string; example: string }
> = {
  low: {
    description: "Es un detalle menor, sin riesgo inmediato y que no impide el uso normal.",
    example: "Una silla con un tornillo suelto.",
  },
  medium: {
    description: "Afecta parcialmente el uso y requiere atención, pero no hay un riesgo inmediato.",
    example: "Una llave que gotea o una impresora que no funciona.",
  },
  high: {
    description: "Existe riesgo para las personas o se bloquea un espacio o servicio importante.",
    example: "Un cable expuesto, una fuga importante o una salida bloqueada.",
  },
};

type SelectionTone = {
  background: string;
  border: string;
  selectedBackground: string;
  selectedBorder: string;
  text: string;
  selectedText: string;
};

export function CreateAlertScreen() {
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);
  const { areaTones, urgencyTones } = createSelectionTones(colors);
  const router = useRouter();
  const { user } = useAuth();
  const { createAlert, error: apiError } = useAlerts();
  const { photoUri, error: photoError, chooseFromLibrary, takePhoto, clearPhoto } =
    usePhotoPicker();
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [location, setLocation] = useState("");
  const [building, setBuilding] = useState("");
  const [area, setArea] = useState<AlertArea>("Mantenimiento");
  const [urgency, setUrgency] = useState<AlertUrgency>("medium");
  const [showUrgencyHelp, setShowUrgencyHelp] = useState(false);
  const [error, setError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  if (!user) {
    return <Redirect href="/" />;
  }

  const handlePublish = async () => {
    if (isSubmitting) return;
    if (!title.trim() || !description.trim()) {
      setError("Completa el título y la descripción para publicar.");
      return;
    }
    // Mismas reglas que valida la base de datos ($jsonSchema de alerts).
    if (title.trim().length < 4) {
      setError("El título debe tener al menos 4 caracteres.");
      return;
    }
    if (description.trim().length < 10) {
      setError("Describe el problema con al menos 10 caracteres.");
      return;
    }
    if (location.trim().length < 2 || building.trim().length < 2) {
      setError("Indica dónde está el problema: lugar y edificio.");
      return;
    }

    setIsSubmitting(true);
    const alert = await createAlert(
      {
        title: title.trim(),
        description: description.trim(),
        area,
        urgency,
        location: location.trim(),
        building: building.trim(),
        photoUri: photoUri ?? undefined,
      },
      user,
    );
    setIsSubmitting(false);
    if (!alert) {
      setError("");
      return;
    }
    router.replace({ pathname: "/member/alert/[id]", params: { id: alert.id } });
  };

  return (
    <SafeAreaView edges={["top", "bottom"]} style={styles.safeArea}>
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : undefined}
        style={styles.flex}
      >
        <ScrollView
          contentContainerStyle={styles.content}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <Pressable
            onPress={() => router.replace("/member")}
            style={styles.back}
          >
            <Text style={styles.backText}>‹ Cancelar</Text>
          </Pressable>
          <Text style={styles.heading}>Nueva alerta</Text>
          <PhotoPicker
            error={photoError}
            onChooseFromLibrary={chooseFromLibrary}
            onRemove={clearPhoto}
            onTakePhoto={takePhoto}
            photoUri={photoUri}
          />
          <AuthField
            label="Título"
            onChangeText={setTitle}
            placeholder="Ej: Silla sin pernos"
            value={title}
          />
          <View style={styles.field}>
            <Text style={styles.label}>Descripción</Text>
            <TextInput
              accessibilityLabel="Descripción"
              multiline
              onChangeText={setDescription}
              placeholder="Describe el problema con detalle..."
              placeholderTextColor={colors.textSecondary}
              selectionColor={colors.primary}
              style={styles.description}
              textAlignVertical="top"
              value={description}
            />
          </View>
          <AuthField
            label="Lugar"
            maxLength={120}
            onChangeText={setLocation}
            placeholder="Ej: Sala 201, baño del primer piso"
            value={location}
          />
          <AuthField
            label="Edificio"
            maxLength={120}
            onChangeText={setBuilding}
            placeholder="Ej: Pabellón de Aulas A"
            value={building}
          />
          <View style={styles.field}>
            <View style={styles.areaHeader}>
              <Text style={styles.label}>Área responsable</Text>
              <AreaGuidanceButton />
            </View>
            <View style={styles.chips}>
              {areas.map((item) => {
                const selected = item === area;
                const tone = areaTones[item];
                return (
                  <Pressable
                    accessibilityRole="button"
                    accessibilityState={{ selected }}
                    key={item}
                    onPress={() => setArea(item)}
                    style={[
                      styles.chip,
                      {
                        backgroundColor: selected
                          ? tone.selectedBackground
                          : tone.background,
                        borderColor: selected ? tone.selectedBorder : tone.border,
                      },
                    ]}
                  >
                    <Text
                      style={[
                        styles.chipText,
                        { color: selected ? tone.selectedText : tone.text },
                        selected && styles.chipTextSelected,
                      ]}
                    >
                      {item}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </View>
          <View style={styles.field}>
            <View style={styles.urgencyHeader}>
              <Text style={styles.label}>Urgencia</Text>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Ayuda sobre los niveles de urgencia"
                accessibilityHint="Muestra qué significan los niveles baja, media y alta."
                hitSlop={8}
                onPress={() => setShowUrgencyHelp(true)}
                style={({ pressed }) => [
                  styles.urgencyHelpButton,
                  pressed && styles.urgencyHelpButtonPressed,
                ]}
              >
                <Text style={styles.urgencyHelpMark}>?</Text>
              </Pressable>
            </View>
            <View style={styles.urgencyPicker}>
              {urgencies.map((item) => {
                const selected = item.value === urgency;
                const tone = urgencyTones[item.value];
                return (
                  <Pressable
                    accessibilityRole="button"
                    accessibilityState={{ selected }}
                    key={item.value}
                    onPress={() => setUrgency(item.value)}
                    style={[
                      styles.urgencyOption,
                      {
                        backgroundColor: selected
                          ? tone.selectedBackground
                          : tone.background,
                        borderColor: selected ? tone.selectedBorder : tone.border,
                      },
                    ]}
                  >
                    <Text
                      style={[
                        styles.urgencyText,
                        { color: selected ? tone.selectedText : tone.text },
                        selected && styles.urgencyTextSelected,
                      ]}
                    >
                      {item.label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </View>
          {error || apiError ? (
            <Text accessibilityRole="alert" style={styles.error}>
              {error || apiError}
            </Text>
          ) : null}
          <PrimaryButton
            label="Publicar alerta"
            loading={isSubmitting}
            onPress={handlePublish}
          />
        </ScrollView>
      </KeyboardAvoidingView>
      <Modal
        animationType="fade"
        onRequestClose={() => setShowUrgencyHelp(false)}
        transparent
        visible={showUrgencyHelp}
      >
        <View style={styles.helpModalBackdrop}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Cerrar ayuda sobre urgencia"
            onPress={() => setShowUrgencyHelp(false)}
            style={styles.helpModalDismiss}
          />
          <View style={styles.helpModal}>
            <ScrollView
              contentContainerStyle={styles.helpModalContent}
              showsVerticalScrollIndicator={false}
            >
              <Text style={styles.helpModalTitle}>¿Cómo elegir la urgencia?</Text>
              {urgencies.map((item) => {
                const tone = urgencyTones[item.value];
                const guidance = urgencyGuidance[item.value];
                return (
                  <View key={item.value} style={styles.helpLevel}>
                    <Text style={[styles.helpLevelTitle, { color: tone.selectedText }]}>
                      {item.label}
                    </Text>
                    <Text style={styles.helpLevelDescription}>
                      {guidance.description}
                    </Text>
                    <Text style={styles.helpLevelExample}>
                      Ejemplo: {guidance.example}
                    </Text>
                  </View>
                );
              })}
              <PrimaryButton
                label="Entendido"
                onPress={() => setShowUrgencyHelp(false)}
                variant="outline"
              />
            </ScrollView>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

function createSelectionTones(colors: ThemeColors) {
  const tone = (text: string, background: string): SelectionTone => ({
    background,
    border: colors.border,
    selectedBackground: background,
    selectedBorder: text,
    text,
    selectedText: text,
  });

  return {
    areaTones: {
      Aseo: tone(colors.successText, colors.successBackground),
      TI: tone(colors.accentText, colors.infoBackground),
      Mantenimiento: tone(colors.primaryDark, colors.infoBackground),
      Construcción: tone(colors.warningText, colors.warningBackground),
    } satisfies Record<AlertArea, SelectionTone>,
    urgencyTones: {
      low: tone(colors.successText, colors.successBackground),
      medium: tone(colors.warningText, colors.warningBackground),
      high: tone(colors.dangerText, colors.dangerBackground),
    } satisfies Record<AlertUrgency, SelectionTone>,
  };
}

function createStyles(colors: ThemeColors) {
  return StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: colors.background,
  },
  flex: {
    flex: 1,
  },
  content: {
    alignSelf: "center",
    flexGrow: 1,
    gap: spacing.md,
    maxWidth: 520,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.md,
    paddingBottom: spacing.xl,
    width: "100%",
  },
  back: {
    alignSelf: "flex-start",
    minHeight: 48,
    justifyContent: "center",
    paddingVertical: spacing.xs,
  },
  backText: {
    color: colors.primary,
    fontFamily: fontFamily.medium,
    fontSize: 16,
  },
  heading: {
    color: colors.text,
    fontFamily: fontFamily.bold,
    fontSize: 32,
    letterSpacing: -0.8,
  },
  field: {
    gap: spacing.sm,
  },
  areaHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: spacing.sm,
  },
  label: {
    color: colors.text,
    fontFamily: fontFamily.medium,
    fontSize: 15,
  },
  urgencyHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  urgencyHelpButton: {
    width: 32,
    height: 32,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: colors.primary,
    borderRadius: radii.pill,
    backgroundColor: colors.infoBackground,
  },
  urgencyHelpButtonPressed: {
    opacity: 0.65,
  },
  urgencyHelpMark: {
    color: colors.primaryDark,
    fontFamily: fontFamily.semiBold,
    fontSize: 17,
    lineHeight: 20,
  },
  helpModalBackdrop: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(0, 0, 0, 0.55)",
    padding: spacing.lg,
  },
  helpModalDismiss: {
    ...StyleSheet.absoluteFill,
  },
  helpModal: {
    width: "100%",
    maxWidth: 480,
    maxHeight: "85%",
    borderRadius: radii.card,
    backgroundColor: colors.surface,
    padding: spacing.md,
  },
  helpModalContent: {
    gap: spacing.md,
  },
  helpModalTitle: {
    color: colors.text,
    fontFamily: fontFamily.bold,
    fontSize: 21,
  },
  helpLevel: {
    gap: spacing.xs,
    borderRadius: radii.field,
    backgroundColor: colors.neutralBackground,
    padding: spacing.md,
  },
  helpLevelTitle: {
    fontFamily: fontFamily.semiBold,
    fontSize: 16,
  },
  helpLevelDescription: {
    color: colors.text,
    fontFamily: fontFamily.regular,
    fontSize: 15,
    lineHeight: 22,
  },
  helpLevelExample: {
    color: colors.textSecondary,
    fontFamily: fontFamily.medium,
    fontSize: 14,
    lineHeight: 20,
  },
  description: {
    minHeight: 120,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.field,
    backgroundColor: colors.surface,
    padding: spacing.md,
    color: colors.text,
    fontFamily: fontFamily.regular,
    fontSize: 16,
  },
  chips: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: spacing.sm,
  },
  chip: {
    minHeight: 48,
    justifyContent: "center",
    borderWidth: 1,
    borderRadius: radii.pill,
    paddingHorizontal: spacing.md,
  },
  chipText: {
    fontFamily: fontFamily.medium,
    fontSize: 14,
  },
  chipTextSelected: {
    fontFamily: fontFamily.semiBold,
  },
  urgencyPicker: {
    flexDirection: "row",
    gap: spacing.sm,
  },
  urgencyOption: {
    flex: 1,
    minHeight: 48,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderRadius: 14,
    paddingHorizontal: spacing.xs,
  },
  urgencyText: {
    fontFamily: fontFamily.medium,
    fontSize: 14,
  },
  urgencyTextSelected: {
    fontFamily: fontFamily.semiBold,
  },
  error: {
    color: colors.dangerText,
    fontFamily: fontFamily.medium,
    fontSize: 16,
  },
});
}
