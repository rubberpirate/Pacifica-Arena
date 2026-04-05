import { ArenaAppShell } from "@/components/arena/app-shell";

export default function PortfolioLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <ArenaAppShell>{children}</ArenaAppShell>;
}
