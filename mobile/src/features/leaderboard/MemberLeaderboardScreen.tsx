import { Redirect, type Href } from "expo-router";
import { AppScreen } from "@/components/AppScreen";
import { AppTabs, type AppTab } from "@/components/AppTabs";
import { MemberLeaderboard } from "@/components/MemberLeaderboard";
import { useAuth } from "@/features/auth/AuthProvider";

const adminTabs: AppTab[] = [
  { href: "/admin" as Href, label: "Moderación" },
  { href: "/admin/users" as Href, label: "Usuarios" },
  { href: "/leaderboard" as Href, label: "Destacados" },
  { href: "/admin/profile" as Href, label: "Perfil" },
];

const managerTabs: AppTab[] = [
  { href: "/manager" as Href, label: "Bandeja" },
  { href: "/manager/history" as Href, label: "Bitácora" },
  { href: "/leaderboard" as Href, label: "Destacados" },
  { href: "/manager/profile" as Href, label: "Perfil" },
];

const memberTabs: AppTab[] = [
  { href: "/member" as Href, label: "Alertas" },
  { href: "/leaderboard" as Href, label: "Destacados" },
  { href: "/member/new-alert" as Href, label: "Nueva" },
  { href: "/member/progress" as Href, label: "Progreso" },
  { href: "/member/profile" as Href, label: "Perfil" },
];

export function MemberLeaderboardScreen() {
  const { user } = useAuth();

  if (!user) {
    return <Redirect href="/home" />;
  }

  const tabs =
    user.role === "admin"
      ? adminTabs
      : user.role === "manager"
        ? managerTabs
        : memberTabs;

  return (
    <AppScreen footer={<AppTabs active="Destacados" tabs={tabs} />}>
      <MemberLeaderboard />
    </AppScreen>
  );
}
