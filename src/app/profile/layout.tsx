import { ArenaAppShell } from "@/components/arena/app-shell";

export default function ProfileLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <ArenaAppShell>{children}</ArenaAppShell>;
}
