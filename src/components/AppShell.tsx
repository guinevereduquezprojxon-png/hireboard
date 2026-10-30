import { Link, useRouterState } from "@tanstack/react-router";
import { CalendarDays, KanbanSquare, Briefcase } from "lucide-react";
import { cn } from "@/lib/utils";

const nav = [
  { to: "/", label: "Interview Calendar", icon: CalendarDays },
  { to: "/candidates", label: "Candidate Tracking", icon: KanbanSquare },
] as const;

export function AppShell({ children }: { children: React.ReactNode }) {
  const path = useRouterState({ select: (r) => r.location.pathname });
  return (
    <div className="flex min-h-screen w-full">
      <aside className="sticky top-0 flex h-screen w-16 shrink-0 flex-col border-r bg-sidebar lg:w-60">
        <div className="flex h-14 items-center gap-2 px-4">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary text-primary-foreground">
            <Briefcase className="h-4 w-4" />
          </div>
          <span className="hidden font-semibold tracking-tight lg:inline">Hireboard</span>
        </div>
        <nav className="mt-2 flex flex-col gap-1 px-2">
          {nav.map((n) => {
            const active = path === n.to;
            return (
              <Link
                key={n.to}
                to={n.to}
                title={n.label}
                className={cn(
                  "flex items-center gap-3 rounded-md px-3 py-2 text-sm font-medium transition-colors",
                  active
                    ? "bg-card text-foreground shadow-soft border"
                    : "text-muted-foreground hover:bg-sidebar-accent hover:text-foreground border border-transparent",
                )}
              >
                <n.icon className="h-4 w-4 shrink-0" />
                <span className="hidden lg:inline">{n.label}</span>
              </Link>
            );
          })}
        </nav>
      </aside>
      <main className="min-w-0 flex-1">{children}</main>
    </div>
  );
}
