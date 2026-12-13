import { useEffect, useState } from "react";
import { Modal, Pressable, StyleSheet, Text, View } from "react-native";
import { ContentState } from "@/components/ContentState";
import { fontFamily, radii, spacing } from "@/constants/theme";
import { apiRequest } from "@/features/api/apiClient";
import { useThemedStyles, type ThemeColors } from "@/features/theme/ThemeProvider";

type LeaderboardMember = {
  id: string;
  name: string;
  points: number;
  rank: number;
};

const medals: Record<number, string> = {
  1: "🥇",
  2: "🥈",
  3: "🥉",
};

export function MemberLeaderboard() {
  const styles = useThemedStyles(createStyles);
  const [members, setMembers] = useState<LeaderboardMember[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState("");
  const [showInfo, setShowInfo] = useState(false);
  const [reloadId, setReloadId] = useState(0);

  useEffect(() => {
    let active = true;
    apiRequest<{ members: LeaderboardMember[] }>("/api/users/members/leaderboard")
      .then((response) => {
        if (active) setMembers(response.members);
      })
      .catch((loadError: unknown) => {
        if (active) {
          setError(
            loadError instanceof Error
              ? loadError.message
              : "No pudimos cargar los miembros destacados.",
          );
        }
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });

    return () => {
      active = false;
    };
  }, [reloadId]);

  const retry = () => {
    setIsLoading(true);
    setError("");
    setReloadId((current) => current + 1);
  };
  const topThree = members.slice(0, 3);
  const podium = topThree.length === 3
    ? [topThree[1], topThree[0], topThree[2]]
    : topThree;

  return (
    <View style={styles.section}>
      <View style={styles.sectionHeader}>
        <View style={styles.headingCopy}>
          <Text style={styles.title}>Miembros destacados</Text>
          <Text style={styles.subtitle}>Ranking de esta institución</Text>
        </View>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Cómo se calculan los miembros destacados"
          onPress={() => setShowInfo(true)}
          style={styles.infoButton}
        >
          <Text style={styles.infoLabel}>?</Text>
        </Pressable>
      </View>

      {error ? (
        <View style={styles.errorCard}>
          <Text accessibilityRole="alert" style={styles.errorText}>{error}</Text>
          <Pressable accessibilityRole="button" onPress={retry} style={styles.retryButton}>
            <Text style={styles.retryLabel}>Intentar nuevamente</Text>
          </Pressable>
        </View>
      ) : isLoading ? (
        <ContentState type="loading" title="Cargando ranking" variant="user" />
      ) : members.length === 0 ? (
        <ContentState
          type="empty"
          title="Aún no hay miembros"
          description="Las cuentas de miembros aparecerán aquí."
          icon={{ ios: "person.2", android: "group", web: "group" }}
        />
      ) : (
        <>
          <View style={styles.podium}>
            {podium.map((member) => (
              <View
                key={member.id}
                style={[
                  styles.podiumCard,
                  member.rank === 1 && styles.firstPlaceCard,
                ]}
              >
                <Text style={styles.medal}>{medals[member.rank]}</Text>
                <View
                  style={[
                    styles.placeNumber,
                    member.rank === 1 && styles.firstPlaceNumber,
                    member.rank === 2 && styles.secondPlaceNumber,
                    member.rank === 3 && styles.thirdPlaceNumber,
                  ]}
                >
                  <Text style={styles.placeNumberText}>{member.rank}</Text>
                </View>
                <Text numberOfLines={2} style={styles.podiumName}>{member.name}</Text>
                <Text style={styles.podiumPoints}>
                  {member.points} {member.points === 1 ? "punto" : "puntos"}
                </Text>
              </View>
            ))}
          </View>

          {members.length > 3 ? (
            <View style={styles.rankingList}>
              {members.slice(3).map((member) => (
                <View key={member.id} style={styles.memberRow}>
                  <View style={styles.rankBadge}>
                    <Text style={styles.rankNumber}>{member.rank}</Text>
                  </View>
                  <Text numberOfLines={1} style={styles.memberName}>{member.name}</Text>
                  <Text style={styles.memberPoints}>{member.points} pts</Text>
                </View>
              ))}
            </View>
          ) : null}
        </>
      )}

      <Modal
        animationType="fade"
        onRequestClose={() => setShowInfo(false)}
        transparent
        visible={showInfo}
      >
        <View style={styles.modalBackdrop}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Cerrar información"
            onPress={() => setShowInfo(false)}
            style={styles.modalDismiss}
          />
          <View style={styles.infoModal}>
            <Text style={styles.modalTitle}>¿Cómo funciona el ranking?</Text>
            <Text style={styles.modalText}>
              Aquí aparecen los miembros destacados de esta institución. Cada
              reporte efectivo suma 10 puntos cuando administración aprueba su
              cierre. El puntaje es acumulado; también se muestran quienes aún
              tienen 0 puntos. Si hay empate, se ordenan alfabéticamente.
            </Text>
            <Pressable
              accessibilityRole="button"
              onPress={() => setShowInfo(false)}
              style={styles.closeButton}
            >
              <Text style={styles.closeLabel}>Entendido</Text>
            </Pressable>
          </View>
        </View>
      </Modal>
    </View>
  );
}

function createStyles(colors: ThemeColors) {
  return StyleSheet.create({
    section: {
      gap: spacing.md,
    },
    sectionHeader: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      gap: spacing.sm,
    },
    headingCopy: {
      flex: 1,
      gap: spacing.xs,
    },
    title: {
      color: colors.text,
      fontFamily: fontFamily.bold,
      fontSize: 22,
    },
    subtitle: {
      color: colors.textSecondary,
      fontFamily: fontFamily.regular,
      fontSize: 14,
    },
    infoButton: {
      width: 36,
      height: 36,
      alignItems: "center",
      justifyContent: "center",
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: 18,
      backgroundColor: colors.infoBackground,
    },
    infoLabel: {
      color: colors.primaryDark,
      fontFamily: fontFamily.bold,
      fontSize: 17,
    },
    podium: {
      flexDirection: "row",
      alignItems: "flex-end",
      gap: spacing.xs,
    },
    podiumCard: {
      flex: 1,
      minHeight: 150,
      alignItems: "center",
      justifyContent: "flex-end",
      gap: spacing.xs,
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: radii.card,
      backgroundColor: colors.surface,
      paddingHorizontal: spacing.xs,
      paddingVertical: spacing.md,
    },
    firstPlaceCard: {
      minHeight: 170,
      borderColor: colors.warning,
      backgroundColor: colors.warningBackground,
    },
    medal: {
      fontSize: 26,
    },
    placeNumber: {
      width: 30,
      height: 30,
      alignItems: "center",
      justifyContent: "center",
      borderRadius: 15,
    },
    firstPlaceNumber: {
      backgroundColor: "#E6AE24",
    },
    secondPlaceNumber: {
      backgroundColor: "#9AA7B7",
    },
    thirdPlaceNumber: {
      backgroundColor: "#B87945",
    },
    placeNumberText: {
      color: "#FFFFFF",
      fontFamily: fontFamily.bold,
      fontSize: 15,
    },
    podiumName: {
      width: "100%",
      color: colors.text,
      fontFamily: fontFamily.semiBold,
      fontSize: 13,
      textAlign: "center",
    },
    podiumPoints: {
      color: colors.primaryDark,
      fontFamily: fontFamily.bold,
      fontSize: 13,
      textAlign: "center",
    },
    rankingList: {
      overflow: "hidden",
      borderRadius: radii.card,
      backgroundColor: colors.surface,
      paddingHorizontal: spacing.md,
    },
    memberRow: {
      flexDirection: "row",
      alignItems: "center",
      gap: spacing.md,
      minHeight: 58,
      borderBottomWidth: StyleSheet.hairlineWidth,
      borderBottomColor: colors.border,
    },
    rankBadge: {
      width: 30,
      height: 30,
      alignItems: "center",
      justifyContent: "center",
      borderRadius: 15,
      backgroundColor: colors.neutralBackground,
    },
    rankNumber: {
      color: colors.textSecondary,
      fontFamily: fontFamily.semiBold,
      fontSize: 13,
    },
    memberName: {
      flex: 1,
      color: colors.text,
      fontFamily: fontFamily.medium,
      fontSize: 14,
    },
    memberPoints: {
      color: colors.primaryDark,
      fontFamily: fontFamily.semiBold,
      fontSize: 14,
    },
    errorCard: {
      gap: spacing.xs,
      borderRadius: radii.card,
      backgroundColor: colors.surface,
      padding: spacing.md,
    },
    errorText: {
      color: colors.dangerText,
      fontFamily: fontFamily.medium,
      fontSize: 14,
      lineHeight: 20,
    },
    retryButton: {
      alignSelf: "flex-start",
      minHeight: 44,
      justifyContent: "center",
    },
    retryLabel: {
      color: colors.primary,
      fontFamily: fontFamily.semiBold,
    },
    modalBackdrop: {
      flex: 1,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: "rgba(0,0,0,0.48)",
      padding: spacing.lg,
    },
    modalDismiss: {
      ...StyleSheet.absoluteFill,
    },
    infoModal: {
      width: "100%",
      maxWidth: 420,
      gap: spacing.md,
      borderRadius: radii.card,
      backgroundColor: colors.surface,
      padding: spacing.lg,
    },
    modalTitle: {
      color: colors.text,
      fontFamily: fontFamily.bold,
      fontSize: 21,
    },
    modalText: {
      color: colors.textSecondary,
      fontFamily: fontFamily.regular,
      fontSize: 15,
      lineHeight: 23,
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
  });
}
