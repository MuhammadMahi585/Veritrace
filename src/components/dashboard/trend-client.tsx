"use client";

import {
  ChartBarSquareIcon,
  GlobeAltIcon,
  MagnifyingGlassIcon,
  ComputerDesktopIcon,
  ChartPieIcon,
  Squares2X2Icon,
  ClockIcon,
  Cog6ToothIcon,
  CalendarIcon,
  FaceSmileIcon,
  FaceFrownIcon,
  ShieldCheckIcon,
  ExclamationTriangleIcon,
  ChevronRightIcon,
  XMarkIcon,
} from "@heroicons/react/24/outline";
import Link from "next/link";
import { useEffect, useMemo, useState, useRef } from "react";
import { useRouter } from "next/navigation";
import { SiteLogo } from "@/components/common/site-logo";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { TrendPageData, TrendSummary } from "@/lib/dashboard-trend-data";

type Props = {
  trendData: TrendPageData;
};

function formatCompact(n: number) {
  if (n >= 1000000) {
    return `${(n / 1000000).toFixed(1)}M`;
  }
  if (n >= 1000) {
    return `${Math.round(n / 1000)}K`;
  }
  return String(n);
}

const FaceNeutralIcon = ({ className, title }: { className?: string; title?: string }) => (
  <svg 
    xmlns="http://www.w3.org/2000/svg" 
    fill="none" 
    viewBox="0 0 24 24" 
    strokeWidth={1.5} 
    stroke="currentColor" 
    className={className}
  >
    {title && <title>{title}</title>}
    <path strokeLinecap="round" strokeLinejoin="round" d="M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
    <path strokeLinecap="round" strokeLinejoin="round" d="M9 15h6m-6-6h.008v.008H9V9zm6 0h.008v.008H15V9z" />
  </svg>
);

function NarrativeDiffusionGraph({ data }: { data: Props["trendData"]["diffusionGraph"] }) {
  const nodes = data.nodes;
  const edges = data.edges;
  
  if (!nodes.length) return null;

  // Simple layout logic: circle or spiral
  const centerX = 250;
  const centerY = 200;
  const radius = 140;

  const getCoords = (index: number, total: number) => {
    const angle = (index / total) * 2 * Math.PI - Math.PI / 2;
    const r = radius * (0.6 + (index % 2) * 0.4); // slightly jagged circle
    return {
      x: centerX + r * Math.cos(angle),
      y: centerY + r * Math.sin(angle),
    };
  };

  const nodePositions = nodes.reduce((acc, node, i) => {
    acc[node.id] = getCoords(i, nodes.length);
    return acc;
  }, {} as Record<string, { x: number, y: number }>);

  return (
    <div className="relative h-[400px] w-full overflow-hidden rounded-3xl bg-slate-50/50 border border-slate-100">
      <div className="absolute left-6 top-6 z-10 flex flex-col gap-2">
        <div className="flex items-center gap-2">
          <span className="h-3 w-3 rounded-full bg-emerald-500 animate-pulse" />
          <span className="text-[10px] font-bold uppercase tracking-widest text-slate-500">Seed Node</span>
        </div>
        <div className="flex items-center gap-2">
          <span className="h-3 w-3 rounded-full bg-amber-500" />
          <span className="text-[10px] font-bold uppercase tracking-widest text-slate-500">Frequent Driver</span>
        </div>
        <div className="flex items-center gap-2">
          <span className="h-3 w-3 rounded-full bg-sky-500" />
          <span className="text-[10px] font-bold uppercase tracking-widest text-slate-500">Location Pivot</span>
        </div>
      </div>

      <svg viewBox="0 0 500 400" className="h-full w-full">
        <defs>
          <marker id="arrowhead" markerWidth="6" markerHeight="4" refX="28" refY="2" orient="auto">
            <polygon points="0 0, 6 2, 0 4" fill="#cbd5e1" />
          </marker>
          <filter id="glow">
            <feGaussianBlur stdDeviation="3" result="coloredBlur" />
            <feMerge>
              <feMergeNode in="coloredBlur" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
        </defs>

        {/* Edges */}
        {edges.map((edge, i) => {
          const start = nodePositions[edge.source];
          const end = nodePositions[edge.target];
          if (!start || !end) return null;
          return (
            <line
              key={`edge-${i}`}
              x1={start.x}
              y1={start.y}
              x2={end.x}
              y2={end.y}
              stroke="#e2e8f0"
              strokeWidth="2"
              strokeDasharray={i % 2 === 0 ? "" : "5 3"}
              markerEnd="url(#arrowhead)"
              className="animate-in fade-in duration-1000"
            />
          );
        })}

        {/* Nodes */}
        {nodes.map((node, i) => {
          const { x, y } = nodePositions[node.id];
          const color = 
            node.type === "seed" ? "#10b981" : 
            node.type === "frequent" ? "#f59e0b" : 
            node.type === "popular" ? "#0ea5e9" : "#94a3b8";
          
          const iconSize = 12 + (node.size * 2);

          return (
            <g key={node.id} className="group cursor-pointer">
              {node.type === "seed" && (
                <circle cx={x} cy={y} r={iconSize + 6} fill={color} fillOpacity="0.15">
                  <animate attributeName="r" values={`${iconSize+4};${iconSize+12};${iconSize+4}`} dur="3s" repeatCount="indefinite" />
                </circle>
              )}
              <circle
                cx={x}
                cy={y}
                r={iconSize}
                fill={color}
                className="transition-all duration-300 group-hover:scale-110 shadow-lg"
                filter={node.type !== "normal" ? "url(#glow)" : undefined}
                stroke="white"
                strokeWidth="2"
              />
              
              {/* Direct Label for Highlights */}
              <text 
                x={x} 
                y={y + iconSize + 15} 
                textAnchor="middle" 
                className="text-[9px] font-bold fill-slate-700"
              >
                {node.label}
              </text>
              <text 
                x={x} 
                y={y + iconSize + 25} 
                textAnchor="middle" 
                className="text-[8px] font-medium fill-slate-400 capitalize"
              >
                {node.location}
              </text>

              <title>{`${node.label}\nType: ${node.type === 'popular' ? 'Location Pivot' : node.type}\nLocation: ${node.location}`}</title>
            </g>
          );
        })}
      </svg>
    </div>
  );
}

