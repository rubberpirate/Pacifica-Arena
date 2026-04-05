import { ArenaAppShell } from "@/components/arena/app-shell";

export default function MarketsLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <ArenaAppShell>{children}</ArenaAppShell>;
}
