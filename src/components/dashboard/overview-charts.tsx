"use client";

import {
  Bar,
  BarChart,
  Cell,
  LabelList,
  Pie,
  PieChart,
  PolarAngleAxis,
  RadialBar,
  RadialBarChart,
  ResponsiveContainer,
  Scatter,
  ScatterChart,
  Tooltip,
  XAxis,
  YAxis,
  ZAxis,
} from "recharts";
import { useEffect, useRef, useState } from "react";
import { ChevronLeftIcon, ChevronRightIcon } from "@heroicons/react/24/solid";
import { dashboardClusterColors } from "@/lib/dashboard-types";
import type { ClusterPoint, RatioPoint, SentimentPoint } from "@/lib/dashboard-types";

type SentimentDonutChartProps = {
  data: SentimentPoint[];
  centerLabel?: string;
  centerValue?: string | number;
};

type MisinformationRatioChartProps = {
  data: RatioPoint[];
};

type TopicClusterChartProps = {
  data: ClusterPoint[];
};

type AccuracyGaugeProps = {
  score: number;
};

function useChartReady() {
  const [ready, setReady] = useState(false);

  useEffect(() => {
    setReady(true);
  }, []);

  return ready;
}

const CustomLabel = (props: any) => {
  const { cx, cy, midAngle, innerRadius, outerRadius, value, name, percent, fill, opacity } = props;
  const RADIAN = Math.PI / 180;
  const radius = outerRadius + 25;
  const x = cx + radius * Math.cos(-midAngle * RADIAN);
  const y = cy + radius * Math.sin(-midAngle * RADIAN);

  // If a filter is active and this slice is dimmed, hide its label for clarity
  if (opacity !== undefined && opacity < 1) return null;
  if (!value || value === 0) return null;

  return (
    <text
      x={x}
      y={y}
      fill={fill}
      textAnchor={x > cx ? "start" : "end"}
      dominantBaseline="central"
      style={{ fontSize: '14px', fontWeight: 'bold' }}
    >
      {`${name} ${((percent || 0) * 100).toFixed(0)}%`}
    </text>
  );
};

const CustomTooltip = ({ active, payload }: any) => {
  if (active && payload && payload.length) {
    const data = payload[0].payload;
    if (data.opacity !== undefined && data.opacity < 1) return null;
    
    return (
      <div 
        style={{
          backgroundColor: 'white',
          border: '2px solid #e2e8f0',
          borderRadius: '20px',
          padding: '24px',
          boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.25)',
          minWidth: '240px'
        }}
      >
        <p style={{ 
          display: 'flex', 
          alignItems: 'center', 
          gap: '12px', 
          fontSize: '16px', 
          fontWeight: 'bold', 
          color: '#0f172a',
          margin: 0
        }}>
          <span style={{ 
            display: 'inline-block', 
            height: '16px', 
            width: '16px', 
            borderRadius: '50%', 
            backgroundColor: data.color 
          }} />
          {data.name}
        </p>
        <p style={{ 
          marginTop: '18px', 
          fontSize: '22px', 
          fontWeight: '900', 
          color: '#0f172a',
          margin: 0,
          lineHeight: 1
        }}>
          {Number(data.value).toLocaleString()}
          <span style={{ 
            marginLeft: '12px', 
            fontSize: '12px', 
            fontWeight: '600', 
            textTransform: 'uppercase', 
            letterSpacing: '0.1em', 
            color: '#64748b' 
          }}>Tweets</span>
        </p>
      </div>
    );
  }
  return null;
};

