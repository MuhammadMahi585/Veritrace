import { getSqlPool } from "@/lib/db";
import { ClusterPoint, HeatMapPoint, OverviewData, RatioPoint, SentimentPoint, TopTrend } from "@/lib/dashboard-types";
import { getOrSetServerCache, makeServerCacheKey } from "@/lib/server-cache";

type CountRow = {
  totalTweets: number;
  lastScrape: Date | string | null;
  minCreated: Date | string | null;
  maxCreated: Date | string | null;
};

type TrendCountRow = {
  trendName: string;
  tweetCount: number;
};

type SurgingRow = {
  trendName: string;
  tweetCount: number;
};

type ClusterRow = {
  clusterName: string;
  tweetCount: number;
};

type LocationRow = {
  location: string;
  tweetCount: number;
};

type SentimentCountRow = {
  sentiment: string | null;
  totalCount: number;
};

type TrendSentimentRow = {
  trendName: string;
  sentiment: string | null;
  tweetCount: number;
};

type OverviewFilterOptions = {
  startDate?: string;
  endDate?: string;
  location?: string;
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

function parseSqlDate(value: Date | string | null) {
  if (!value) {
    return null;
  }

  if (value instanceof Date) {
    return Number.isNaN(value.getTime()) ? null : value;
  }

  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

function normalizeDateInput(value?: string) {
  if (!value) {
    return null;
  }

  const trimmed = value.trim();
  if (!trimmed) {
    return null;
  }

  if (!/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
    return null;
  }

  return trimmed;
}

function formatDate(value: Date | string | null) {
  const parsedValue = parseSqlDate(value);

  if (!parsedValue) {
    return "N/A";
  }

  if (!value) {
    return "N/A";
  }

  return new Intl.DateTimeFormat("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(parsedValue);
}

function formatDateTime(value: Date | string | null) {
  const parsedValue = parseSqlDate(value);

  if (!parsedValue) {
    return "N/A";
  }

  return new Intl.DateTimeFormat("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(parsedValue);
}

function safeNumber(value: unknown) {
  if (typeof value === "number" && Number.isFinite(value)) {
    return value;
  }

  if (typeof value === "bigint") {
    const asNumber = Number(value);
    return Number.isFinite(asNumber) ? asNumber : 0;
  }

  if (typeof value === "string") {
    const trimmed = value.trim();
    if (!trimmed) {
      return 0;
    }

    const asNumber = Number(trimmed);
    return Number.isFinite(asNumber) ? asNumber : 0;
  }

  return 0;
}

function fallbackOverviewData(message: string): OverviewData {
  return {
    totalTweets: 0,
    totalTweetsLabel: "0",
    dateRangeLabel: "No data window",
    lastScrapeLabel: "N/A",
    surgingTrends: ["No trend data", "No trend data"],
    sentimentData: [
      { name: "Positive", value: 0, color: "#8fce00" },
      { name: "Negative", value: 0, color: "#f59e0b" },
      { name: "Neutral", value: 0, color: "#2f7f76" },
    ],
    ratioData: [],
    clusterData: [],
    heatMapData: [],
    topTrends: [],
    confidenceScore: 0,
    dataWarning: message,
  };
}

function toHeatLevel(tweetCount: number, maxCount: number): "low" | "medium" | "high" {
  if (maxCount <= 0) {
    return "low";
  }

  const ratio = tweetCount / maxCount;
  if (ratio >= 0.67) {
    return "high";
  }
  if (ratio >= 0.34) {
    return "medium";
  }
  return "low";
}

function normalizeSentiment(value: string | null) {
  if (!value) {
    return "";
  }

  return value.trim().toLowerCase();
}

export async function getDashboardOverviewData(filters?: OverviewFilterOptions): Promise<OverviewData> {
  const cacheKey = makeServerCacheKey("dashboard-overview", {
    startDate: filters?.startDate ?? "",
    endDate: filters?.endDate ?? "",
  });

  return getOrSetServerCache(cacheKey, 30_000, async () => {
    try {
      const pool = await getSqlPool();
      const startDate = normalizeDateInput(filters?.startDate);
      const endDate = normalizeDateInput(filters?.endDate);
      const selectedLocation = filters?.location && filters.location !== "all" ? filters.location : null;

      const startDateBoundary = startDate ?? null;
      const endDateBoundary = endDate ?? null;
      const locationBoundary = selectedLocation;

      const trendIdColumnResult = await pool.request().query<{ columnName: string }>(`
      SELECT TOP (1)
        COLUMN_NAME AS columnName
      FROM INFORMATION_SCHEMA.COLUMNS
      WHERE TABLE_SCHEMA = 'dbo'
        AND TABLE_NAME = 'TwitterTrendTweets_All'
        AND COLUMN_NAME IN ('TrendID', 'TrendId', 'trend_id', 'trendid')
      ORDER BY CASE COLUMN_NAME
        WHEN 'TrendID' THEN 1
        WHEN 'TrendId' THEN 2
        WHEN 'trend_id' THEN 3
        WHEN 'trendid' THEN 4
        ELSE 99
      END
    `);

      const trendIdColumn = trendIdColumnResult.recordset[0]?.columnName ?? null;
      const trendIdExpression = trendIdColumn ? `TRY_CAST([${trendIdColumn}] AS bigint)` : "NULL";

      const columnMapResult = await pool.request().query<{ sentimentTweetIdColumn: string | null, trendTweetIdColumn: string | null }>(`
        SELECT
          CASE
            WHEN COL_LENGTH('dbo.sentiment_analysis_results', 'tweet_id') IS NOT NULL THEN 'tweet_id'
            WHEN COL_LENGTH('dbo.sentiment_analysis_results', 'TweetID') IS NOT NULL THEN 'TweetID'
            WHEN COL_LENGTH('dbo.sentiment_analysis_results', 'TweetId') IS NOT NULL THEN 'TweetId'
            WHEN COL_LENGTH('dbo.sentiment_analysis_results', 'tweetid') IS NOT NULL THEN 'tweetid'
            ELSE NULL
          END AS sentimentTweetIdColumn,
          CASE
            WHEN COL_LENGTH('dbo.TwitterTrendTweets_All', 'TweetID') IS NOT NULL THEN 'TweetID'
            WHEN COL_LENGTH('dbo.TwitterTrendTweets_All', 'tweet_id') IS NOT NULL THEN 'tweet_id'
            WHEN COL_LENGTH('dbo.TwitterTrendTweets_All', 'TweetId') IS NOT NULL THEN 'TweetId'
            WHEN COL_LENGTH('dbo.TwitterTrendTweets_All', 'tweetid') IS NOT NULL THEN 'tweetid'
            ELSE NULL
          END AS trendTweetIdColumn
      `);

      const columnMap = columnMapResult.recordset[0] ?? { sentimentTweetIdColumn: null, trendTweetIdColumn: null };
      const canJoin = Boolean(columnMap.sentimentTweetIdColumn && columnMap.trendTweetIdColumn);

      const countRequest = pool
        .request()
        .input("startDate", startDateBoundary)
        .input("endDate", endDateBoundary)
        .input("location", locationBoundary)
        .query<CountRow>(`
      WITH parsed AS (
        SELECT
          UserLocation,
          COALESCE(
            TRY_CONVERT(datetime2, TweetCollectedAt, 126),
            TRY_CONVERT(datetime2, TweetCollectedAt, 120),
            TRY_CONVERT(datetime2, TweetCollectedAt, 103),
            TRY_CONVERT(datetime2, TweetCollectedAt, 105),
            TRY_CAST(TweetCollectedAt AS datetime2)
          ) AS parsedTweetCollectedAt,
          COALESCE(
            TRY_CONVERT(datetime2, CreatedAt, 126),
            TRY_CONVERT(datetime2, CreatedAt, 120),
            TRY_CONVERT(datetime2, CreatedAt, 103),
            TRY_CONVERT(datetime2, CreatedAt, 105),
            TRY_CONVERT(datetime2, CreatedAt, 101),
            TRY_CONVERT(datetime2, CreatedAt, 112),
            TRY_CAST(CreatedAt AS datetime2)
          ) AS parsedCreatedAt,
          COALESCE(
            TRY_CONVERT(datetime2, CreatedAt, 126),
            TRY_CONVERT(datetime2, CreatedAt, 120),
            TRY_CONVERT(datetime2, CreatedAt, 103),
            TRY_CONVERT(datetime2, CreatedAt, 105),
            TRY_CONVERT(datetime2, CreatedAt, 101),
            TRY_CONVERT(datetime2, CreatedAt, 112),
            TRY_CAST(CreatedAt AS datetime2),
            TRY_CONVERT(datetime2, TweetCollectedAt, 126),
            TRY_CONVERT(datetime2, TweetCollectedAt, 120),
            TRY_CONVERT(datetime2, TweetCollectedAt, 103),
            TRY_CONVERT(datetime2, TweetCollectedAt, 105),
            TRY_CONVERT(datetime2, TweetCollectedAt, 101),
            TRY_CONVERT(datetime2, TweetCollectedAt, 112),
            TRY_CAST(TweetCollectedAt AS datetime2)
          ) AS parsedFilterDate
        FROM dbo.TwitterTrendTweets_All
      )
      SELECT
        COUNT_BIG(1) AS totalTweets,
        MAX(parsedTweetCollectedAt) AS lastScrape,
        MIN(parsedCreatedAt) AS minCreated,
        MAX(parsedCreatedAt) AS maxCreated
      FROM parsed
      WHERE (@startDate IS NULL OR CAST(parsedFilterDate AS date) >= TRY_CAST(@startDate AS date))
        AND (@endDate IS NULL OR CAST(parsedFilterDate AS date) <= TRY_CAST(@endDate AS date))
        AND (@location IS NULL OR UserLocation = @location)
    `);

      const trendCountsRequest = pool
        .request()
        .input("startDate", startDateBoundary)
        .input("endDate", endDateBoundary)
        .input("location", locationBoundary)
        .query<TrendCountRow>(`
      WITH parsed AS (
        SELECT
          TrendName,
          UserLocation,
          COALESCE(
            TRY_CONVERT(datetime2, CreatedAt, 126),
            TRY_CONVERT(datetime2, CreatedAt, 120),
            TRY_CONVERT(datetime2, CreatedAt, 103),
            TRY_CONVERT(datetime2, CreatedAt, 105),
            TRY_CONVERT(datetime2, CreatedAt, 101),
            TRY_CONVERT(datetime2, CreatedAt, 112),
            TRY_CAST(CreatedAt AS datetime2)
          ) AS parsedCreatedAt,
          COALESCE(
            TRY_CONVERT(datetime2, CreatedAt, 126),
            TRY_CONVERT(datetime2, CreatedAt, 120),
            TRY_CONVERT(datetime2, CreatedAt, 103),
            TRY_CONVERT(datetime2, CreatedAt, 105),
            TRY_CONVERT(datetime2, CreatedAt, 101),
            TRY_CONVERT(datetime2, CreatedAt, 112),
            TRY_CAST(CreatedAt AS datetime2),
            TRY_CONVERT(datetime2, TweetCollectedAt, 126),
            TRY_CONVERT(datetime2, TweetCollectedAt, 120),
            TRY_CONVERT(datetime2, TweetCollectedAt, 103),
            TRY_CONVERT(datetime2, TweetCollectedAt, 105),
            TRY_CONVERT(datetime2, TweetCollectedAt, 101),
            TRY_CONVERT(datetime2, TweetCollectedAt, 112),
            TRY_CAST(TweetCollectedAt AS datetime2)
          ) AS parsedFilterDate
        FROM dbo.TwitterTrendTweets_All
      )
      SELECT TOP (10)
        TrendName AS trendName,
        COUNT_BIG(1) AS tweetCount
      FROM parsed
      WHERE (@startDate IS NULL OR CAST(parsedFilterDate AS date) >= TRY_CAST(@startDate AS date))
        AND (@endDate IS NULL OR CAST(parsedFilterDate AS date) <= TRY_CAST(@endDate AS date))
        AND (@location IS NULL OR UserLocation = @location)
      GROUP BY TrendName
      ORDER BY COUNT_BIG(1) DESC
    `);

      const surgingRequest = pool
        .request()
        .input("startDate", startDateBoundary)
        .input("endDate", endDateBoundary)
        .input("location", locationBoundary)
        .query<SurgingRow>(`
      WITH parsed AS (
        SELECT
          TrendName,
          UserLocation,
          ${trendIdExpression} AS trendId,
          COALESCE(
            TRY_CONVERT(datetime2, CreatedAt, 126),
            TRY_CONVERT(datetime2, CreatedAt, 120),
            TRY_CONVERT(datetime2, CreatedAt, 103),
            TRY_CONVERT(datetime2, CreatedAt, 105),
            TRY_CONVERT(datetime2, CreatedAt, 101),
            TRY_CONVERT(datetime2, CreatedAt, 112),
            TRY_CAST(CreatedAt AS datetime2),
            TRY_CONVERT(datetime2, TweetCollectedAt, 126),
            TRY_CONVERT(datetime2, TweetCollectedAt, 120),
            TRY_CONVERT(datetime2, TweetCollectedAt, 103),
            TRY_CONVERT(datetime2, TweetCollectedAt, 105),
            TRY_CONVERT(datetime2, TweetCollectedAt, 101),
            TRY_CONVERT(datetime2, TweetCollectedAt, 112),
            TRY_CAST(TweetCollectedAt AS datetime2)
          ) AS parsedFilterDate
        FROM dbo.TwitterTrendTweets_All
      ),
      filtered AS (
        SELECT
          TrendName,
          trendId,
          CAST(parsedFilterDate AS date) AS trendDate
        FROM parsed
        WHERE parsedFilterDate IS NOT NULL
          ${trendIdColumn ? "AND trendId IS NOT NULL" : ""}
          AND (@startDate IS NULL OR CAST(parsedFilterDate AS date) >= TRY_CAST(@startDate AS date))
          AND (@endDate IS NULL OR CAST(parsedFilterDate AS date) <= TRY_CAST(@endDate AS date))
          AND (@location IS NULL OR UserLocation = @location)
      ),
      latest AS (
        SELECT MAX(trendDate) AS latestDate
        FROM filtered
      )
      SELECT TOP (2)
        f.TrendName AS trendName,
        COUNT_BIG(1) AS tweetCount
      FROM filtered f
      CROSS JOIN latest l
      WHERE f.trendDate = l.latestDate
      GROUP BY f.TrendName
      ORDER BY ${trendIdColumn ? "MIN(f.trendId) ASC," : ""} COUNT_BIG(1) DESC
    `);

      const clusterRequest = pool
        .request()
        .input("startDate", startDateBoundary)
        .input("endDate", endDateBoundary)
        .input("location", locationBoundary)
        .query<ClusterRow>(`
      WITH filtered_tweets AS (
        SELECT [${columnMap.trendTweetIdColumn}] AS tweetId
        FROM dbo.TwitterTrendTweets_All
        WHERE (@location IS NULL OR UserLocation = @location)
      ),
      parsed AS (
        SELECT
          COALESCE(NULLIF(c.cluster_name, ''), 'Unlabeled') AS clusterName,
          COALESCE(
            TRY_CONVERT(datetime2, c.created_date, 126),
            TRY_CONVERT(datetime2, c.created_date, 120),
            TRY_CONVERT(datetime2, c.created_date, 103),
            TRY_CONVERT(datetime2, c.created_date, 105),
            TRY_CAST(c.created_date AS datetime2)
          ) AS parsedCreatedDate
        FROM dbo.tweet_clustering_results c
        ${locationBoundary ? `INNER JOIN filtered_tweets ft ON ft.tweetId = c.[${columnMap.sentimentTweetIdColumn}]` : ""}
      )
      SELECT TOP (8)
        clusterName,
        COUNT_BIG(1) AS tweetCount
      FROM parsed
      WHERE (@startDate IS NULL OR CAST(parsedCreatedDate AS date) >= TRY_CAST(@startDate AS date))
        AND (@endDate IS NULL OR CAST(parsedCreatedDate AS date) <= TRY_CAST(@endDate AS date))
      GROUP BY clusterName
      ORDER BY COUNT_BIG(1) DESC
    `);

      const locationRequest = pool
        .request()
        .input("startDate", startDateBoundary)
        .input("endDate", endDateBoundary)
        .input("location", locationBoundary)
        .query<LocationRow>(`
      WITH parsed AS (
        SELECT
          LTRIM(RTRIM(UserLocation)) AS location,
          COALESCE(
            TRY_CONVERT(datetime2, CreatedAt, 126),
            TRY_CONVERT(datetime2, CreatedAt, 120),
            TRY_CONVERT(datetime2, CreatedAt, 103),
            TRY_CONVERT(datetime2, CreatedAt, 105),
            TRY_CONVERT(datetime2, CreatedAt, 101),
            TRY_CONVERT(datetime2, CreatedAt, 112),
            TRY_CAST(CreatedAt AS datetime2)
          ) AS parsedCreatedAt,
          COALESCE(
            TRY_CONVERT(datetime2, CreatedAt, 126),
            TRY_CONVERT(datetime2, CreatedAt, 120),
            TRY_CONVERT(datetime2, CreatedAt, 103),
            TRY_CONVERT(datetime2, CreatedAt, 105),
            TRY_CONVERT(datetime2, CreatedAt, 101),
            TRY_CONVERT(datetime2, CreatedAt, 112),
            TRY_CAST(CreatedAt AS datetime2),
            TRY_CONVERT(datetime2, TweetCollectedAt, 126),
            TRY_CONVERT(datetime2, TweetCollectedAt, 120),
            TRY_CONVERT(datetime2, TweetCollectedAt, 103),
            TRY_CONVERT(datetime2, TweetCollectedAt, 105),
            TRY_CONVERT(datetime2, TweetCollectedAt, 101),
            TRY_CONVERT(datetime2, TweetCollectedAt, 112),
            TRY_CAST(TweetCollectedAt AS datetime2)
          ) AS parsedFilterDate
        FROM dbo.TwitterTrendTweets_All
      )
      SELECT TOP (8)
        location,
        COUNT_BIG(1) AS tweetCount
      FROM parsed
      WHERE location IS NOT NULL
        AND location <> ''
        AND (@startDate IS NULL OR CAST(parsedFilterDate AS date) >= TRY_CAST(@startDate AS date))
        AND (@endDate IS NULL OR CAST(parsedFilterDate AS date) <= TRY_CAST(@endDate AS date))
        AND (@location IS NULL OR location = @location)
      GROUP BY location
      ORDER BY COUNT_BIG(1) DESC
    `);

      const confidenceRequest = pool
        .request()
        .input("startDate", startDateBoundary)
        .input("endDate", endDateBoundary)
        .input("location", locationBoundary)
        .query<{ avgConfidence: number }>(`
      WITH filtered_tweets AS (
        SELECT [${columnMap.trendTweetIdColumn}] AS tweetId
        FROM dbo.TwitterTrendTweets_All
        WHERE (@location IS NULL OR UserLocation = @location)
      ),
      parsed AS (
        SELECT
          f.fake_label,
          f.fake_prob,
          COALESCE(
            TRY_CONVERT(datetime2, f.processed_at, 126),
            TRY_CONVERT(datetime2, f.processed_at, 120),
            TRY_CAST(f.processed_at AS datetime2)
          ) AS parsedProcessedAt
        FROM dbo.fake_detection_results f
        INNER JOIN filtered_tweets ft ON ft.tweetId = f.tweet_id
      )
      SELECT
        AVG(CASE WHEN fake_label = 1 THEN fake_prob ELSE (1.0 - fake_prob) END) * 100.0 AS avgConfidence
      FROM parsed
      WHERE (@startDate IS NULL OR CAST(parsedProcessedAt AS date) >= TRY_CAST(@startDate AS date))
        AND (@endDate IS NULL OR CAST(parsedProcessedAt AS date) <= TRY_CAST(@endDate AS date))
    `);


      const sentimentRequest = pool
        .request()
        .input("startDate", startDateBoundary)
        .input("endDate", endDateBoundary)
        .input("location", locationBoundary)
        .query<SentimentCountRow>(`
      WITH filtered_tweets AS (
        SELECT [${columnMap.trendTweetIdColumn}] AS tweetId
        FROM dbo.TwitterTrendTweets_All
        WHERE (@location IS NULL OR UserLocation = @location)
      ),
      parsed AS (
        SELECT
          s.sentiment,
          COALESCE(
            TRY_CONVERT(datetime2, s.created_date, 126),
            TRY_CONVERT(datetime2, s.created_date, 120),
            TRY_CONVERT(datetime2, s.created_date, 103),
            TRY_CONVERT(datetime2, s.created_date, 105),
            TRY_CONVERT(datetime2, s.created_date, 101),
            TRY_CONVERT(datetime2, s.created_date, 112),
            TRY_CAST(s.created_date AS datetime2)
          ) AS parsedCreatedDate
        FROM dbo.sentiment_analysis_results s
        ${locationBoundary ? `INNER JOIN filtered_tweets ft ON ft.tweetId = s.[${columnMap.sentimentTweetIdColumn}]` : ""}
      )
      SELECT
        sentiment,
        COUNT_BIG(1) AS totalCount
      FROM parsed
      WHERE (@startDate IS NULL OR CAST(parsedCreatedDate AS date) >= TRY_CAST(@startDate AS date))
        AND (@endDate IS NULL OR CAST(parsedCreatedDate AS date) <= TRY_CAST(@endDate AS date))
      GROUP BY sentiment
    `);

      const trendSentimentRequest = canJoin
        ? pool.request()
          .input("startDate", startDateBoundary)
          .input("endDate", endDateBoundary)
          .input("location", locationBoundary)
          .query<TrendSentimentRow>(`
            WITH filtered_trends_raw AS (
              SELECT
                TrendName,
                [${columnMap.trendTweetIdColumn}] AS tweetId,
                COALESCE(
                  TRY_CONVERT(datetime2, CreatedAt, 126),
                  TRY_CONVERT(datetime2, CreatedAt, 120),
                  TRY_CONVERT(datetime2, CreatedAt, 103),
                  TRY_CONVERT(datetime2, CreatedAt, 105),
                  TRY_CONVERT(datetime2, CreatedAt, 101),
                  TRY_CONVERT(datetime2, CreatedAt, 112),
                  TRY_CAST(CreatedAt AS datetime2),
                  TRY_CONVERT(datetime2, TweetCollectedAt, 126),
                  TRY_CONVERT(datetime2, TweetCollectedAt, 120),
                  TRY_CONVERT(datetime2, TweetCollectedAt, 103),
                  TRY_CONVERT(datetime2, TweetCollectedAt, 105),
                  TRY_CONVERT(datetime2, TweetCollectedAt, 101),
                  TRY_CONVERT(datetime2, TweetCollectedAt, 112),
                  TRY_CAST(TweetCollectedAt AS datetime2)
                ) AS parsedFilterDate
              FROM dbo.TwitterTrendTweets_All
              WHERE (@location IS NULL OR UserLocation = @location)
            ),
            top_trends AS (
              SELECT TOP (10) TrendName
              FROM filtered_trends_raw
              WHERE (@startDate IS NULL OR CAST(parsedFilterDate AS date) >= TRY_CAST(@startDate AS date))
                AND (@endDate IS NULL OR CAST(parsedFilterDate AS date) <= TRY_CAST(@endDate AS date))
              GROUP BY TrendName
              ORDER BY COUNT_BIG(1) DESC
            )
            SELECT 
              t.TrendName AS trendName,
              s.sentiment,
              COUNT_BIG(1) AS tweetCount
            FROM filtered_trends_raw t
            INNER JOIN top_trends tt ON tt.TrendName = t.TrendName
            INNER JOIN dbo.sentiment_analysis_results s ON s.[${columnMap.sentimentTweetIdColumn}] = t.tweetId
            WHERE (@startDate IS NULL OR CAST(t.parsedFilterDate AS date) >= TRY_CAST(@startDate AS date))
              AND (@endDate IS NULL OR CAST(t.parsedFilterDate AS date) <= TRY_CAST(@endDate AS date))
            GROUP BY t.TrendName, s.sentiment
          `)
        : Promise.resolve({ recordset: [] as TrendSentimentRow[] });

      const trendFakeRequest = pool
        .request()
        .input("startDate", startDateBoundary)
        .input("endDate", endDateBoundary)
        .input("location", locationBoundary)
        .query<{ trendName: string, fake_label: number, tweetCount: number }>(`
            WITH filtered_trends_raw AS (
              SELECT
                TrendName,
                [${columnMap.trendTweetIdColumn}] AS tweetId,
                COALESCE(
                  TRY_CONVERT(datetime2, CreatedAt, 126),
                  TRY_CONVERT(datetime2, CreatedAt, 120),
                  TRY_CAST(CreatedAt AS datetime2),
                  TRY_CONVERT(datetime2, TweetCollectedAt, 126),
                  TRY_CONVERT(datetime2, TweetCollectedAt, 120),
                  TRY_CAST(TweetCollectedAt AS datetime2)
                ) AS parsedFilterDate
              FROM dbo.TwitterTrendTweets_All
              WHERE (@location IS NULL OR UserLocation = @location)
            ),
            top_trends AS (
              SELECT TOP (10) TrendName
              FROM filtered_trends_raw
              WHERE (@startDate IS NULL OR CAST(parsedFilterDate AS date) >= TRY_CAST(@startDate AS date))
                AND (@endDate IS NULL OR CAST(parsedFilterDate AS date) <= TRY_CAST(@endDate AS date))
              GROUP BY TrendName
              ORDER BY COUNT_BIG(1) DESC
            )
            SELECT 
              t.TrendName AS trendName,
              f.fake_label,
              COUNT_BIG(1) AS tweetCount
            FROM filtered_trends_raw t
            INNER JOIN top_trends tt ON tt.TrendName = t.TrendName
            INNER JOIN dbo.fake_detection_results f ON f.tweet_id = t.tweetId
            WHERE (@startDate IS NULL OR CAST(t.parsedFilterDate AS date) >= TRY_CAST(@startDate AS date))
              AND (@endDate IS NULL OR CAST(t.parsedFilterDate AS date) <= TRY_CAST(@endDate AS date))
            GROUP BY t.TrendName, f.fake_label
        `);

      const [
        countResult,
        trendCountsResult,
        surgingResult,
        clusterResult,
        locationResult,
        sentimentResult,
        trendSentimentResult,
        confidenceResult,
        trendFakeResult,
      ] = await Promise.all([
        countRequest,
        trendCountsRequest,
        surgingRequest,
        clusterRequest,
        locationRequest,
        sentimentRequest,
        trendSentimentRequest,
        confidenceRequest,
        trendFakeRequest,
      ]);

    const countRow = countResult.recordset[0] ?? {
      totalTweets: 0,
      lastScrape: null,
      minCreated: null,
      maxCreated: null,
    };

    const trendSentimentMap = new Map<string, { positive: number, negative: number, neutral: number }>();
    trendSentimentResult.recordset.forEach((row: TrendSentimentRow) => {
      const name = row.trendName;
      if (!trendSentimentMap.has(name)) {
        trendSentimentMap.set(name, { positive: 0, negative: 0, neutral: 0 });
      }
      const counts = trendSentimentMap.get(name)!;
      const key = normalizeSentiment(row.sentiment);
      const count = safeNumber(row.tweetCount);

      if (key === "positive" || key === "verified") {
        counts.positive += count;
      } else if (key === "negative" || key === "misinformation" || key === "misinfo") {
        counts.negative += count;
      } else {
        counts.neutral += count;
      }
    });

    const surgingTrends = surgingResult.recordset.map((row: SurgingRow) => row.trendName).slice(0, 2);

    while (surgingTrends.length < 2) {
      surgingTrends.push("No trend data");
    }

    const sentimentCounts = sentimentResult.recordset.reduce(
      (acc: { positive: number; negative: number; neutral: number }, row: SentimentCountRow) => {
        const key = normalizeSentiment(row.sentiment);
        const count = safeNumber(row.totalCount);

        if (key === "positive" || key === "verified") {
          acc.positive += count;
        } else if (key === "negative" || key === "misinformation" || key === "misinfo") {
          acc.negative += count;
        } else if (key === "neutral") {
          acc.neutral += count;
        } else {
          acc.neutral += count;
        }

        return acc;
      },
      { positive: 0, negative: 0, neutral: 0 },
    );

    const sentimentData: SentimentPoint[] = [
      { name: "Positive", value: sentimentCounts.positive, color: "#8fce00" },
      { name: "Negative", value: sentimentCounts.negative, color: "#f59e0b" },
      { name: "Neutral", value: sentimentCounts.neutral, color: "#2f7f76" },
    ];

    const directionalSentimentTotal = sentimentCounts.positive + sentimentCounts.negative;
    const accuracyScore = directionalSentimentTotal
      ? Math.round((sentimentCounts.positive / directionalSentimentTotal) * 100)
      : 0;

    const trendFakeMap = new Map<string, { info: number, misinfo: number }>();
    trendFakeResult.recordset.forEach((row: { trendName: string, fake_label: number, tweetCount: number }) => {
      const name = row.trendName;
      if (!trendFakeMap.has(name)) {
        trendFakeMap.set(name, { info: 0, misinfo: 0 });
      }
      const counts = trendFakeMap.get(name)!;
      const count = safeNumber(row.tweetCount);
      if (row.fake_label === 1) {
        counts.misinfo += count;
      } else {
        counts.info += count;
      }
    });

    const topTrends: TopTrend[] = trendCountsResult.recordset.map((row: TrendCountRow) => ({
      name: row.trendName,
      tweets: safeNumber(row.tweetCount),
      level: "verified",
      sentiment: trendSentimentMap.get(row.trendName) || { positive: 0, negative: 0, neutral: 0 },
      misinfoData: trendFakeMap.get(row.trendName) || { info: 0, misinfo: 0 },
    }));

    const ratioData: RatioPoint[] = Array.from(trendFakeMap.entries()).map(([trend, counts]) => ({
      trend: trend.length > 10 ? trend.slice(0, 10) + "..." : trend,
      positive: counts.info,
      negative: counts.misinfo,
    }));

    const clusterData: ClusterPoint[] = clusterResult.recordset.map((row: ClusterRow, index: number) => {
      const total = clusterResult.recordset.length;
      const angle = (index / Math.max(1, total)) * Math.PI * 2;
      const radius = 30; 
      return {
        name: row.clusterName,
        z: safeNumber(row.tweetCount),
        x: 50 + Math.cos(angle) * radius,
        y: 50 + Math.sin(angle) * radius,
      };
    });

    const maxLocationCount = Math.max(
      0,
      ...locationResult.recordset.map((row: LocationRow) => safeNumber(row.tweetCount)),
    );

    const heatMapData: HeatMapPoint[] = locationResult.recordset.map((row: LocationRow) => {
      const tweets = safeNumber(row.tweetCount);
      return {
        location: row.location,
        tweets,
        level: toHeatLevel(tweets, maxLocationCount),
      };
    });

      return {
        totalTweets: safeNumber(countRow.totalTweets),
        totalTweetsLabel: formatCompact(safeNumber(countRow.totalTweets)),
        dateRangeLabel: `${formatDate(countRow.minCreated)} - ${formatDate(countRow.maxCreated)}`,
        lastScrapeLabel: formatDateTime(countRow.lastScrape),
        surgingTrends,
        sentimentData,
        ratioData,
        clusterData,
        heatMapData,
        topTrends,
        confidenceScore: Math.round(safeNumber(confidenceResult.recordset[0]?.avgConfidence)),
        dataWarning: null,
      };

    } catch (error) {
      const message = error instanceof Error ? error.message : "Unknown SQL dashboard error";
      return fallbackOverviewData(`Dashboard data fallback enabled: ${message}`);
    }
  });
}
