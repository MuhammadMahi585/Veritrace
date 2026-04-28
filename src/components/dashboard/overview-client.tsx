"use client";

import Link from "next/link";
import {
  ArrowDownTrayIcon,
  ChartBarSquareIcon,
  MagnifyingGlassIcon,
  ComputerDesktopIcon,
  ChartPieIcon,
  Cog6ToothIcon,
  UserCircleIcon,
  ExclamationTriangleIcon,
  GlobeAltIcon,
  ClockIcon,
  ArrowRightStartOnRectangleIcon,
  ArrowRightIcon,
  FaceSmileIcon,
  FaceFrownIcon,
  XMarkIcon,
  ShieldCheckIcon,
} from "@heroicons/react/24/outline";
import dynamic from "next/dynamic";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { useNavigationLoader } from "@/components/dashboard/transition-client";
import { SiteLogo } from "@/components/common/site-logo";
import {
  AccuracyGauge,
  MisinformationRatioChart,
  SentimentDonutChart,
  TopicClusterChart,
} from "@/components/dashboard/overview-charts";
import type { OverviewData } from "@/lib/dashboard-types";

const OverviewLocationMap = dynamic(
  () => import("@/components/dashboard/overview-location-map").then((module) => module.OverviewLocationMap),
  { ssr: false },
);

type Props = {
  overviewData: OverviewData;
  selectedStartDate: string;
  selectedEndDate: string;
  selectedLocation: string;
};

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

const levelColor: Record<string, string> = {
  verified: "bg-[#2f7f76]",
  neutral: "bg-slate-400",
  high: "bg-[#ef4444]",
};

async function logout() {
  await fetch("/api/auth/logout", { method: "POST" });
}

function formatCompact(n: number) {
  if (n >= 1000000) {
    return `${(n / 1000000).toFixed(1)}M`;
  }
  if (n >= 1000) {
    return `${Math.round(n / 1000)}K`;
  }
  return String(n);
}

