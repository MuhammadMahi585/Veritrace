"use client";

import { useEffect, useState, useRef, createContext, useContext } from "react";
import { usePathname } from "next/navigation";
import ColumnTransition from "@/components/auth/ColumnTransition";
import { DashboardSidebar, DashboardMobileNav } from "@/components/dashboard/dashboard-sidebar";

// Navigation context to manage the global loader
type NavigationContextType = {
  isNavigating: boolean;
  setIsNavigating: (val: boolean) => void;
};

const NavigationContext = createContext<NavigationContextType>({
  isNavigating: false,
  setIsNavigating: () => {},
});

export const useNavigationLoader = () => useContext(NavigationContext);

export default function DashboardTransitionClient({
  children,
}: {
  children: React.ReactNode;
}) {
  const [showTransition, setShowTransition] = useState(false);
  const [isNavigating, setIsNavigating] = useState(false);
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
      setIsNavigating(false); // Hide the global loader when path changes (new page starting)
    }
    
    prevPathRef.current = pathname;
  }, [pathname]);

  const handleComplete = () => {
    setShowTransition(false);
  };

  return (
    <NavigationContext.Provider value={{ isNavigating, setIsNavigating }}>
      <main className="min-h-dvh bg-[#232427] p-0 sm:p-2">
        <section className="mx-auto flex min-h-dvh w-full max-w-none flex-col overflow-hidden rounded-none bg-[#f1f2f4] lg:flex-row lg:h-[calc(100dvh-16px)] sm:min-h-[calc(100dvh-16px)] sm:rounded-2xl relative">
          
          {/* Global Navigation Loader Overlay */}
          {isNavigating && (
            <div className="fixed inset-0 z-[200] flex flex-col items-center justify-center bg-slate-900/40 backdrop-blur-md transition-all animate-in fade-in duration-300">
              <div className="flex flex-col items-center gap-4 rounded-3xl bg-white p-8 shadow-2xl">
                <div className="relative h-16 w-16">
                  <div className="absolute inset-0 rounded-full border-4 border-slate-100" />
                  <div className="absolute inset-0 rounded-full border-4 border-emerald-500 border-t-transparent animate-spin" />
                </div>
                <div className="text-center">
                  <p className="font-[var(--font-space-grotesk)] text-xl font-bold text-slate-900">Analyzing Data</p>
                  <p className="text-sm text-slate-500 font-medium">Navigating to detailed report...</p>
                </div>
              </div>
            </div>
          )}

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
    </NavigationContext.Provider>
  );
}
