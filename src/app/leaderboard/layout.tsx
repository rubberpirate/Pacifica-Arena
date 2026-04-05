import { ArenaAppShell } from "@/components/arena/app-shell";

export default function LeaderboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <ArenaAppShell>{children}</ArenaAppShell>;
}
