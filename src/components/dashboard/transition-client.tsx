"use client";

import { useEffect, useState, useRef } from "react";
import { usePathname } from "next/navigation";
import ColumnTransition from "@/components/auth/ColumnTransition";
import { DashboardSidebar, DashboardMobileNav } from "@/components/dashboard/dashboard-sidebar";


export default function DashboardTransitionClient({
  children,
}: {
  children: React.ReactNode;
}) {
  const [showTransition, setShowTransition] = useState(false);
  const pathname = usePathname();
  const prevPathRef = useRef<string>(pathname);

  useEffect(() => {
    // Initial load transition
    const hasPlayed = sessionStorage.getItem("dashboardTransitionPlayed");
    if (!hasPlayed) {
      setShowTransition(true);
      sessionStorage.setItem("dashboardTransitionPlayed", "true");
    }
  }, []);

  useEffect(() => {
    // Trigger transition when moving between any dashboard pages
    const isDashboardPath = (path: string) => path.startsWith("/dashboard");

    if (
      pathname !== prevPathRef.current &&
      isDashboardPath(pathname) &&
      isDashboardPath(prevPathRef.current)
    ) {
      setShowTransition(true);
    }
    
    prevPathRef.current = pathname;
  }, [pathname]);

  const handleComplete = () => {
    setShowTransition(false);
  };

  return (
    <main className="min-h-dvh bg-[#232427] p-0 sm:p-2">
      <section className="mx-auto flex min-h-dvh w-full max-w-none flex-col overflow-hidden rounded-none bg-[#f1f2f4] lg:flex-row lg:h-[calc(100dvh-16px)] sm:min-h-[calc(100dvh-16px)] sm:rounded-2xl relative">
        {showTransition && <ColumnTransition onComplete={handleComplete} startCovered={false} />}
        
        <DashboardSidebar />

        <section className="w-full p-3 sm:p-4 lg:p-6 overflow-y-auto">
          <div className="mb-3 flex items-center justify-between gap-2 lg:hidden">
            <DashboardMobileNav />
          </div>
          {children}
        </section>
      </section>
    </main>
  );
}
