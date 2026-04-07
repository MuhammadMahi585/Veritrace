"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useDispatch, useSelector } from "react-redux";
import { useEffect, useState } from "react";
import { logoutUser } from "@/store/slices/authSlice";
import { AppDispatch, RootState } from "@/store/store";
import { SiteLogo } from "@/components/common/site-logo";
import {
  ChartBarSquareIcon,
  GlobeAltIcon,
  ComputerDesktopIcon,
  MagnifyingGlassIcon,
  ChartPieIcon,
  Squares2X2Icon,
  ClockIcon,
  Cog6ToothIcon,
  UsersIcon,
  UserIcon,
  UserCircleIcon,
  ArrowRightStartOnRectangleIcon,
  Bars3Icon,
  XMarkIcon,
} from "@heroicons/react/24/outline";
import axios from "axios";
import { useNavigationLoader } from "@/components/dashboard/transition-client";

type Props = {
  fullName?: string;
  role?: string;
};

const NAV_LINKS = [
  { name: "Overview", href: "/dashboard", icon: ChartBarSquareIcon },
  { name: "Trends", href: "/dashboard/trend", icon: GlobeAltIcon },
  { name: "Clusters", href: "/dashboard/cluster", icon: Squares2X2Icon },
  { name: "Search", href: "/dashboard/search", icon: MagnifyingGlassIcon },
  { name: "Sentiment", href: "/dashboard/sentiment", icon: ChartPieIcon },
];

const GENERAL_LINKS = [
  { name: "About", href: "/dashboard/about", icon: ClockIcon },
  { name: "Profile", href: "/dashboard/profile", icon: UserIcon },
];

const ADMIN_LINKS = [
  { name: "Manage Users", href: "/dashboard/admin/users", icon: UsersIcon },
  { name: "Add User", href: "/dashboard/admin/add-user", icon: UsersIcon },
];

export function DashboardSidebar({ fullName: propFullName, role: propRole }: Props) {
  const pathname = usePathname();
  const router = useRouter();
  const dispatch = useDispatch<AppDispatch>();
  const { isNavigating, setIsNavigating } = useNavigationLoader();
  const [loadingLogout, setLoadingLogout] = useState(false);
  const [pfpUrl, setPfpUrl] = useState<string | null>(null);

  // Get user info from Redux as fallback
  const user = useSelector((state: RootState) => state.auth.user);
  const fullName = propFullName || user?.name || "User";
  const role = propRole || user?.role || "user";

  useEffect(() => {
    const fetchProfile = async () => {
      try {
        const res = await axios.get("/api/profile", { withCredentials: true });
        if (res.data && res.data.pfpUrl) {
          setPfpUrl(res.data.pfpUrl);
        }
      } catch (err) {
        console.error("Sidebar: Failed to fetch profile", err);
      }
    };
    fetchProfile();
  }, []);

  const onLogout = async () => {
    setLoadingLogout(true);
    await dispatch(logoutUser());
    router.push("/login");
  };

  const renderLink = (item: { name: string; href: string; icon: any }) => {
    const isActive = pathname === item.href;
    const Icon = item.icon;
    
    const handleNavItemClick = (e: React.MouseEvent) => {
      e.preventDefault();
      if (isActive || isNavigating) {
        return;
      }
      setIsNavigating(true);
      // Tiny delay to allow React state update to render the loader
      setTimeout(() => {
        router.push(item.href);
      }, 10);
    };

    return (
      <a
        key={item.name}
        href={item.href}
        onClick={handleNavItemClick}
        className={`flex items-center gap-3 rounded-lg px-3 py-2 transition ${
          isActive
            ? "bg-white/10 text-white shadow-inner"
            : "text-emerald-50/90 hover:bg-white/8 active:bg-white/10"
        } ${isNavigating ? "opacity-50 cursor-not-allowed" : "cursor-pointer"}`}
      >
        <Icon className="h-5 w-5" />
        {item.name}
      </a>
    );
  };

  return (
    <aside className="hidden w-[260px] shrink-0 overflow-y-auto [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden bg-gradient-to-b from-[#00130f] via-[#003526] to-[#00120f] px-6 py-8 text-white lg:flex lg:flex-col">
      <SiteLogo className="h-20 w-auto" width={300} height={100} />
      
      <p className="mt-10 text-sm uppercase tracking-[0.22em] text-emerald-100/70">Menu</p>
      <nav className="mt-4 space-y-2 text-[18px]">
        {NAV_LINKS.map(renderLink)}
      </nav>

      <div className="my-8 border-t border-emerald-100/20" />
      
      <p className="text-sm uppercase tracking-[0.22em] text-emerald-100/70">General</p>
      <nav className="mt-4 space-y-2 text-[18px]">
        {GENERAL_LINKS.map(renderLink)}
      </nav>

      {role === "admin" && (
        <>
          <div className="my-8 border-t border-emerald-100/20" />
          <p className="text-sm uppercase tracking-[0.22em] text-emerald-100/70">Administrator</p>
          <nav className="mt-4 space-y-2 text-[18px]">
            {ADMIN_LINKS.map(renderLink)}
          </nav>
        </>
      )}

      <div className="mt-5 border-t border-emerald-100/20 pt-5">
        <p className="mb-2 text-xs uppercase tracking-[0.18em] text-emerald-100/70">Signed In</p>
        <div className="flex items-center gap-3">
          {pfpUrl ? (
            <img src={pfpUrl} alt="Avatar" className="h-10 w-10 rounded-full border-2 border-emerald-500/50 object-cover" />
          ) : (
            <div className="flex h-10 w-10 items-center justify-center rounded-full bg-emerald-500/20 border-2 border-emerald-500/50">
              <UserCircleIcon className="h-6 w-6 text-emerald-100/70" />
            </div>
          )}
          <p className="text-sm font-medium text-white/90 truncate">{fullName}</p>
        </div>
        <button
          className="mt-4 inline-flex w-full text-center flex justify-center items-center gap-2 rounded-lg bg-red-500/20 px-3 py-2 text-sm text-red-100 transition hover:bg-red-500/30"
          onClick={onLogout}
          disabled={loadingLogout}
        >
          <ArrowRightStartOnRectangleIcon className="h-4 w-4" />
          {loadingLogout ? "Signing out..." : "Sign out"}
        </button>
      </div>
    </aside>
  );
}

