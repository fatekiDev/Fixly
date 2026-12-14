import { useThemedStyles, type ThemeColors } from "@/features/theme/ThemeProvider";
import { useState } from "react";
import { Redirect, useRouter, type Href } from "expo-router";
import {
  FlatList,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { AreaGuidanceButton } from "@/components/AreaGuidanceButton";
import { AppScreen } from "@/components/AppScreen";
import { AppTabs, type AppTab } from "@/components/AppTabs";
import { ContentState } from "@/components/ContentState";
import { FilterPills } from "@/components/FilterPills";
import { IssueCard } from "@/components/IssueCard";
import { PrimaryButton } from "@/components/PrimaryButton";
import { ScreenTitle } from "@/components/ScreenTitle";
import { fontFamily, spacing } from "@/constants/theme";
import { useAlerts } from "@/features/alerts/AlertProvider";
import { useAuth } from "@/features/auth/AuthProvider";
import type { AlertArea, IssueAlert } from "@/types/alerts";

type ModerationTab = "publications" | "closures";

const adminTabs: AppTab[] = [
  { href: "/admin", label: "Moderación" },
  { href: "/admin/users", label: "Usuarios" },
  { href: "/leaderboard" as Href, label: "Destacados" },
  { href: "/admin/profile", label: "Perfil" },
];

type AdminModerationScreenProps = {
  initialTab?: ModerationTab;
};

export function AdminModerationScreen({
  initialTab = "publications",
}: AdminModerationScreenProps) {
  const styles = useThemedStyles(createStyles);
  const router = useRouter();
  const { user } = useAuth();
  const { alerts, error, isLoading, moderateAlert, reassignPendingAlert } =
    useAlerts();
  const [selectedTab, setSelectedTab] = useState(initialTab);
  const [actionError, setActionError] = useState("");
  const [moderatingId, setModeratingId] = useState<string | null>(null);
  const publications = alerts.filter(
    (alert) =>
      alert.moderationStatus === "pending" && alert.status === "new",
  );
  const closures = alerts.filter((alert) => alert.status === "awaiting_review");
  const visibleAlerts = selectedTab === "publications" ? publications : closures;

  if (!user || user.role !== "admin") {
    return <Redirect href="/home" />;
  }

  const options = [
    { value: "publications" as const, label: `Publicaciones (${publications.length})` },
    { value: "closures" as const, label: `Cierres (${closures.length})` },
  ];

  const handleModerate = async (alertId: string, valid: boolean) => {
    if (moderatingId) return;
    setActionError("");
    setModeratingId(alertId);
    try {
      await moderateAlert(alertId, valid);
    } catch (moderationError) {
      setActionError(
        moderationError instanceof Error
          ? moderationError.message
          : "No pudimos revisar la publicación.",
      );
    } finally {
      setModeratingId(null);
    }
  };

  const handleReassign = async (alertId: string, area: AlertArea) => {
    if (moderatingId) return;
    setActionError("");
    setModeratingId(alertId);
    try {
      await reassignPendingAlert(alertId, area);
    } catch (reassignmentError) {
      setActionError(
        reassignmentError instanceof Error
          ? reassignmentError.message
          : "No pudimos corregir el área de la publicación.",
      );
    } finally {
      setModeratingId(null);
    }
  };

  return (
    <AppScreen
      footer={<AppTabs active="Moderación" tabs={adminTabs} />}
      scrollable={false}
    >
      <FlatList
        data={visibleAlerts}
        keyExtractor={(alert) => alert.id}
        ListEmptyComponent={
          error
            ? undefined
            : isLoading
              ? <ContentState type="loading" title="Cargando revisiones" />
              : (
                <ContentState
                  type="empty"
                  title={
                    selectedTab === "publications"
                      ? "Todo revisado"
                      : "No hay cierres pendientes"
                  }
                  description={
                    selectedTab === "publications"
                      ? "Ya revisaste todas las publicaciones."
                      : "Los cierres que necesitan revisión aparecerán aquí."
                  }
                  icon={{
                    ios: "checkmark.seal",
                    android: "verified_user",
                    web: "verified_user",
                  }}
                />
              )
        }
        ListHeaderComponent={
          <View style={styles.listHeader}>
            <ScreenTitle
              title="Moderación"
              subtitle="Revisa publicaciones y cierres de casos"
            />
            {selectedTab === "publications" ? (
              <>
                <View style={styles.areaHelpRow}>
                  <Text style={styles.areaHelpText}>
                    ¿Duda sobre el área correcta?
                  </Text>
                  <AreaGuidanceButton />
                </View>
                <Text style={styles.sectionHint}>
                  Solo aparecen publicaciones nuevas. Los casos que ya están en
                  gestión se revisan desde la pestaña Cierres.
                </Text>
              </>
            ) : null}
            <FilterPills
              onSelect={(value) => {
                setSelectedTab(value);
                router.replace(
                  value === "closures" ? "/admin/closures" : "/admin",
                );
              }}
              options={options}
              selected={selectedTab}
            />
            {actionError || error ? (
              <Text accessibilityRole="alert" style={styles.error}>
                {actionError || error}
              </Text>
            ) : null}
          </View>
        }
        renderItem={({ item }) =>
          selectedTab === "publications" ? (
            <IssueCard alert={item}>
              <PublicationActions
                alert={item}
                disabled={moderatingId !== null}
                loading={moderatingId === item.id}
                onModerate={(valid) => void handleModerate(item.id, valid)}
                onReassign={(area) => void handleReassign(item.id, area)}
              />
            </IssueCard>
          ) : (
            <IssueCard
              alert={item}
              onPress={() =>
                router.navigate({
                  pathname: "/admin/closure/[id]",
                  params: { id: item.id },
                })
              }
              showReporter
            />
          )
        }
        style={styles.list}
        contentContainerStyle={styles.listContent}
        showsVerticalScrollIndicator={false}
      />
    </AppScreen>
  );
}

const areas: AlertArea[] = ["Aseo", "TI", "Mantenimiento", "Construcción"];

function PublicationActions({
  alert,
  disabled,
  loading,
  onModerate,
  onReassign,
}: {
  alert: IssueAlert;
  disabled: boolean;
  loading: boolean;
  onModerate: (valid: boolean) => void;
  onReassign: (area: AlertArea) => void;
}) {
  const styles = useThemedStyles(createStyles);
  const [showAreas, setShowAreas] = useState(false);
  const [selectedArea, setSelectedArea] = useState<AlertArea>(alert.area);

  return (
    <View style={styles.actionPanel}>
      <View style={styles.actions}>
        <View style={styles.actionButton}>
          <PrimaryButton
            label="Declinar"
            onPress={() => onModerate(false)}
            variant="danger"
            disabled={disabled}
            loading={loading}
          />
        </View>
        <View style={styles.actionButton}>
          <PrimaryButton
            label="Es válida"
            onPress={() => onModerate(true)}
            disabled={disabled}
            loading={loading}
          />
        </View>
      </View>
      <Text style={styles.actionHint}>
        Si es falsa o duplicada, declínala. El registro queda en la bitácora.
      </Text>
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ expanded: showAreas }}
        disabled={disabled}
        onPress={() => {
          setSelectedArea(alert.area);
          setShowAreas((visible) => !visible);
        }}
        style={({ pressed }) => [
          styles.reassignToggle,
          pressed && styles.pressed,
          disabled && styles.disabled,
        ]}
      >
        <Text style={styles.reassignLabel}>Corregir área</Text>
      </Pressable>
      {showAreas ? (
        <View style={styles.areaPicker}>
          <Text style={styles.areaPickerTitle}>
            Área actual: {alert.area}. Elige la correcta:
          </Text>
          <View style={styles.areaChoices}>
            {areas.map((area) => (
              <Pressable
                accessibilityRole="button"
                accessibilityState={{ selected: selectedArea === area }}
                key={area}
                onPress={() => setSelectedArea(area)}
                style={[
                  styles.areaChoice,
                  selectedArea === area && styles.areaChoiceSelected,
                ]}
              >
                <Text
                  style={[
                    styles.areaChoiceText,
                    selectedArea === area && styles.areaChoiceTextSelected,
                  ]}
                >
                  {area}
                </Text>
              </Pressable>
            ))}
          </View>
          <PrimaryButton
            label={loading ? "Guardando área…" : "Guardar área"}
            disabled={disabled || selectedArea === alert.area}
            onPress={() => {
              onReassign(selectedArea);
              setShowAreas(false);
            }}
            variant="outline"
          />
        </View>
      ) : null}
    </View>
  );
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
  actions: {
    flexDirection: "row",
    gap: spacing.sm,
  },
  actionPanel: {
    gap: spacing.sm,
  },
  actionButton: {
    flex: 1,
  },
  actionHint: {
    color: colors.textSecondary,
    fontFamily: fontFamily.regular,
    fontSize: 13,
    lineHeight: 19,
  },
  reassignToggle: {
    minHeight: 44,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: colors.primary,
    borderRadius: 14,
    backgroundColor: colors.infoBackground,
  },
  reassignLabel: {
    color: colors.primaryDark,
    fontFamily: fontFamily.semiBold,
    fontSize: 15,
  },
  areaPicker: {
    gap: spacing.sm,
    borderRadius: 16,
    backgroundColor: colors.neutralBackground,
    padding: spacing.md,
  },
  areaPickerTitle: {
    color: colors.text,
    fontFamily: fontFamily.medium,
    fontSize: 14,
    lineHeight: 20,
  },
  areaChoices: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: spacing.xs,
  },
  areaChoice: {
    minHeight: 40,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 20,
    backgroundColor: colors.surface,
    paddingHorizontal: spacing.md,
  },
  areaChoiceSelected: {
    borderColor: colors.primary,
    backgroundColor: colors.infoBackground,
  },
  areaChoiceText: {
    color: colors.textSecondary,
    fontFamily: fontFamily.medium,
    fontSize: 14,
  },
  areaChoiceTextSelected: {
    color: colors.primaryDark,
    fontFamily: fontFamily.semiBold,
  },
  areaHelpRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: spacing.sm,
  },
  areaHelpText: {
    flex: 1,
    color: colors.textSecondary,
    fontFamily: fontFamily.medium,
    fontSize: 14,
  },
  sectionHint: {
    color: colors.textSecondary,
    fontFamily: fontFamily.regular,
    fontSize: 14,
    lineHeight: 20,
  },
  pressed: {
    opacity: 0.7,
  },
  disabled: {
    opacity: 0.6,
  },
  error: {
    color: colors.dangerText,
    fontFamily: fontFamily.medium,
    fontSize: 16,
  },
});
}
