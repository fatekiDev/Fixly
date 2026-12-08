import { useThemedStyles, type ThemeColors } from "@/features/theme/ThemeProvider";
import { useState } from "react";
import { useLocalSearchParams, useRouter } from "expo-router";
import { Alert, Pressable, StyleSheet, Text, View } from "react-native";
import { AlertBadge } from "@/components/AlertBadge";
import { AuthenticatedImage } from "@/components/AuthenticatedImage";
import { AppScreen } from "@/components/AppScreen";
import { InfoBanner } from "@/components/InfoBanner";
import { PrimaryButton } from "@/components/PrimaryButton";
import { ScreenTitle } from "@/components/ScreenTitle";
import { fontFamily, radii, spacing } from "@/constants/theme";
import type { AlertHistoryEntry, IssueAlert } from "@/types/alerts";
import { useAlerts } from "@/features/alerts/AlertProvider";

export function MemberAlertDetailScreen() {
  const styles = useThemedStyles(createStyles);
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { alerts, withdrawAlert } = useAlerts();
  const alert = alerts.find((item) => item.id === id);
  const [isWithdrawing, setIsWithdrawing] = useState(false);
  // Solo se puede retirar mientras nadie la ha revisado (misma regla que la API).
  const canWithdraw =
    alert?.status === "new" && alert.moderationStatus === "pending";

  const handleWithdraw = () => {
    if (!alert) return;
    Alert.alert(
      "Retirar alerta",
      "La alerta se eliminará y no podrá recuperarse.",
      [
        { text: "Cancelar", style: "cancel" },
        {
          text: "Retirar",
          style: "destructive",
          onPress: async () => {
            setIsWithdrawing(true);
            try {
              await withdrawAlert(alert.id);
              router.replace("/member");
            } catch (error) {
              Alert.alert(
                "No pudimos retirar la alerta",
                error instanceof Error ? error.message : "Inténtalo nuevamente.",
              );
            } finally {
              setIsWithdrawing(false);
            }
          },
        },
      ],
    );
  };

  return (
    <AppScreen>
      <Pressable onPress={() => router.replace("/member")} style={styles.back}>
        <Text style={styles.backText}>‹ Alertas</Text>
      </Pressable>
      {!alert ? (
        <View style={styles.empty}>
          <Text style={styles.emptyText}>No encontramos esta alerta.</Text>
        </View>
      ) : (
        <>
          {alert.photoUri ? (
            <AuthenticatedImage uri={alert.photoUri} style={styles.photoImage} />
          ) : (
            <View style={styles.photo}>
              <Text style={styles.photoText}>Foto del problema</Text>
            </View>
          )}
          <ScreenTitle title={alert.title} />
          <View style={styles.badges}>
            <AlertBadge kind="urgency" value={alert.urgency} />
            <AlertBadge kind="status" value={alert.status} />
          </View>
          <View style={styles.card}>
            <Text style={styles.location}>
              {alert.location} · {alert.building}
            </Text>
            <Text style={styles.meta}>
              Publicada {relativeDate(alert.createdAt)} · Dirigida a {alert.area}
            </Text>
            <Text style={styles.description}>{alert.description}</Text>
          </View>
          <View style={styles.card}>
            <Text style={styles.sectionTitle}>Seguimiento</Text>
            <Timeline alert={alert} />
          </View>
          <InfoBanner title="Puntos Fixly">
            {alert.status === "approved"
              ? "El cierre fue aprobado y ya sumaste 10 puntos."
              : "Ganarás +10 puntos cuando el administrador apruebe el cierre."}
          </InfoBanner>
          {canWithdraw ? (
            <PrimaryButton
              label="Retirar alerta"
              loading={isWithdrawing}
              onPress={handleWithdraw}
              variant="danger"
            />
          ) : null}
        </>
      )}
    </AppScreen>
  );
}

const EVENT_LABELS: Record<AlertHistoryEntry["type"], (entry: AlertHistoryEntry) => string> = {
  created: () => "Publicada",
  moderation_approved: () => "Aprobada por administración",
  moderation_declined: () => "Declinada por administración",
  accepted: (entry) => `Aceptada por ${entry.actorName}`,
  released: (entry) => `Liberada por ${entry.actorName}`,
  reassigned: (entry) => entry.note ?? "Derivada a otra área",
  resolved: (entry) => `Resuelta por ${entry.actorName}`,
  closure_approved: () => "Cierre aprobado · +10 puntos",
  closure_rejected: () => "Cierre rechazado: el encargado debe continuar",
};

const PENDING_STEPS: Partial<Record<IssueAlert["status"], string[]>> = {
  new: ["Aceptada por encargado", "Resuelta", "Cierre aprobado por el admin"],
  in_progress: ["Resuelta", "Cierre aprobado por el admin"],
  awaiting_review: ["Cierre aprobado por el admin"],
};

