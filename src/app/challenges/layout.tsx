import { ArenaAppShell } from "@/components/arena/app-shell";

export default function ChallengesLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <ArenaAppShell>{children}</ArenaAppShell>;
}