export function SentimentDonutChart({ data, centerLabel = "Total", centerValue }: SentimentDonutChartProps) {
  const chartReady = useChartReady();
  const sentimentData = data.length
    ? data
    : [
        { name: "Positive", value: 0, color: "#8fce00" },
        { name: "Negative", value: 0, color: "#f59e0b" },
        { name: "Neutral", value: 0, color: "#2f7f76" },
      ];

  const fallbackTotal = sentimentData.reduce((acc, curr) => acc + curr.value, 0);
  const displayValue = centerValue !== undefined ? centerValue : 
                      (fallbackTotal >= 1000 ? `${(fallbackTotal / 1000).toFixed(1)}K` : fallbackTotal);

  return (
    <div className="h-64 w-full min-w-0">
      {chartReady ? (
        <ResponsiveContainer width="100%" height="100%">
          <PieChart margin={{ top: 20, right: 45, bottom: 20, left: 45 }}>
            <Pie
              data={sentimentData}
              dataKey="value"
              nameKey="name"
              innerRadius={45}
              outerRadius={70}
              stroke="none"
              paddingAngle={4}
              label={<CustomLabel />}
              labelLine={false}
              animationBegin={0}
              animationDuration={400}
            >
              {sentimentData.map((entry: any) => (
                <Cell 
                  key={entry.name} 
                  fill={entry.color} 
                  fillOpacity={entry.opacity !== undefined ? entry.opacity : 1}
                />
              ))}
            </Pie>
            <Tooltip content={<CustomTooltip />} />
            <text
              x="50%"
              y="50%"
              textAnchor="middle"
              dominantBaseline="middle"
              className="fill-slate-600 text-[10px] font-semibold uppercase tracking-widest"
              dy={-10}
            >
              {centerLabel}
            </text>
            <text
              x="50%"
              y="50%"
              textAnchor="middle"
              dominantBaseline="middle"
              className="fill-slate-900 text-lg font-bold"
              dy={12}
            >
              {displayValue}
            </text>
          </PieChart>
        </ResponsiveContainer>
      ) : (
        <div className="h-full w-full rounded-xl bg-slate-100" />
      )}
    </div>
  );
}

export function MisinformationRatioChart({ data }: MisinformationRatioChartProps) {
  const chartReady = useChartReady();
  const scrollRef = useRef<HTMLDivElement>(null);

  // Filter out any entries that might have been Overall if it wasn't already handled in the data source
  const filteredData = data.filter(d => d.trend.toLowerCase() !== 'overall' && d.trend.toLowerCase() !== 'n/a');
  const misinformationRatio = filteredData.length ? filteredData : [];

  // Minimum width for each trend's bar group to ensure clear visibility
  const minChartWidth = Math.max(100, misinformationRatio.length * 160);

  return (
    <div className="h-72 w-full min-w-0 overflow-hidden rounded-2xl bg-slate-50/30 p-2 shadow-inner transition hover:bg-white border border-slate-100 group relative">
      <style>{`
        #trend-ratio-scroll::-webkit-scrollbar {
          height: 5px;
        }
        #trend-ratio-scroll::-webkit-scrollbar-track {
          background: transparent;
        }
        #trend-ratio-scroll::-webkit-scrollbar-thumb {
          background: #e2e8f0;
          border-radius: 20px;
        }
        #trend-ratio-scroll::-webkit-scrollbar-thumb:hover {
          background: #34d399;
        }
      `}</style>
      
      {chartReady ? (
        <div id="trend-ratio-scroll" ref={scrollRef} className="h-full w-full overflow-x-auto scroll-smooth pb-3">
          <div style={{ width: `${(minChartWidth * 20)/100}%`, height: '100%', minWidth: '10%' }}>
            <ResponsiveContainer width="100%" height="100%">
              <BarChart 
                data={misinformationRatio} 
                barGap={4} 
                barCategoryGap="2%" 
                margin={{ top: 20, right: 30, bottom: 20, left: 10 }}
              >
                <XAxis 
                  dataKey="trend" 
                  tick={{ fontSize: 12, fill: "#475569", fontWeight: 700 }} 
                  axisLine={false} 
                  tickLine={false} 
                  interval={0} 
                  angle={0} 
                  textAnchor="middle" 
                  height={40} 
                  tickMargin={12}
                />
                <YAxis 
                  tick={{ fontSize: 10, fill: "#94a3b8" }} 
                  axisLine={false} 
                  tickLine={false} 
                  width={35}
                />
                <Tooltip 
                  cursor={{ fill: 'transparent', stroke: '#e2e8f0', strokeWidth: 1 }}
                  contentStyle={{ 
                    borderRadius: 16, 
                    border: "1px solid #f1f5f9", 
                    fontSize: 16, 
                    boxShadow: '0 20px 25px -5px rgba(0, 0, 0, 0.1), 0 10px 10px -5px rgba(0, 0, 0, 0.04)',
                    padding: '12px'
                  }} 
                />
                <Bar 
                  dataKey="positive" 
                  name="Info" 
                  fill="#9acb3f" 
                  barSize={12}
                  radius={[6, 6, 0, 0]} 
                  animationDuration={1500}
                />
                <Bar 
                  dataKey="negative" 
                  name="Misinfo" 
                  fill="#f59e0b" 
                  barSize={12}
                  radius={[6, 6, 0, 0]} 
                  animationDuration={1500}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      ) : (
        <div className="h-full w-full rounded-2xl bg-slate-50 animate-pulse" />
      )}
    </div>
  );
}