export function DashboardMobileNav({ role: propRole, fullName: propFullName }: { role?: string; fullName?: string }) {
  const pathname = usePathname();
  const router = useRouter();
  const { isNavigating, setIsNavigating } = useNavigationLoader();
  const [isOpen, setIsOpen] = useState(false);
  const user = useSelector((state: RootState) => state.auth.user);
  const reduxNavStyle = user?.mobileNavStyle;
  const role = propRole || user?.role || "user";
  const fullName = propFullName || user?.name || "User";
  const [navStyle, setNavStyle] = useState<"hamburger" | "horizontal">("hamburger");

  // Sync local state with Redux for instant updates
  useEffect(() => {
    if (reduxNavStyle) {
      setNavStyle(reduxNavStyle);
    }
  }, [reduxNavStyle]);

  // Close menu when pathname changes
  useEffect(() => {
    setIsOpen(false);
  }, [pathname]);

  // Initial fetch as fallback
  useEffect(() => {
    if (!reduxNavStyle) {
      const fetchStyle = async () => {
        try {
          const res = await axios.get("/api/profile", { withCredentials: true });
          if (res.data && res.data.mobileNavStyle) {
            setNavStyle(res.data.mobileNavStyle);
          }
        } catch (err) {
          console.error("MobileNav: Failed to fetch profile style", err);
        }
      };
      fetchStyle();
    }
  }, [reduxNavStyle]);

  const renderLink = (item: { name: string; href: string; icon: any }) => {
    const isActive = pathname === item.href;
    const Icon = item.icon;

    const handleMobileClick = (e: React.MouseEvent) => {
      e.preventDefault();
      if (isActive || isNavigating) {
        return;
      }
      setIsOpen(false);
      setIsNavigating(true);
      // Tiny delay to ensure UI updates before browser starts navigation tasks
      setTimeout(() => {
        router.push(item.href);
      }, 50);
    };

    return (
      <a
        key={item.name}
        href={item.href}
        onClick={handleMobileClick}
        className={`flex items-center gap-3 rounded-xl px-4 py-3 transition-all duration-200 ${
          isActive
            ? "bg-emerald-600 text-white shadow-lg shadow-emerald-600/20"
            : "text-slate-600 hover:bg-slate-100 active:bg-slate-200"
        } ${isNavigating ? "opacity-50 cursor-not-allowed" : "cursor-pointer"}`}
      >
        <Icon className="h-5 w-5" />
        <span className="font-medium">{item.name}</span>
      </a>
    );
  };

  if (navStyle === "horizontal") {
    // Generate flat list for horizontal nav
    const allLinks = [...NAV_LINKS, ...GENERAL_LINKS];
    if (role === "admin") {
      allLinks.push(...ADMIN_LINKS);
    }

    return (
      <nav className="flex w-full items-center gap-2 overflow-x-auto rounded-2xl border border-slate-200 bg-white p-2 text-sm lg:hidden [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden shadow-sm">
        {allLinks.map((item) => {
          const isActive = pathname === item.href;
          
          const handleHorizontalClick = (e: React.MouseEvent) => {
            e.preventDefault();
            if (isActive || isNavigating) {
              return;
            }
            setIsNavigating(true);
            setTimeout(() => {
              router.push(item.href);
            }, 10);
          };

          return (
            <a
              key={item.name}
              href={item.href}
              onClick={handleHorizontalClick}
              className={`shrink-0 rounded-lg px-3 py-2 transition-all duration-200 whitespace-nowrap ${
                isActive
                  ? "bg-slate-900 text-white shadow-md border border-slate-900"
                  : "text-slate-600 hover:bg-slate-50 border border-transparent"
              } ${isNavigating ? "opacity-50 cursor-not-allowed" : "cursor-pointer"}`}
            >
              {item.name}
            </a>
          );
        })}
      </nav>
    );
  }

  return (
    <>
      {/* Mobile Header (Hamburger Style) */}
      <div className="flex w-full items-center justify-between rounded-2xl border border-slate-200 bg-white/80 p-3 backdrop-blur-md lg:hidden shadow-sm">
        <div className="flex items-center gap-3">
          <button
            onClick={() => setIsOpen(true)}
            className="rounded-xl bg-slate-100 p-2.5 text-slate-600 transition hover:bg-slate-200 active:scale-95"
            aria-label="Open menu"
          >
            <Bars3Icon className="h-6 w-6" />
          </button>
          <SiteLogo className="h-8 w-auto" width={120} height={40} />
        </div>
        
        {role === "admin" && (
          <span className="rounded-full bg-emerald-50 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-emerald-700 ring-1 ring-inset ring-emerald-600/20">
            Admin
          </span>
        )}
      </div>

      {/* Mobile Drawer Overlay */}
      {isOpen && (
        <div 
          className="fixed inset-0 z-[100] bg-slate-900/40 backdrop-blur-sm lg:hidden transition-opacity duration-300"
          onClick={() => setIsOpen(false)}
        />
      )}

      {/* Mobile Drawer */}
      <div 
        className={`fixed inset-y-0 left-0 z-[101] w-[280px] transform bg-white transition-transform duration-300 ease-out lg:hidden ${
          isOpen ? "translate-x-0" : "-translate-x-full"
        } flex flex-col shadow-2xl`}
      >
        <div className="flex items-center justify-between p-6 pb-2">
          <SiteLogo className="h-10 w-auto" width={150} height={50} />
          <button
            onClick={() => setIsOpen(false)}
            className="rounded-xl bg-slate-100 p-2 text-slate-500 hover:bg-slate-200"
          >
            <XMarkIcon className="h-6 w-6" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-4 py-6 scrollbar-none">
          <p className="px-4 text-[10px] uppercase tracking-[0.25em] text-slate-400 font-bold mb-4">Main Menu</p>
          <nav className="space-y-1.5 mb-8">
            {NAV_LINKS.map(renderLink)}
          </nav>

          <p className="px-4 text-[10px] uppercase tracking-[0.25em] text-slate-400 font-bold mb-4">General</p>
          <nav className="space-y-1.5 mb-8">
            {GENERAL_LINKS.map(renderLink)}
          </nav>

          {role === "admin" && (
            <>
              <p className="px-4 text-[10px] uppercase tracking-[0.25em] text-emerald-600 font-bold mb-4">Administration</p>
              <nav className="space-y-1.5">
                {ADMIN_LINKS.map(renderLink)}
              </nav>
            </>
          )}
        </div>

        <div className="mt-auto border-t border-slate-100 p-6 bg-slate-50/50">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-full bg-emerald-100 border border-emerald-200">
              <UserCircleIcon className="h-6 w-6 text-emerald-700" />
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-sm font-bold text-slate-900 truncate">{fullName || "User"}</p>
              <p className="text-[10px] font-medium text-slate-500 uppercase tracking-wider">{role}</p>
            </div>
          </div>
        </div>
      </div>
    </>
  );
}