// Línea de tiempo: los pasos cumplidos vienen del historial embebido en la alerta
// (con fecha y responsable); los que faltan se muestran en gris.
function Timeline({ alert }: { alert: IssueAlert }) {
  const styles = useThemedStyles(createStyles);
  const steps = [
    ...alert.history.map((entry) => ({
      label: EVENT_LABELS[entry.type](entry),
      detail: dateTimeLabel(entry.at),
      complete: true,
    })),
    ...(PENDING_STEPS[alert.status] ?? []).map((label) => ({
      label,
      detail: "",
      complete: false,
    })),
  ];

  return (
    <View style={styles.timeline}>
      {steps.map((step, index) => (
        <View key={`${step.label}-${index}`} style={styles.timelineRow}>
          <View style={styles.timelineMarker}>
            <View style={[styles.dot, step.complete && styles.dotComplete]}>
              {step.complete ? <Text style={styles.check}>✓</Text> : null}
            </View>
            {index < steps.length - 1 ? (
              <View
                style={[
                  styles.connector,
                  step.complete && steps[index + 1].complete && styles.connectorComplete,
                ]}
              />
            ) : null}
          </View>
          <View style={styles.stepText}>
            <Text style={[styles.stepLabel, !step.complete && styles.stepPending]}>
              {step.label}
            </Text>
            {step.detail ? <Text style={styles.stepDetail}>{step.detail}</Text> : null}
          </View>
        </View>
      ))}
    </View>
  );
}

function dateTimeLabel(timestamp: number) {
  return new Date(timestamp).toLocaleString("es-CL", {
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function relativeDate(timestamp: number) {
  const minutes = Math.max(1, Math.floor((Date.now() - timestamp) / 60_000));
  if (minutes < 60) {
    return `hoy hace ${minutes} min`;
  }
  const hours = Math.floor(minutes / 60);
  if (hours < 24) {
    return `hace ${hours} h`;
  }
  const days = Math.floor(hours / 24);
  return days === 1 ? "ayer" : `hace ${days} días`;
}

function createStyles(colors: ThemeColors) {
  return StyleSheet.create({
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
  photo: {
    minHeight: 180,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: radii.card,
    backgroundColor: colors.border,
  },
  photoText: {
    color: colors.textSecondary,
    fontFamily: fontFamily.medium,
    fontSize: 16,
  },
  photoImage: {
    width: "100%",
    height: 190,
    borderRadius: radii.card,
    backgroundColor: colors.border,
  },
  badges: {
    flexDirection: "row",
    gap: spacing.sm,
  },
  card: {
    gap: spacing.sm,
    borderRadius: radii.card,
    backgroundColor: colors.surface,
    padding: spacing.md,
    shadowColor: colors.text,
    shadowOffset: { width: 0, height: 5 },
    shadowOpacity: 0.04,
    shadowRadius: 14,
    elevation: 2,
  },
  location: {
    color: colors.text,
    fontFamily: fontFamily.medium,
    fontSize: 16,
  },
  meta: {
    color: colors.textSecondary,
    fontFamily: fontFamily.regular,
    fontSize: 13,
  },
  description: {
    marginTop: spacing.xs,
    color: colors.text,
    fontFamily: fontFamily.regular,
    fontSize: 16,
    lineHeight: 24,
  },
  sectionTitle: {
    color: colors.text,
    fontFamily: fontFamily.semiBold,
    fontSize: 17,
  },
  timeline: {
    paddingTop: spacing.xs,
  },
  timelineRow: {
    flexDirection: "row",
    minHeight: 44,
    alignItems: "stretch",
    gap: spacing.sm,
  },
  timelineMarker: {
    width: 18,
    alignItems: "center",
  },
  dot: {
    width: 18,
    height: 18,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 9,
    backgroundColor: colors.border,
  },
  dotComplete: {
    backgroundColor: colors.primary,
  },
  check: {
    color: colors.primaryText,
    fontFamily: fontFamily.bold,
    fontSize: 11,
    lineHeight: 14,
  },
  connector: {
    flex: 1,
    width: 2,
    backgroundColor: colors.border,
  },
  connectorComplete: {
    backgroundColor: colors.primary,
  },
  stepText: {
    flex: 1,
    paddingBottom: spacing.sm,
  },
  stepDetail: {
    color: colors.textSecondary,
    fontFamily: fontFamily.regular,
    fontSize: 13,
  },
  stepLabel: {
    color: colors.text,
    fontFamily: fontFamily.regular,
    fontSize: 16,
  },
  stepPending: {
    color: colors.textSecondary,
  },
  empty: {
    borderRadius: radii.card,
    backgroundColor: colors.surface,
    padding: spacing.lg,
  },
  emptyText: {
    color: colors.textSecondary,
    fontFamily: fontFamily.regular,
    fontSize: 16,
  },
});
}