export function DashboardOverviewClient({ overviewData, selectedStartDate, selectedEndDate, selectedLocation }: Props) {
  const [loadingLogout, setLoadingLogout] = useState(false);
  const [loadingFilter, setLoadingFilter] = useState(false);
  const { setIsNavigating } = useNavigationLoader();
  const [startDate, setStartDate] = useState(selectedStartDate);
  const [endDate, setEndDate] = useState(selectedEndDate);
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedSentiment, setSelectedSentiment] = useState<string>("all");
  const [currentLocation, setCurrentLocation] = useState<string>(selectedLocation);
  const [showGeoDropdown, setShowGeoDropdown] = useState(false);
  const [dateFilterError, setDateFilterError] = useState("");
  const router = useRouter();

  // Reset loading state when server responds with new data (props change)
  useEffect(() => {
    setLoadingFilter(false);
  }, [selectedStartDate, selectedEndDate, selectedLocation, overviewData]);

  const hasFilterChanges = useMemo(
    () => startDate !== selectedStartDate || endDate !== selectedEndDate,
    [startDate, endDate, selectedStartDate, selectedEndDate],
  );

  const onLogout = async () => {
    try {
      setLoadingLogout(true);
      await logout();
      window.location.href = "/";
    } finally {
      setLoadingLogout(false);
    }
  };

  const applyDateFilter = () => {
    if (startDate && endDate && startDate > endDate) {
      setDateFilterError("Start date cannot be after end date.");
      return;
    }

    setDateFilterError("");
    setLoadingFilter(true);
    const query = new URLSearchParams();
    if (startDate) {
      query.set("startDate", startDate);
    }
    if (endDate) {
      query.set("endDate", endDate);
    }
    if (currentLocation && currentLocation !== "all") {
      query.set("location", currentLocation);
    }
    const queryString = query.toString();
    router.push(queryString ? `/dashboard?${queryString}` : "/dashboard");
    router.refresh();
  };

  const updateLocationFilter = (loc: string) => {
    setCurrentLocation(loc);
    setShowGeoDropdown(false);
    
    const query = new URLSearchParams();
    if (startDate) {
      query.set("startDate", startDate);
    }
    if (endDate) {
      query.set("endDate", endDate);
    }
    if (loc && loc !== "all") {
      query.set("location", loc);
    }
    const queryString = query.toString();
    router.push(queryString ? `/dashboard?${queryString}` : "/dashboard");
    router.refresh();
  };

  const clearDateFilter = () => {
    setStartDate("");
    setEndDate("");
    setDateFilterError("");
    setLoadingFilter(true);
    router.push("/dashboard");
    router.refresh();
  };

  // Derived filtered data
  const topCountries = useMemo(() => {
    const locations = overviewData.heatMapData.map(d => d.location);
    return Array.from(new Set(locations)).slice(0, 8);
  }, [overviewData.heatMapData]);

  const filteredTrends = useMemo(() => {
    let trends = overviewData.topTrends;
    
    // Filter by search term
    if (searchTerm) {
      trends = trends.filter(t => t.name.toLowerCase().includes(searchTerm.toLowerCase()));
    }
    
    // Note: Sentiment and Location filtering on existing trends is limited 
    // unless we had that data per trend. Currently filtering only by search.
    return trends;
  }, [overviewData.topTrends, searchTerm]);

  const displayTotalTweets = useMemo(() => {
    if (selectedSentiment === "all") return overviewData.totalTweets;
    
    const sentiment = overviewData.sentimentData.find(s => s.name.toLowerCase() === selectedSentiment);
    return sentiment ? sentiment.value : 0;
  }, [overviewData.totalTweets, overviewData.sentimentData, selectedSentiment]);

  const displayTotalTweetsLabel = useMemo(() => {
    return formatCompact(displayTotalTweets);
  }, [displayTotalTweets]);

  const displaySentimentData = useMemo(() => {
    if (selectedSentiment === "all") return overviewData.sentimentData;
    return overviewData.sentimentData.map(s => ({
      ...s,
      // Dim non-selected ones
      opacity: s.name.toLowerCase() === selectedSentiment ? 1 : 0.3
    }));
  }, [overviewData.sentimentData, selectedSentiment]);

  const displayConfidenceScore = useMemo(() => {
    if (selectedSentiment === "positive") return 100;
    if (selectedSentiment === "negative") return 100; // Confidence is still high if it's definitely negative/fake
    return overviewData.confidenceScore;
  }, [overviewData.confidenceScore, selectedSentiment]);

  const openSurgingTrendDetails = (trendName?: string) => {
    const targetTrend = typeof trendName === "string" ? trendName : overviewData.surgingTrends[0];
    
    setIsNavigating(true);
    if (!targetTrend || targetTrend === "No trend data") {
      router.push("/dashboard/trend");
      return;
    }

    const query = new URLSearchParams();
    if (startDate) {
      query.set("startDate", startDate);
    }
    if (endDate) {
      query.set("endDate", endDate);
    }
    query.set("trendName", targetTrend);

    const queryString = query.toString();
    router.push(queryString ? `/dashboard/trend?${queryString}` : "/dashboard/trend");
  };

  const handleDetailedNavigation = (path: string) => {
    setIsNavigating(true);
    router.push(path);
  };

  return (
    <>
      {overviewData.dataWarning ? (
        <div className="mb-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
          {overviewData.dataWarning}
        </div>
      ) : null}

      <header className="rounded-xl border border-slate-200 bg-white px-3 py-3 sm:px-4">
        {/* ... component content ... */}
            <div className="flex flex-col gap-3 xl:flex-row xl:items-center xl:justify-between">
              <div>
                <h2 className="font-[var(--font-space-grotesk)] text-2xl font-semibold text-slate-900 sm:text-3xl">Dashboard</h2>
                <p className="text-sm text-slate-500">Overview</p>
              </div>
              <div className="flex w-full flex-col gap-2 xl:w-auto xl:flex-row xl:items-center">
                <div className="flex items-center gap-2">
                  <div className="relative">
                    <button 
                      onClick={() => setShowGeoDropdown(!showGeoDropdown)}
                      className={`rounded-full border p-2 shadow-sm transition ${
                        currentLocation !== "all" 
                          ? "border-emerald-500 bg-emerald-50 text-emerald-600" 
                          : "border-slate-200 bg-white text-slate-600 hover:border-slate-300 hover:text-slate-800"
                      }`}
                    >
                      <GlobeAltIcon className="h-5 w-5" title="Filter by Country (Frontend Only)" />
                    </button>
                    {showGeoDropdown && (
                      <div className="absolute left-0 mt-2 z-[60] w-48 rounded-xl border border-slate-200 bg-white p-2 shadow-xl ring-1 ring-black ring-opacity-5">
                        <p className="px-3 py-2 text-xs font-semibold uppercase tracking-wider text-slate-400">Available Locations</p>
                        <button 
                          onClick={() => updateLocationFilter("all")}
                          className={`flex w-full items-center px-3 py-2 text-sm rounded-lg ${currentLocation === "all" ? "bg-slate-100 font-medium" : "text-slate-700 hover:bg-slate-50"}`}
                        >
                          All Locations
                        </button>
                        {topCountries.map(loc => (
                          <button 
                            key={loc}
                            onClick={() => updateLocationFilter(loc)}
                            className={`flex w-full items-center px-3 py-2 text-sm rounded-lg ${currentLocation === loc ? "bg-emerald-50 text-emerald-700 font-medium" : "text-slate-700 hover:bg-slate-50"}`}
                          >
                            {loc}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                  <div className="flex items-center gap-1 rounded-full border border-slate-200 bg-white p-1 shadow-sm">
                    <button 
                      onClick={() => setSelectedSentiment(selectedSentiment === "positive" ? "all" : "positive")}
                      className={`rounded-full p-1.5 transition ${selectedSentiment === "positive" ? "bg-emerald-500 text-white" : "text-slate-400 hover:text-emerald-500"}`}
                    >
                      <FaceSmileIcon className="h-5 w-5" title="Positive Only" />
                    </button>
                    <button 
                      onClick={() => setSelectedSentiment(selectedSentiment === "neutral" ? "all" : "neutral")}
                      className={`rounded-full p-1.5 transition ${selectedSentiment === "neutral" ? "bg-slate-500 text-white" : "text-slate-400 hover:text-slate-500"}`}
                    >
                      <FaceNeutralIcon className="h-5 w-5" title="Neutral Only" />
                    </button>
                    <button 
                      onClick={() => setSelectedSentiment(selectedSentiment === "negative" ? "all" : "negative")}
                      className={`rounded-full p-1.5 transition ${selectedSentiment === "negative" ? "bg-red-500 text-white" : "text-slate-400 hover:text-red-500"}`}
                    >
                      <FaceFrownIcon className="h-5 w-5" title="Negative Only" />
                    </button>
                  </div>
                </div>
                <div className="grid w-full grid-cols-1 gap-2 rounded-xl border border-slate-200 bg-gradient-to-br from-slate-50 to-white px-3 py-2 text-sm text-slate-700 shadow-sm sm:grid-cols-2 xl:flex xl:w-auto xl:flex-wrap xl:items-center xl:rounded-2xl">
                  {/* ... date inputs ... */}
                  <input
                    type="date"
                    value={startDate}
                    onChange={(event) => setStartDate(event.target.value)}
                    className="h-9 w-full rounded-lg border border-slate-300 bg-white px-2 text-xs text-slate-700 outline-none transition focus:border-slate-400 xl:w-36"
                    aria-label="Start date"
                  />
                  <span className="hidden text-slate-400 xl:inline">to</span>
                  <input
                    type="date"
                    value={endDate}
                    onChange={(event) => setEndDate(event.target.value)}
                    className="h-9 w-full rounded-lg border border-slate-300 bg-white px-2 text-xs text-slate-700 outline-none transition focus:border-slate-400 xl:w-36"
                    aria-label="End date"
                  />
                  <button
                    onClick={applyDateFilter}
                    disabled={!hasFilterChanges || loadingFilter}
                    className="h-9 w-full rounded-lg bg-slate-900 px-3 text-xs font-semibold text-white shadow-sm transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:bg-slate-400 sm:w-auto flex items-center justify-center gap-1.5"
                  >
                    {loadingFilter ? (
                      <>
                        <span className="inline-block h-3.5 w-3.5 rounded-full border-2 border-white/30 border-t-white animate-spin" />
                        Applying…
                      </>
                    ) : (
                      "Apply"
                    )}
                  </button>
                  <button
                    onClick={clearDateFilter}
                    disabled={loadingFilter}
                    className="h-9 w-full rounded-lg border border-slate-300 bg-white px-3 text-xs font-medium text-slate-600 transition hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-50 sm:w-auto flex items-center justify-center gap-1.5"
                  >
                    {loadingFilter ? (
                      <>
                        <span className="inline-block h-3.5 w-3.5 rounded-full border-2 border-slate-300 border-t-slate-600 animate-spin" />
                        Clearing…
                      </>
                    ) : (
                      "Clear"
                    )}
                  </button>
                </div>
                <div className="flex w-full items-center gap-2 rounded-full border border-slate-200 bg-white px-4 py-2 text-sm text-slate-500 shadow-sm sm:w-auto focus-within:border-slate-400 transition-colors">
                  <MagnifyingGlassIcon className="h-4 w-4" />
                  <input 
                    type="text" 
                    placeholder="Search trends..." 
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    className="bg-transparent outline-none w-full sm:w-32 text-slate-800"
                  />
                  {searchTerm && (
                    <button onClick={() => setSearchTerm("")}>
                      <XMarkIcon className="h-4 w-4 text-slate-400 hover:text-slate-600" />
                    </button>
                  )}
                </div>
              </div>
            </div>
            {dateFilterError ? <p className="mt-1 text-xs text-red-600">{dateFilterError}</p> : null}
          </header>

          <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-12">
            <article 
              onClick={() => openSurgingTrendDetails()}
              className="rounded-2xl bg-gradient-to-br from-[#ff3b3b] to-[#dc2626] p-6 text-white xl:col-span-4 flex flex-col justify-between min-h-[320px] group overflow-hidden relative shadow-lg shadow-red-500/20 cursor-pointer transition-transform hover:scale-[1.01] active:scale-100"
            >
              {/* Decorative glow */}
              <div className="absolute -right-16 -top-16 h-48 w-48 rounded-full bg-white/10 blur-3xl transition-transform duration-700 group-hover:scale-150" />
              
              <div>
                <div className="flex items-center justify-between">
                  <p className="flex items-center gap-2 text-2xl font-bold sm:text-3xl tracking-tight">
                    <ExclamationTriangleIcon className="h-8 w-8 animate-pulse text-white" />
                    Surging Trends
                  </p>
                  {/* <span className="rounded-full bg-white/20 px-2 py-0.5 text-[10px] font-black uppercase tracking-widest text-white/90">
                    Live Alert
                  </span> */}
                </div>
                
                <div className="mt-6 space-y-2.5">
                  {overviewData.surgingTrends.map((trend, idx) => (
                    <button
                      key={idx}
                      onClick={() => openSurgingTrendDetails(trend)}
                      className="flex w-full items-center justify-between gap-3 rounded-xl border border-white/10 bg-white/5 p-3.5 text-left transition-all hover:bg-white/15 hover:border-white/20 active:scale-[0.98] group/item disabled:opacity-50 disabled:cursor-not-allowed"
                      disabled={!trend || trend === "No trend data"}
                    >
                      <div className="flex items-center gap-3">
                        <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-white/20 text-xs font-bold">
                          {idx + 1}
                        </span>
                        <span className="truncate text-lg font-medium tracking-tight">
                          {trend}
                        </span>
                      </div>
                      {/* <ArrowRightIcon className="h-5 w-5 shrink-0 -translate-x-2 opacity-0 transition-all group-hover/item:translate-x-0 group-hover/item:opacity-100" /> */}
                    </button>
                  ))}
                </div>
              </div>
              
              <div className="mt-8 flex justify-end">
                <button
                  onClick={() => openSurgingTrendDetails()}
                  className="group flex items-center gap-1.5 text-xs font-black uppercase tracking-[0.2em] text-white/80 transition-all hover:text-white"
                >
                  See Full Analysis
                  <ArrowRightStartOnRectangleIcon className="h-4 w-4 transition-transform group-hover:translate-x-1" />
                </button>
              </div>
            </article>

            <article className="rounded-2xl flex flex-col justify-between border border-slate-200 bg-white p-5 xl:col-span-4">
              <p className="text-3xl font-semibold text-slate-800">Total Tweets</p>
              <p className="mt-4 font-[var(--font-space-grotesk)] text-5xl font-bold text-center text-black sm:text-8xl">{displayTotalTweetsLabel}</p>
              <p className="mt-2 ml-auto text-sm text-slate-500">Across tracked trends and monitored phrases</p>
            </article>

            <article 
              onClick={() => handleDetailedNavigation("/dashboard/sentiment")}
              className="rounded-2xl border border-slate-200 bg-white p-5 xl:col-span-4 cursor-pointer transition-all hover:border-slate-300 hover:shadow-md active:scale-[0.99] group/card"
            >
              <div className="mb-2 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <p className="text-2xl font-semibold text-slate-800">Tweets Sentiment</p>
                  <ArrowRightIcon className="h-4 w-4 text-slate-300 opacity-0 transition-all group-hover/card:opacity-100 group-hover/card:translate-x-1" />
                </div>
                <span className="rounded-full bg-slate-100 px-2 py-1 text-xs text-slate-500">
                  {selectedSentiment === "all" ? "Total" : selectedSentiment.charAt(0).toUpperCase() + selectedSentiment.slice(1)}
                </span>
              </div>
              <SentimentDonutChart 
                data={displaySentimentData} 
                centerLabel={selectedSentiment === "all" ? "Total" : selectedSentiment}
                centerValue={displayTotalTweetsLabel}
              />
            </article>

            <article 
              onClick={() => handleDetailedNavigation("/dashboard/trend")}
              className="rounded-2xl border border-slate-200 bg-white p-5 xl:col-span-4 cursor-pointer transition-all hover:border-slate-300 hover:shadow-md active:scale-[0.99] group/card"
            >
              <div className="mb-4 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <p className="text-2xl font-semibold text-slate-800">Top Trends</p>
                  <ArrowRightIcon className="h-4 w-4 text-slate-300 opacity-0 transition-all group-hover/card:opacity-100 group-hover/card:translate-x-1" />
                </div>
              </div>
              <div className="max-h-[360px] space-y-1 overflow-y-auto no-scrollbar pr-1">
                {filteredTrends.map((trend) => (
                  <div key={trend.name} className="flex items-center justify-between gap-3 rounded-lg border border-slate-200 bg-white px-3 py-2 transition hover:bg-slate-50">
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-lg font-semibold text-slate-800" title={trend.name}>{trend.name}</p>
                      <p className="text-xs text-slate-500">{formatCompact(trend.tweets)} Tweets</p>
                    </div>
                    <div className="flex flex-shrink-0 items-center gap-2 animate-in fade-in zoom-in duration-500">
                      {/* Sentiment Indicator */}
                      {trend.sentiment && (trend.sentiment.positive > 0 || trend.sentiment.negative > 0 || trend.sentiment.neutral > 0) && (
                        (() => {
                          const { positive, negative, neutral } = trend.sentiment;
                          if (positive > negative && positive > neutral) {
                            return <FaceSmileIcon className="h-6 w-6 text-emerald-500" title={`Sentiment: Positive (P:${positive}, N:${negative}, Neu:${neutral})`} />;
                          }
                          if (negative > positive && negative > neutral) {
                            return <FaceFrownIcon className="h-6 w-6 text-red-500" title={`Sentiment: Negative (P:${positive}, N:${negative}, Neu:${neutral})`} />;
                          }
                          return <FaceNeutralIcon className="h-6 w-6 text-slate-400" title={`Sentiment: Neutral (P:${positive}, N:${negative}, Neu:${neutral})`} />;
                        })()
                      )}

                      {/* Reliability Indicator */}
                      {trend.misinfoData && (trend.misinfoData.info > 0 || trend.misinfoData.misinfo > 0) ? (
                        (() => {
                          const { info, misinfo } = trend.misinfoData;
                          if (info >= misinfo) {
                            return <ShieldCheckIcon className="h-6 w-6 text-emerald-500" title={`Reliability: Info (${info}) vs Misinfo (${misinfo})`} />;
                          }
                          return <ExclamationTriangleIcon className="h-6 w-6 text-red-500" title={`Warning: Misinfo (${misinfo}) vs Info (${info})`} />;
                        })()
                      ) : (
                        <span className={`h-3 w-3 rounded-full ${levelColor[trend.level]}`} title={`${trend.level.charAt(0).toUpperCase() + trend.level.slice(1)} Risk`} />
                      )}
                    </div>
                  </div>
                ))}
                {filteredTrends.length === 0 && (
                  <p className="text-center py-8 text-xs text-slate-400 italic">No trends matching your filters.</p>
                )}
              </div>
            </article>

            <article className="rounded-2xl border border-slate-200 bg-white p-5 xl:col-span-4">
              <p className="text-2xl font-semibold text-slate-800">Misinformation Ratio</p>
              <MisinformationRatioChart data={overviewData.ratioData} />
              <div className="mt-2 flex gap-4 text-xs text-slate-600">
                <p><span className="inline-block h-2 w-2 rounded-full bg-[#9acb3f]" /> Info</p>
                <p><span className="inline-block h-2 w-2 rounded-full bg-[#f59e0b]" /> Misinfo</p>
              </div>
              <p className="mt-2 text-xs text-slate-500">Based on misinformation labels from fake_detection_results.</p>
            </article>

            <article 
              onClick={() => handleDetailedNavigation("/dashboard/cluster")}
              className="rounded-2xl border border-slate-200 bg-white p-5 xl:col-span-4 cursor-pointer transition-all hover:border-slate-300 hover:shadow-md active:scale-[0.99] group/card"
            >
              <div className="flex items-center gap-2 mb-2">
                <p className="text-2xl font-semibold text-slate-800">Topic Clusters</p>
                <ArrowRightIcon className="h-4 w-4 text-slate-300 opacity-0 transition-all group-hover/card:opacity-100 group-hover/card:translate-x-1" />
              </div>
              <div className="flex h-full items-center justify-center">
                <TopicClusterChart data={overviewData.clusterData} />
              </div>
            </article>

            <article className="rounded-2xl border border-slate-200 bg-white p-5 xl:col-span-8">
              <p className="text-2xl font-semibold text-slate-800">User Location Heat Map</p>
              <div className="mt-4">
                <OverviewLocationMap points={overviewData.heatMapData} />
              </div>
              <p className="mt-3 text-xs text-slate-500">Interactive map from user locations using OpenStreetMap tiles.</p>
            </article>

            <aside className="flex flex-col gap-3 xl:col-span-4 h-full">
              {/* Accuracy/Signal Card */}
              <article className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm flex flex-col items-center justify-between flex-1 group">
                <div className="flex w-full items-start justify-between">
                  <p className="text-sm font-black uppercase tracking-widest text-slate-800">Misinformation Confidence</p>
                  <span className="flex items-center gap-1.5 rounded-full bg-emerald-50 px-2 py-0.5 text-xs font-black tracking-widest text-emerald-600 uppercase">
                    <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                    Live
                  </span>
                </div>
                
                <div className="flex-1 w-full flex items-center justify-center overflow-visible min-h-[140px]">
                  <AccuracyGauge score={displayConfidenceScore} />
                </div>
              </article>

              {/* Data Freshness Card */}
              <article className="rounded-2xl bg-gradient-to-br from-slate-900 via-slate-800 to-slate-900 p-4 text-white shadow-xl border border-slate-700 flex-1 flex flex-col justify-between">
                <div>
                  <p className="text-[10px] font-black uppercase tracking-widest text-emerald-400/80">Freshness</p>
                  <h3 className="mt-1 text-lg font-extrabold tracking-tight">System Status</h3>
                </div>
                
                <div className="flex items-center gap-3">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-emerald-500/20 border border-emerald-500/30">
                    <ClockIcon className="h-5 w-5 text-emerald-400" />
                  </div>
                  <div>
                    <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest leading-none mb-1 text-xs">Last Scrape</p>
                    <p className="font-[var(--font-space-grotesk)] text-xl font-black text-white leading-tight">
                      {overviewData.lastScrapeLabel}
                    </p>
                  </div>
                </div>
                
                <div className="mt-2 border-t border-slate-700/50 pt-2">
                  <p className="text-[9px] font-medium text-slate-500 italic">
                    Source: <span className="text-emerald-400 font-bold">VeriTrace Core</span>
                  </p>
                </div>
              </article>
            </aside>
      </div>
    </>
  );
}
