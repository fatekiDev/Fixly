import { useState } from "react";
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { fontFamily, radii, spacing } from "@/constants/theme";
import { useThemedStyles, type ThemeColors } from "@/features/theme/ThemeProvider";
import type { AlertArea } from "@/types/alerts";

const guidance: { area: AlertArea; description: string; example: string }[] = [
  {
    area: "Aseo",
    description: "Limpieza, higiene, residuos y derrames. No incluye reparar instalaciones.",
    example: "Baño sucio, basurero rebalsado o líquido derramado.",
  },
  {
    area: "Mantenimiento",
    description: "Reparación y conservación de espacios, muebles e instalaciones.",
    example: "Puerta dañada, llave de agua con fuga o luminaria rota.",
  },
  {
    area: "TI",
    description: "Computadores, programas, conexión a internet y equipos tecnológicos.",
    example: "Proyector que no enciende o computador sin conexión.",
  },
  {
    area: "Construcción",
    description: "Daños estructurales u obras que requieren intervención de infraestructura.",
    example: "Grieta importante, cielo desprendido o piso con daño estructural.",
  },
];

export function AreaGuidanceButton() {
  const styles = useThemedStyles(createStyles);
  const [visible, setVisible] = useState(false);

  return (
    <>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Ayuda para elegir el área responsable"
        accessibilityHint="Muestra qué problemas corresponden a cada área."
        onPress={() => setVisible(true)}
        style={({ pressed }) => [styles.trigger, pressed && styles.pressed]}
      >
        <Text style={styles.triggerLabel}>?</Text>
      </Pressable>
      <Modal
        animationType="fade"
        onRequestClose={() => setVisible(false)}
        transparent
        visible={visible}
      >
        <View style={styles.backdrop}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Cerrar ayuda de áreas"
            onPress={() => setVisible(false)}
            style={styles.dismiss}
          />
          <View style={styles.modal}>
            <ScrollView
              contentContainerStyle={styles.content}
              showsVerticalScrollIndicator={false}
            >
              <Text style={styles.title}>¿Qué área corresponde?</Text>
              <Text style={styles.intro}>
                Elige según el tipo de problema. Aseo se encarga de limpiar;
                Mantenimiento, de reparar.
              </Text>
              {guidance.map((item) => (
                <View key={item.area} style={styles.area}>
                  <Text style={styles.areaTitle}>{item.area}</Text>
                  <Text style={styles.description}>{item.description}</Text>
                  <Text style={styles.example}>Ejemplo: {item.example}</Text>
                </View>
              ))}
              <Pressable
                accessibilityRole="button"
                onPress={() => setVisible(false)}
                style={({ pressed }) => [
                  styles.closeButton,
                  pressed && styles.pressed,
                ]}
              >
                <Text style={styles.closeLabel}>Entendido</Text>
              </Pressable>
            </ScrollView>
          </View>
        </View>
      </Modal>
    </>
  );
}

function createStyles(colors: ThemeColors) {
  return StyleSheet.create({
    trigger: {
      width: 36,
      height: 36,
      alignItems: "center",
      justifyContent: "center",
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: 18,
      backgroundColor: colors.infoBackground,
    },
    triggerLabel: {
      color: colors.primaryDark,
      fontFamily: fontFamily.bold,
      fontSize: 17,
    },
    backdrop: {
      flex: 1,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: "rgba(0, 0, 0, 0.55)",
      padding: spacing.lg,
    },
    dismiss: {
      ...StyleSheet.absoluteFill,
    },
    modal: {
      width: "100%",
      maxWidth: 440,
      maxHeight: "85%",
      borderRadius: radii.card,
      backgroundColor: colors.surface,
      padding: spacing.lg,
    },
    content: {
      gap: spacing.md,
    },
    title: {
      color: colors.text,
      fontFamily: fontFamily.bold,
      fontSize: 21,
    },
    intro: {
      color: colors.textSecondary,
      fontFamily: fontFamily.regular,
      fontSize: 15,
      lineHeight: 22,
    },
    area: {
      gap: spacing.xs,
      borderRadius: radii.field,
      backgroundColor: colors.infoBackground,
      padding: spacing.md,
    },
    areaTitle: {
      color: colors.primaryDark,
      fontFamily: fontFamily.semiBold,
      fontSize: 16,
    },
    description: {
      color: colors.text,
      fontFamily: fontFamily.regular,
      fontSize: 14,
      lineHeight: 20,
    },
    example: {
      color: colors.textSecondary,
      fontFamily: fontFamily.medium,
      fontSize: 13,
      lineHeight: 19,
    },
    closeButton: {
      minHeight: 48,
      alignItems: "center",
      justifyContent: "center",
      borderRadius: radii.field,
      backgroundColor: colors.primary,
    },
    closeLabel: {
      color: colors.primaryText,
      fontFamily: fontFamily.semiBold,
      fontSize: 15,
    },
    pressed: {
      opacity: 0.72,
    },
  });
}