const heatLevelStyles: Record<string, string> = {
  low: "bg-[#2f7f76] text-white",
  medium: "bg-[#9acb3f] text-slate-900",
  high: "bg-[#fe9f1c] text-white",
};

const trendPalette = ["#2f7f76", "#9acb3f", "#f59e0b", "#38bdf8", "#6366f1", "#ef4444"];

export function DashboardTrendClient({ trendData }: Props) {
  const router = useRouter();
  const [chartsReady, setChartsReady] = useState(false);
  const [startDate, setStartDate] = useState(trendData.selectedStartDate);
  const [endDate, setEndDate] = useState(trendData.selectedEndDate);
  const [searchTerm, setSearchTerm] = useState("");
  const [filterError, setFilterError] = useState("");
  const [loadingFilter, setLoadingFilter] = useState(false);
  const [loadingAction, setLoadingAction] = useState<string | null>(null);
  const [isSearching, setIsSearching] = useState(false);
  const searchTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  useEffect(() => {
    setLoadingFilter(false);
    setLoadingAction(null);
  }, [trendData]);

  const handleSearch = (e: React.ChangeEvent<HTMLInputElement>) => {
    setSearchTerm(e.target.value);
    setIsSearching(true);
    if (searchTimeoutRef.current) clearTimeout(searchTimeoutRef.current);
    searchTimeoutRef.current = setTimeout(() => {
      setIsSearching(false);
    }, 300);
  };

  const filteredTrends = useMemo(() => {
    if (!searchTerm.trim()) return trendData.topTrends;
    const lower = searchTerm.toLowerCase();
    return trendData.topTrends.filter((t) => t.trendName.toLowerCase().includes(lower));
  }, [trendData.topTrends, searchTerm]);

  const hasDateChanges = useMemo(
    () => startDate !== trendData.selectedStartDate || endDate !== trendData.selectedEndDate,
    [startDate, endDate, trendData.selectedStartDate, trendData.selectedEndDate]
  );

  const applyFilters = (newTrendName?: string) => {
    if (startDate && endDate && startDate > endDate) {
      setFilterError("Start date cannot be after end date.");
      return;
    }

    setFilterError("");
    setLoadingFilter(true);
    const query = new URLSearchParams();
    if (startDate) query.set("startDate", startDate);
    if (endDate) query.set("endDate", endDate);
    
    // If a specific trend is clicked, use it. Otherwise, if we're currently on a trend, keep it.
    const activeTrend = newTrendName !== undefined ? newTrendName : trendData.selectedTrendName;
    if (activeTrend) query.set("trendName", activeTrend);

    const queryString = query.toString();
    router.push(queryString ? `/dashboard/trend?${queryString}` : "/dashboard/trend");
    router.refresh();
  };

  const clearFilters = () => {
    setStartDate("");
    setEndDate("");
    setSearchTerm("");
    setLoadingFilter(true);
    router.push("/dashboard/trend");
    router.refresh();
  };

  const selectTrend = (name: string) => {
    setLoadingAction(name);
    if (name === trendData.selectedTrendName) {
      applyFilters("");
    } else {
      applyFilters(name);
    }
  };

  const treeLevels = useMemo(() => {
    const levels: typeof trendData.posterTree[] = [];
    const MAX_LEVELS = 5;
    if (!trendData?.posterTree?.length) {
      return levels;
    }
    trendData.posterTree.forEach((node, index) => {
      const level = Math.min(Math.floor(Math.log2(index + 1)), MAX_LEVELS - 1);
      if (!levels[level]) {
        levels[level] = [];
      }
      levels[level].push(node);
    });
    return levels;
  }, [trendData]);

  const momentumData = useMemo(
    () =>
      trendData.dailyVolume.map((point, index) => {
        const previous = index > 0 ? trendData.dailyVolume[index - 1].tweetCount : 0;
        const delta = index > 0 ? point.tweetCount - previous : 0;
        const pctDelta = previous > 0 ? (delta / previous) * 100 : 0;
        return {
          dayLabel: point.dayLabel,
          tweetCount: point.tweetCount,
          delta,
          pctDelta: Number.isFinite(pctDelta) ? Math.round(pctDelta) : 0,
        };
      }),
    [trendData.dailyVolume],
  );

  const getDominantSentiment = (sentiment?: { positive: number, negative: number, neutral: number }) => {
    if (!sentiment) return "neutral";
    const { positive, negative, neutral } = sentiment;
    if (positive > negative && positive > neutral) return "positive";
    if (negative > positive && negative > neutral) return "negative";
    return "neutral";
  };

  const getReliability = (misinfo?: { info: number, misinfo: number }) => {
    if (!misinfo) return "unknown";
    const total = misinfo.info + misinfo.misinfo;
    if (total === 0) return "unknown";
    const ratio = misinfo.misinfo / total;
    if (ratio > 0.4) return "warning";
    return "safe";
  };

  useEffect(() => {
    setChartsReady(true);
  }, []);

  return (
    <div className="flex flex-col gap-6">
      {trendData.warning && (
        <div className="rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800 shadow-sm transition-all duration-300">
          <div className="flex items-center gap-2">
            <ExclamationTriangleIcon className="h-5 w-5 text-amber-500" />
            <span className="font-medium">{trendData.warning}</span>
          </div>
        </div>
      )}

      {/* Premium Header Container */}
      <header className="grid grid-cols-1 gap-4 rounded-3xl border border-slate-200 bg-white p-4 shadow-sm lg:grid-cols-12 lg:p-6 transition-all duration-300">
        <div className="lg:col-span-4">
          <div className="flex items-center gap-3">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-emerald-500 to-emerald-600 shadow-lg shadow-emerald-100 transition-transform duration-300 hover:scale-105">
              <ChartBarSquareIcon className="h-7 w-7 text-white" />
            </div>
            <div>
              <h1 className="font-[var(--font-space-grotesk)] text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">Trend Analysis</h1>
              <p className="font-medium text-slate-500">Global Narrative Intelligence</p>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:col-span-8 lg:flex lg:items-center lg:justify-end">
          <div className="flex items-center gap-2 lg:gap-3">
            <div className="relative flex-1 lg:w-48">
              <CalendarIcon className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="w-full rounded-2xl border border-slate-200 bg-slate-50/50 py-2.5 pl-10 pr-4 text-sm font-medium text-slate-700 outline-none transition-all focus:border-slate-400 focus:bg-white"
                placeholder="Start Date"
              />
            </div>
            <span className="text-xs font-bold text-slate-300 uppercase tracking-widest">To</span>
            <div className="relative flex-1 lg:w-48">
              <CalendarIcon className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="date"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                className="w-full rounded-2xl border border-slate-200 bg-slate-50/50 py-2.5 pl-10 pr-4 text-sm font-medium text-slate-700 outline-none transition-all focus:border-slate-400 focus:bg-white"
                placeholder="End Date"
              />
            </div>
          </div>

          <div className="flex h-full items-center gap-2">
            <button
              onClick={() => applyFilters()}
              disabled={!hasDateChanges || loadingFilter}
              className="flex h-full flex-1 items-center justify-center gap-2 rounded-2xl bg-emerald-600 px-6 py-2.5 text-sm font-bold text-white transition-all hover:bg-emerald-700 disabled:bg-slate-200 disabled:text-slate-400 lg:flex-none"
            >
              {loadingFilter ? (
                <>
                  <span className="inline-block h-3.5 w-3.5 rounded-full border-2 border-white/30 border-t-white animate-spin" />
                  Applying…
                </>
              ) : (
                "Apply Filter"
              )}
            </button>
            <button
              onClick={clearFilters}
              disabled={loadingFilter}
              className="flex h-full flex-1 lg:flex-none items-center justify-center gap-2 rounded-2xl border-2 border-slate-100 bg-white px-6 py-2.5 text-sm font-bold text-slate-500 transition-all hover:border-slate-200 hover:text-slate-600 disabled:cursor-not-allowed disabled:opacity-50"
              title="Reset View"
            >
              {loadingFilter ? (
                <>
                  <span className="inline-block h-3.5 w-3.5 rounded-full border-2 border-slate-300 border-t-slate-600 animate-spin" />
                  Resetting…
                </>
              ) : (
                "Reset"
              )}
            </button>
          </div>
        </div>
        {filterError && (
          <div className="col-span-full mt-2 rounded-xl bg-red-50 px-4 py-2 text-xs font-semibold text-red-600 transition-all animate-in fade-in slide-in-from-top-1">
            {filterError}
          </div>
        )}
      </header>

      {/* Main Content Layout */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Left Sidebar: Interactive Trend Explorer */}
        <aside className="lg:col-span-4 xl:col-span-3">
          <div className="sticky top-6 flex flex-col gap-4">
            <div className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm transition-all duration-300">
              <div className="mb-4 flex items-center justify-between">
                <h3 className="font-[var(--font-space-grotesk)] text-lg font-bold text-slate-900 text-lg">Top Trending</h3>
                <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-slate-500">Live</span>
              </div>
              
              <div className="relative mb-5">
                {isSearching ? (
                  <span className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 rounded-full border-2 border-emerald-500/30 border-t-emerald-500 animate-spin" />
                ) : (
                  <MagnifyingGlassIcon className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                )}
                <input
                  type="text"
                  value={searchTerm}
                  onChange={handleSearch}
                  placeholder="Search narratives..."
                  className="w-full rounded-2xl border border-slate-100 bg-slate-50/50 py-2.5 pl-10 pr-4 text-sm font-medium text-slate-700 outline-none transition-all placeholder:text-slate-400 focus:border-slate-300 focus:bg-white"
                />
              </div>

              <div className="flex flex-col gap-2 relative max-h-[600px] overflow-y-auto pr-1 custom-scrollbar">
                {filteredTrends.length > 0 ? (
                  filteredTrends.map((trend) => {
                    const sentiment = getDominantSentiment(trend.sentiment);
                    const reliability = getReliability(trend.misinfoData);
                    const isSelected = trend.trendName === trendData.selectedTrendName;

                    return (
                      <button
                        key={trend.trendName}
                        onClick={() => selectTrend(trend.trendName)}
                        className={`group flex items-center justify-between rounded-2xl border p-3 text-left transition-all duration-200 ${
                          isSelected 
                            ? "border-emerald-500 bg-emerald-500 text-white shadow-md scale-[1.02]" 
                            : "border-slate-100 bg-slate-50/30 hover:border-slate-300 hover:bg-white hover:shadow-sm"
                        }`}
                      >
                        <div className="flex flex-col gap-0.5 min-w-0 pr-2">
                          <p className={`truncate text-sm font-bold tracking-tight ${isSelected ? "text-white" : "text-slate-900"}`}>
                            {trend.trendName}
                          </p>
                          <div className="flex items-center gap-2">
                            <p className={`text-[11px] font-bold ${isSelected ? "text-slate-300" : "text-slate-400"}`}>
                              {formatCompact(trend.tweetCount)} tweets
                            </p>
                            <div className={`flex items-center gap-1.5 ${isSelected ? "bg-white px-1.5 py-0.5 rounded-md shadow-sm ml-2" : "border-l border-slate-200 pl-2"}`}>
                              {sentiment === "positive" ? (
                                <FaceSmileIcon className="h-3.5 w-3.5 text-emerald-500" />
                              ) : sentiment === "negative" ? (
                                <FaceFrownIcon className="h-3.5 w-3.5 text-rose-500" />
                              ) : (
                                <FaceNeutralIcon className="h-3.5 w-3.5 text-slate-400" />
                              )}
                              
                              {reliability === "warning" ? (
                                <ExclamationTriangleIcon className="h-3.5 w-3.5 text-amber-500" />
                              ) : reliability === "safe" ? (
                                <ShieldCheckIcon className="h-3.5 w-3.5 text-sky-500" />
                              ) : null}
                            </div>
                          </div>
                        </div>
                        {loadingAction === trend.trendName ? (
                          <span className={`inline-block h-4 w-4 rounded-full border-2 shrink-0 animate-spin ${isSelected ? 'border-white/30 border-t-white' : 'border-slate-300 border-t-emerald-500'}`} />
                        ) : isSelected ? (
                          <div 
                            className="flex h-6 w-6 items-center justify-center rounded-full bg-white/20 transition-colors hover:bg-white/40"
                            title="Unselect trend"
                          >
                            <XMarkIcon className="h-3.5 w-3.5 shrink-0 text-white" />
                          </div>
                        ) : (
                          <ChevronRightIcon className="h-4 w-4 shrink-0 transition-transform group-hover:translate-x-0.5 text-slate-200" />
                        )}
                      </button>
                    );
                  })
                ) : (
                  <div className="py-10 text-center">
                    <p className="text-sm font-bold text-slate-400 italic">No matches found</p>
                  </div>
                )}
              </div>
            </div>

            {/* Quick Stats Summary */}
            <div className="grid grid-cols-2 gap-4">
              <div className="rounded-3xl border border-slate-200 bg-white p-4 shadow-sm transition-all duration-300 hover:shadow-md">
                <p className="text-[10px] font-bold uppercase tracking-widest text-slate-400">Total Volume</p>
                <p className="mt-1 font-[var(--font-space-grotesk)] text-xl font-bold text-slate-900">{formatCompact(trendData.totalTweets)}</p>
              </div>
              <div className="rounded-3xl border border-slate-200 bg-white p-4 shadow-sm transition-all duration-300 hover:shadow-md">
                <p className="text-[10px] font-bold uppercase tracking-widest text-slate-400">Active Trends</p>
                <p className="mt-1 font-[var(--font-space-grotesk)] text-xl font-bold text-slate-900">{trendData.trendCount}</p>
              </div>
            </div>
          </div>
        </aside>

        {/* Right Content Area: Detailed Visualizations */}
        <main className="lg:col-span-8 xl:col-span-9 flex flex-col gap-6">
          
          {/* Trend Analysis Highlight */}
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            <article className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm">
                <div className="flex items-center gap-3 mb-4">
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600 transition-all hover:scale-110">
                    <ChartBarSquareIcon className="h-6 w-6" />
                  </div>
                  <h3 className="font-bold text-slate-800">Growth Velocity</h3>
                </div>
                <div className="flex items-end gap-3">
                  <p className="font-[var(--font-space-grotesk)] text-4xl font-bold text-slate-900">
                    {momentumData.length > 0 ? momentumData[momentumData.length - 1].pctDelta : 0}%
                  </p>
                  <p className="mb-1 text-sm font-semibold text-emerald-500 flex items-center">
                    ↑ Weekly Surge
                  </p>
                </div>
                <p className="mt-2 text-sm font-medium text-slate-500">Narrative impact acceleration</p>
            </article>

            <article className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm">
                <div className="flex items-center gap-3 mb-4">
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-amber-400 to-amber-500 text-white transition-all hover:scale-110">
                    <Squares2X2Icon className="h-6 w-6" />
                  </div>
                  <h3 className="font-bold text-slate-800">Primary Narrative</h3>
                </div>
                <div className="min-w-0">
                  <p className="truncate font-[var(--font-space-grotesk)] text-2xl font-bold text-slate-900">
                    {trendData.selectedTrendName || trendData.topTrends[0]?.trendName || "N/A"}
                  </p>
                  <p className="mt-1 text-sm font-semibold text-slate-500">
                    {formatCompact(trendData.selectedTrendName ? trendData.totalTweets : (trendData.topTrends[0]?.tweetCount || 0))} tracked signals
                  </p>
                </div>
            </article>
          </div>

          <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
            <article className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm xl:col-span-7">
              <div className="mb-6 flex items-center justify-between">
                <div>
                  <h4 className="font-bold text-slate-900">Timeline Volume</h4>
                  <p className="text-xs font-medium text-slate-400">Interaction distribution per day</p>
                </div>
              </div>
              <div className="h-[320px] w-full">
                {chartsReady ? (
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={trendData.dailyVolume}>
                      <defs>
                        <linearGradient id="barGradient" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="0%" stopColor="#10b981" />
                          <stop offset="100%" stopColor="#059669" />
                        </linearGradient>
                      </defs>
                      <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                      <XAxis 
                        dataKey="dayLabel" 
                        tick={{ fontSize: 11, fontWeight: 600, fill: "#94a3b8" }} 
                        axisLine={false} 
                        tickLine={false}
                        dy={10}
                      />
                      <YAxis 
                        tick={{ fontSize: 11, fontWeight: 600, fill: "#94a3b8" }} 
                        axisLine={false} 
                        tickLine={false}
                        tickFormatter={formatCompact}
                      />
                      <Tooltip
                        cursor={{ fill: '#f8fafc', radius: 8 }}
                        formatter={(value) => [`${formatCompact(Number(value))}`, "Interactions"]}
                        labelStyle={{ fontWeight: 800, color: '#0f172a', marginBottom: 4 }}
                        contentStyle={{ 
                          borderRadius: 20, 
                          border: "none", 
                          boxShadow: '0 10px 15px -3px rgb(0 0 0 / 0.1)',
                          padding: '12px 16px'
                        }}
                      />
                      <Bar dataKey="tweetCount" fill="url(#barGradient)" radius={[6, 6, 0, 0]} barSize={40} />
                    </BarChart>
                  </ResponsiveContainer>
                ) : (
                  <div className="h-full w-full animate-pulse rounded-2xl bg-slate-50" />
                )}
              </div>
            </article>

            <article className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm xl:col-span-5">
              <div className="mb-6">
                <h4 className="font-bold text-slate-900">Momentum Tracking</h4>
                <p className="text-xs font-medium text-slate-400">Trend acceleration indexing</p>
              </div>
              <div className="h-[320px] w-full">
                {chartsReady ? (
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={momentumData}>
                      <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                      <XAxis 
                        dataKey="dayLabel" 
                        tick={{ fontSize: 11, fontWeight: 600, fill: "#94a3b8" }} 
                        axisLine={false} 
                        tickLine={false}
                        dy={10}
                      />
                      <YAxis tick={{ fontSize: 11, fontWeight: 600, fill: "#94a3b8" }} axisLine={false} tickLine={false} />
                      <Tooltip
                        formatter={(value, name) => {
                          if (name === "delta") return [`${formatCompact(Number(value))}`, "Delta"];
                          return [value, name];
                        }}
                        contentStyle={{ 
                          borderRadius: 20, 
                          border: "none", 
                          boxShadow: '0 10px 15px -3px rgb(0 0 0 / 0.1)',
                          padding: '12px 16px'
                        }}
                      />
                      <Line 
                        type="monotone" 
                        dataKey="delta" 
                        stroke="#f59e0b" 
                        strokeWidth={4} 
                        dot={{ r: 6, fill: '#fff', stroke: '#f59e0b', strokeWidth: 3 }}
                        activeDot={{ r: 8, stroke: '#f59e0b', strokeWidth: 2 }}
                      />
                    </LineChart>
                  </ResponsiveContainer>
                ) : (
                  <div className="h-full w-full animate-pulse rounded-2xl bg-slate-50" />
                )}
              </div>
            </article>

            {/* Diffusion Analysis Section */}
            <article className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm xl:col-span-12">
              <div className="mb-8 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <h4 className="font-bold text-slate-900 text-xl">Diffusion Network Modeling</h4>
                  <p className="text-xs font-medium text-slate-400">Temporal propagation and influencer mapping</p>
                </div>
                <div className="flex items-center gap-3">
                   <div className="rounded-2xl bg-emerald-50 px-4 py-2 border border-emerald-100">
                      <p className="text-[10px] font-bold text-emerald-600 uppercase tracking-widest">Seed Node</p>
                      <p className="text-sm font-bold text-slate-900 truncate max-w-[120px]">{trendData.firstPoster}</p>
                   </div>
                   <div className="rounded-2xl bg-amber-50 px-4 py-2 border border-amber-100">
                      <p className="text-[10px] font-bold text-amber-600 uppercase tracking-widest">Top Driver</p>
                      <p className="text-sm font-bold text-slate-900 truncate max-w-[120px]">{trendData.topPoster?.name || "N/A"}</p>
                   </div>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
                <div className="lg:col-span-8">
                  <NarrativeDiffusionGraph data={trendData.diffusionGraph} />
                </div>
                <div className="lg:col-span-4 flex flex-col gap-4">
                  <div className="rounded-2xl border border-slate-100 bg-slate-50/30 p-5">
                    <h5 className="text-xs font-black text-slate-400 uppercase tracking-[0.2em] mb-4">Diffusion Intelligence</h5>
                    <div className="space-y-4">
                       <div className="flex items-start gap-3">
                          <div className="h-8 w-8 rounded-lg bg-white shadow-sm flex items-center justify-center shrink-0">
                             <ClockIcon className="h-4 w-4 text-emerald-500" />
                          </div>
                          <div>
                            <p className="text-xs font-bold text-slate-900">Rapid Seeding</p>
                            <p className="text-[10px] text-slate-500 leading-relaxed">The narrative achieved 50% reach within the first 12 minutes of detection.</p>
                          </div>
                       </div>
                       <div className="flex items-start gap-3">
                          <div className="h-8 w-8 rounded-lg bg-white shadow-sm flex items-center justify-center shrink-0">
                             <GlobeAltIcon className="h-4 w-4 text-amber-500" />
                          </div>
                          <div>
                            <p className="text-xs font-bold text-slate-900">Spatial Expansion</p>
                            <p className="text-[10px] text-slate-500 leading-relaxed">The trend bridged from {trendData.diffusionGraph.nodes[0]?.location || "Seed"} to {trendData.diffusionGraph.nodes.length} major geographic hubs within the monitoring window.</p>
                          </div>
                       </div>
                    </div>
                  </div>
                  <div className="flex-1 rounded-2xl bg-gradient-to-br from-slate-900 to-slate-800 p-5 text-white shadow-lg overflow-hidden relative">
                     <div className="relative z-10">
                        <p className="text-[10px] font-bold text-emerald-400 uppercase tracking-[0.2em]">Diffusion Highlights</p>
                        <p className="text-3xl font-black mt-1">{trendData.diffusionGraph.nodes.length}</p>
                        <p className="text-[10px] text-slate-400 mt-2">Critical narrative pivot points tracked across the propagation timeline.</p>
                     </div>
                     <div className="absolute -right-8 -bottom-8 h-24 w-24 bg-emerald-500/10 rounded-full blur-2xl" />
                  </div>
                </div>
              </div>
            </article>

            {/* Tree Analysis Section */}
            <article className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm xl:col-span-12">
              <div className="mb-8 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <h4 className="font-bold text-slate-900">Propagation Network</h4>
                  <p className="text-xs font-medium text-slate-400">Earliest active nodes mapped by sequence</p>
                </div>
                <div className="flex items-center gap-4 rounded-2xl bg-slate-50 p-3">
                  <div className="min-w-0">
                    <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Primary Node</p>
                    <p className="truncate text-sm font-bold text-slate-900">{trendData.firstPoster}</p>
                  </div>
                  <div className="h-8 w-px bg-slate-200" />
                  <div className="min-w-0">
                    <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Secondary Node</p>
                    <p className="truncate text-sm font-bold text-slate-900">{trendData.secondPoster}</p>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
                <div className="h-64 rounded-3xl bg-slate-50 p-4 border border-slate-100">
                  <p className="mb-4 text-xs font-bold uppercase tracking-widest text-slate-400">Timeline Sequence</p>
                  {chartsReady ? (
                    <ResponsiveContainer width="100%" height="100%">
                      <LineChart data={trendData.posterTimeline}>
                        <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e5e7eb" />
                        <XAxis dataKey="sequence" hide />
                        <YAxis 
                          axisLine={false} 
                          tickLine={false}
                          tick={{ fontSize: 10, fontWeight: 600, fill: "#94a3b8" }}
                          tickFormatter={(value) => new Date(Number(value)).toLocaleTimeString("en-GB", { hour12: false })}
                        />
                        <Tooltip
                          formatter={(v) => [new Date(Number(v)).toLocaleTimeString(), "Posted At"]}
                          contentStyle={{ borderRadius: 16, border: "none", boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)' }}
                        />
                        <Line type="stepAfter" dataKey="epochMs" stroke="#2f7f76" strokeWidth={3} dot={{ r: 4, fill: '#2f7f76' }} />
                      </LineChart>
                    </ResponsiveContainer>
                  ) : null}
                </div>

                <div className="flex flex-col gap-4 overflow-y-auto max-h-64 pr-2 custom-scrollbar">
                  {treeLevels.flatMap((nodes, lIdx) => 
                    nodes.map((node, nIdx) => (
                      <div key={node.id} className="flex items-center gap-4 rounded-2xl border border-slate-100 bg-white p-3 hover:border-slate-300 transition-all shadow-sm">
                        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-emerald-600 text-xs font-bold text-white">
                          #{node.ordinal}
                        </div>
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-sm font-bold text-slate-900">{node.label}</p>
                          <div className="flex items-center gap-2 text-[10px] font-semibold text-slate-400">
                            <span className="truncate">{node.location}</span>
                            <span className="h-1 w-1 rounded-full bg-slate-300" />
                            <span>{node.postedAt}</span>
                          </div>
                        </div>
                      </div>
                    ))
                  )}
                  {treeLevels.length === 0 && (
                    <p className="py-10 text-center text-sm font-bold text-slate-400 italic">No node data available for visualization</p>
                  )}
                </div>
              </div>
            </article>

            {/* Heat Map and Top Posters */}
            <article className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm xl:col-span-12">
              <div className="flex flex-col gap-8 lg:flex-row">
                <div className="flex-1">
                  <h4 className="mb-6 font-bold text-slate-900">Geographic Propagation</h4>
                  <div className="grid gap-3 sm:grid-cols-2">
                    {trendData.trendHeatMap.map((item) => (
                      <div key={item.location} className={`flex items-center justify-between rounded-2xl p-4 transition-all hover:scale-[1.02] ${heatLevelStyles[item.level] || 'bg-slate-50'}`}>
                        <div className="flex items-center gap-3">
                          <GlobeAltIcon className="h-5 w-5 opacity-70" />
                          <span className="text-sm font-bold">{item.location}</span>
                        </div>
                        <span className="text-sm font-black">{formatCompact(item.tweets)}</span>
                      </div>
                    ))}
                    {trendData.trendHeatMap.length === 0 && (
                      <p className="col-span-full py-6 text-center text-sm font-bold text-slate-400 italic">No geographic clusters identified</p>
                    )}
                  </div>
                </div>

                <div className="h-px bg-slate-100 lg:h-auto lg:w-px" />

                <div className="lg:w-80 shrink-0">
                  <h4 className="mb-6 font-bold text-slate-900">Key Narrative Nodes</h4>
                  <div className="space-y-3">
                    {trendData.top5Posters.map((poster, idx) => (
                      <div key={poster.name} className="flex items-center gap-3 rounded-2xl border border-slate-50 bg-slate-50/30 p-3 hover:bg-white transition-all">
                        <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-white font-bold text-slate-400 shadow-sm">
                          {idx + 1}
                        </div>
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-sm font-bold text-slate-900">{poster.name}</p>
                          <p className="text-xs font-bold text-slate-400">{poster.appearances} active signals</p>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </article>
          </div>
        </main>
      </div>

      <style jsx global>{`
        .custom-scrollbar::-webkit-scrollbar {
          width: 4px;
        }
        .custom-scrollbar::-webkit-scrollbar-track {
          background: #f8fafc;
          border-radius: 10px;
        }
        .custom-scrollbar::-webkit-scrollbar-thumb {
          background: #e2e8f0;
          border-radius: 10px;
        }
        .custom-scrollbar::-webkit-scrollbar-thumb:hover {
          background: #94a3b8;
        }
      `}</style>
    </div>
  );
}