export function TopicClusterChart({ data }: TopicClusterChartProps) {
  const chartReady = useChartReady();
  const clusterData = data.length ? data : [{ x: 50, y: 50, z: 0, name: "No data" }];
  const minBubble = 400;
  const maxBubble = 3200;

  return (
    <div className="flex h-64 w-full items-center justify-center overflow-hidden rounded-2xl bg-slate-50/30 p-2 border border-slate-100 shadow-inner">
      {chartReady ? (
        <ResponsiveContainer width="100%" height="100%">
          <ScatterChart margin={{ top: 20, right: 20, bottom: 20, left: 20 }}>
            <XAxis type="number" dataKey="x" hide domain={[0, 100]} />
            <YAxis type="number" dataKey="y" hide domain={[0, 100]} />
            <ZAxis type="number" dataKey="z" range={[minBubble, maxBubble]} />
            <Tooltip
              cursor={{ strokeDasharray: "3 3", stroke: '#cbd5e1' }}
              content={({ active, payload }) => {
                if (active && payload && payload.length) {
                  const data = payload[0].payload;
                  return (
                    <div className="rounded-2xl border border-slate-100 bg-white p-4 shadow-2xl flex flex-col gap-1 min-w-[180px]">
                      <p className="text-xs font-black text-slate-400 uppercase tracking-widest mb-1 border-b border-slate-50 pb-1">Topic Cluster</p>
                      <p className="text-base font-extrabold text-slate-900">{data.name}</p>
                      <div className="mt-2 flex items-baseline gap-1">
                        <span className="text-xl font-black text-slate-900">{Number(data.z).toLocaleString()}</span>
                        <span className="text-xs font-black text-slate-500 uppercase tracking-wide">Tweets Volume</span>
                      </div>
                    </div>
                  );
                }
                return null;
              }}
            />
            {clusterData.map((node, index) => (
              <Scatter 
                key={node.name} 
                name={node.name} 
                data={[node]} 
                fill={dashboardClusterColors[index % dashboardClusterColors.length]}
                animationBegin={index * 150}
                animationDuration={1000}
              >
                <Cell fill={dashboardClusterColors[index % dashboardClusterColors.length]} />
                <LabelList 
                  dataKey="name" 
                  position="top" 
                  offset={10}
                  className="fill-slate-600 text-[11px] font-bold" 
                />
              </Scatter>
            ))}
          </ScatterChart>
        </ResponsiveContainer>
      ) : (
        <div className="h-full w-full rounded-2xl bg-slate-50 animate-pulse" />
      )}
    </div>
  );
}

export function AccuracyGauge({ score }: AccuracyGaugeProps) {
  const chartReady = useChartReady();
  const safeScore = Math.max(0, Math.min(100, score));

  return (
    <div className="h-full w-full min-w-0 mt-16 overflow-visible flex items-center justify-center">
      {chartReady ? (
        <ResponsiveContainer width="100%" height="100%">
          <RadialBarChart innerRadius="80%" outerRadius="110%" barSize={16} data={[{ name: "score", value: safeScore }]} startAngle={180} endAngle={0}>
            <PolarAngleAxis type="number" domain={[0, 100]} tick={false} />
            <RadialBar dataKey="value" cornerRadius={12} fill="#2f7f76" />
            <text x="50%" y="65%" textAnchor="middle" dominantBaseline="middle" className="fill-slate-800 text-lg font-bold">
              {safeScore}% Confidence
            </text>
          </RadialBarChart>
        </ResponsiveContainer>
      ) : (
        <div className="h-full w-full rounded-xl bg-slate-100 animate-pulse" />
      )}
    </div>
  );
}
