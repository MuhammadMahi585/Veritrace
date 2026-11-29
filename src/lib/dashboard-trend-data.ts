import { getSqlPool } from "@/lib/db";
import { getOrSetServerCache, makeServerCacheKey } from "@/lib/server-cache";

type TrendSummaryRow = {
  trendName: string;
  tweetCount: number | string | bigint;
  latestSeen: Date | string | null;
};

type AvailableTrendRow = {
  trendName: string;
};

type TrendCountRow = {
  trendCount: number | string | bigint;
  totalTweets: number | string | bigint;
};

type DailyVolumeRow = {
  dayLabel: string;
  tweetCount: number | string | bigint;
};

type LocationRow = {
  location: string;
  tweetCount: number | string | bigint;
};

type PosterOrderRow = {
  tweetId: string | number | bigint;
  screenName: string | null;
  userName: string | null;
  userLocation: string | null;
  postedAt: Date | string | null;
};

type TopPosterRow = {
  posterName: string | null;
  tweetCount: number | string | bigint;
};

export type TrendSummary = {
  trendName: string;
  tweetCount: number;
  latestSeen: string;
  sentiment?: { positive: number, negative: number, neutral: number };
  misinfoData?: { info: number, misinfo: number };
};

export type DailyVolumePoint = {
  dayLabel: string;
  tweetCount: number;
};

export type PosterTreeNode = {
  id: string;
  parentId: string | null;
  label: string;
  location: string;
  postedAt: string;
  ordinal: number;
};

export type PosterTimelinePoint = {
  sequence: number;
  postedAtLabel: string;
  epochMs: number;
};

export type TrendHeatMapPoint = {
  location: string;
  tweets: number;
  level: "low" | "medium" | "high";
};

type TrendFilterOptions = {
  startDate?: string;
  endDate?: string;
  trendName?: string;
};

export type DiffusionGraphNode = {
  id: string;
  label: string;
  type: "seed" | "frequent" | "popular" | "normal";
  location: string;
  time: string;
  sequence: number;
  size: number;
};

export type DiffusionGraphEdge = {
  source: string;
  target: string;
};

export type TrendPageData = {
  totalTweets: number;
  trendCount: number;
  topTrends: TrendSummary[];
  availableTrends: string[];
  selectedTrendName: string;
  selectedStartDate: string;
  selectedEndDate: string;
  dailyVolume: DailyVolumePoint[];
  posterTree: PosterTreeNode[];
  posterTimeline: PosterTimelinePoint[];
  diffusionGraph: {
    nodes: DiffusionGraphNode[];
    edges: DiffusionGraphEdge[];
  };
  trendHeatMap: TrendHeatMapPoint[];
  firstPoster: string;
  secondPoster: string;
  topPoster: { name: string; tweetCount: number } | null;
  top5Posters: Array<{ name: string; appearances: number }>;
  warning: string | null;
};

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

function safeNumber(value: unknown) {
  if (typeof value === "number" && Number.isFinite(value)) {
    return value;
  }

  if (typeof value === "bigint") {
    const asNumber = Number(value);
    return Number.isFinite(asNumber) ? asNumber : 0;
  }

  if (typeof value === "string") {
    const asNumber = Number(value.trim());
    return Number.isFinite(asNumber) ? asNumber : 0;
  }

  return 0;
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

function normalizeTrendInput(value?: string) {
  if (!value) {
    return null;
  }

  const trimmed = value.trim();
  return trimmed.length ? trimmed : null;
}

function formatDate(value: Date | string | null) {
  if (!value) {
    return "N/A";
  }

  const parsed = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(parsed.getTime())) {
    return "N/A";
  }

  return new Intl.DateTimeFormat("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(parsed);
}

function parseDateTime(value: Date | string | null) {
  if (!value) {
    return null;
  }

  const parsed = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(parsed.getTime())) {
    return null;
  }

  return parsed;
}

function formatDateTime(value: Date | string | null) {
  const parsed = parseDateTime(value);

  if (!parsed) {
    return "N/A";
  }

  return new Intl.DateTimeFormat("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(parsed);
}

function formatTimeOnly(value: Date | string | null) {
  const parsed = parseDateTime(value);

  if (!parsed) {
    return "N/A";
  }

  return new Intl.DateTimeFormat("en-GB", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(parsed);
}

function fallbackTrendData(message: string): TrendPageData {
  return {
    totalTweets: 0,
    trendCount: 0,
    topTrends: [],
    availableTrends: [],
    selectedTrendName: "",
    selectedStartDate: "",
    selectedEndDate: "",
    dailyVolume: [],
    posterTree: [],
    posterTimeline: [],
    diffusionGraph: { nodes: [], edges: [] },
    trendHeatMap: [],
    firstPoster: "N/A",
    secondPoster: "N/A",
    topPoster: null,
    top5Posters: [],
    warning: message,
  };
}

export async function getTrendPageData(filters?: TrendFilterOptions): Promise<TrendPageData> {
  const cacheKey = makeServerCacheKey("dashboard-trend", {
    startDate: filters?.startDate ?? "",
    endDate: filters?.endDate ?? "",
    trendName: filters?.trendName ?? "",
  });

  return getOrSetServerCache(cacheKey, 30_000, async () => {
    try {
      const pool = await getSqlPool();
      const startDate = normalizeDateInput(filters?.startDate);
      const endDate = normalizeDateInput(filters?.endDate);
      const trendName = normalizeTrendInput(filters?.trendName);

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

      const topTrendsPromise = pool
        .request()
        .input("startDate", startDate)
        .input("endDate", endDate)
        .input("trendName", trendName)
        .query<TrendSummaryRow>(`
      WITH parsed AS (
        SELECT
          TrendName,
          COALESCE(
            TRY_CONVERT(datetime2, CreatedAt, 126),
            TRY_CONVERT(datetime2, CreatedAt, 120),
            TRY_CONVERT(datetime2, CreatedAt, 103),
            TRY_CONVERT(datetime2, CreatedAt, 105),
            TRY_CONVERT(datetime2, CreatedAt, 101),
            TRY_CONVERT(datetime2, CreatedAt, 112),
            CAST(TRY_PARSE(CONVERT(nvarchar(100), CreatedAt) AS datetimeoffset USING 'en-US') AS datetime2),
            CAST(TRY_PARSE(REPLACE(CONVERT(nvarchar(100), CreatedAt), ' +0000', '') AS datetime2 USING 'en-US') AS datetime2),
            TRY_CAST(CreatedAt AS datetime2),
            TRY_CONVERT(datetime2, TweetCollectedAt, 126),
            TRY_CONVERT(datetime2, TweetCollectedAt, 120),
            TRY_CONVERT(datetime2, TweetCollectedAt, 103),
            TRY_CONVERT(datetime2, TweetCollectedAt, 105),
            TRY_CONVERT(datetime2, TweetCollectedAt, 101),
            TRY_CONVERT(datetime2, TweetCollectedAt, 112),
            CAST(TRY_PARSE(CONVERT(nvarchar(100), TweetCollectedAt) AS datetimeoffset USING 'en-US') AS datetime2),
            CAST(TRY_PARSE(REPLACE(CONVERT(nvarchar(100), TweetCollectedAt), ' +0000', '') AS datetime2 USING 'en-US') AS datetime2),
            TRY_CAST(TweetCollectedAt AS datetime2)
          ) AS parsedFilterDate
        FROM dbo.TwitterTrendTweets_All
      )
      SELECT TOP (20)
        TrendName AS trendName,
        COUNT_BIG(1) AS tweetCount,
        MAX(parsedFilterDate) AS latestSeen
      FROM parsed
      WHERE (
        @trendName IS NULL
        OR LOWER(LTRIM(RTRIM(TrendName))) = LOWER(LTRIM(RTRIM(@trendName)))
      )
        AND (@startDate IS NULL OR CAST(parsedFilterDate AS date) >= TRY_CAST(@startDate AS date))
        AND (@endDate IS NULL OR CAST(parsedFilterDate AS date) <= TRY_CAST(@endDate AS date))
      GROUP BY TrendName
      ORDER BY COUNT_BIG(1) DESC
    `);

      const availableTrendsPromise = pool
        .request()
        .input("startDate", startDate)
        .input("endDate", endDate)
        .query<AvailableTrendRow>(`
      WITH parsed AS (
        SELECT
          TrendName,
          COALESCE(
            TRY_CONVERT(datetime2, CreatedAt, 126),
            TRY_CONVERT(datetime2, CreatedAt, 120),
            TRY_CONVERT(datetime2, CreatedAt, 103),
            TRY_CONVERT(datetime2, CreatedAt, 105),
            TRY_CONVERT(datetime2, CreatedAt, 101),
            TRY_CONVERT(datetime2, CreatedAt, 112),
            CAST(TRY_PARSE(CONVERT(nvarchar(100), CreatedAt) AS datetimeoffset USING 'en-US') AS datetime2),
            CAST(TRY_PARSE(REPLACE(CONVERT(nvarchar(100), CreatedAt), ' +0000', '') AS datetime2 USING 'en-US') AS datetime2),
            TRY_CAST(CreatedAt AS datetime2),
            TRY_CONVERT(datetime2, TweetCollectedAt, 126),
            TRY_CONVERT(datetime2, TweetCollectedAt, 120),
            TRY_CONVERT(datetime2, TweetCollectedAt, 103),
            TRY_CONVERT(datetime2, TweetCollectedAt, 105),
            TRY_CONVERT(datetime2, TweetCollectedAt, 101),
            TRY_CONVERT(datetime2, TweetCollectedAt, 112),
            CAST(TRY_PARSE(CONVERT(nvarchar(100), TweetCollectedAt) AS datetimeoffset USING 'en-US') AS datetime2),
            CAST(TRY_PARSE(REPLACE(CONVERT(nvarchar(100), TweetCollectedAt), ' +0000', '') AS datetime2 USING 'en-US') AS datetime2),
            TRY_CAST(TweetCollectedAt AS datetime2)
          ) AS parsedFilterDate
        FROM dbo.TwitterTrendTweets_All
      )
      SELECT TOP (200)
        TrendName AS trendName
      FROM parsed
      WHERE TrendName IS NOT NULL
        AND LTRIM(RTRIM(TrendName)) <> ''
        AND (@startDate IS NULL OR CAST(parsedFilterDate AS date) >= TRY_CAST(@startDate AS date))
        AND (@endDate IS NULL OR CAST(parsedFilterDate AS date) <= TRY_CAST(@endDate AS date))
      GROUP BY TrendName
      ORDER BY TrendName ASC
    `);

      const trendCountPromise = pool
        .request()
        .input("startDate", startDate)
        .input("endDate", endDate)
        .input("trendName", trendName)
        .query<TrendCountRow>(`
      WITH parsed AS (
        SELECT
          TrendName,
          COALESCE(
            TRY_CONVERT(datetime2, CreatedAt, 126),
            TRY_CONVERT(datetime2, CreatedAt, 120),
            TRY_CONVERT(datetime2, CreatedAt, 103),
            TRY_CONVERT(datetime2, CreatedAt, 105),
            TRY_CONVERT(datetime2, CreatedAt, 101),
            TRY_CONVERT(datetime2, CreatedAt, 112),
            CAST(TRY_PARSE(CONVERT(nvarchar(100), CreatedAt) AS datetimeoffset USING 'en-US') AS datetime2),
            CAST(TRY_PARSE(REPLACE(CONVERT(nvarchar(100), CreatedAt), ' +0000', '') AS datetime2 USING 'en-US') AS datetime2),
            TRY_CAST(CreatedAt AS datetime2),
            TRY_CONVERT(datetime2, TweetCollectedAt, 126),
            TRY_CONVERT(datetime2, TweetCollectedAt, 120),
            TRY_CONVERT(datetime2, TweetCollectedAt, 103),
            TRY_CONVERT(datetime2, TweetCollectedAt, 105),
            TRY_CONVERT(datetime2, TweetCollectedAt, 101),
            TRY_CONVERT(datetime2, TweetCollectedAt, 112),
            CAST(TRY_PARSE(CONVERT(nvarchar(100), TweetCollectedAt) AS datetimeoffset USING 'en-US') AS datetime2),
            CAST(TRY_PARSE(REPLACE(CONVERT(nvarchar(100), TweetCollectedAt), ' +0000', '') AS datetime2 USING 'en-US') AS datetime2),
            TRY_CAST(TweetCollectedAt AS datetime2)
          ) AS parsedFilterDate
        FROM dbo.TwitterTrendTweets_All
      )
      SELECT
        COUNT(DISTINCT LTRIM(RTRIM(TrendName))) AS trendCount,
        COUNT_BIG(1) AS totalTweets
      FROM parsed
      WHERE TrendName IS NOT NULL
        AND LTRIM(RTRIM(TrendName)) <> ''
        AND (
          @trendName IS NULL
          OR LOWER(LTRIM(RTRIM(TrendName))) = LOWER(LTRIM(RTRIM(@trendName)))
        )
        AND (@startDate IS NULL OR CAST(parsedFilterDate AS date) >= TRY_CAST(@startDate AS date))
        AND (@endDate IS NULL OR CAST(parsedFilterDate AS date) <= TRY_CAST(@endDate AS date))
    `);

      const dailyVolumePromise = pool
        .request()
        .input("startDate", startDate)
        .input("endDate", endDate)
        .input("trendName", trendName)
        .query<DailyVolumeRow>(`
      WITH parsed AS (
        SELECT
          TrendName,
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
        CONVERT(varchar(10), CAST(parsedFilterDate AS date), 120) AS dayLabel,
        COUNT_BIG(1) AS tweetCount
      FROM parsed
      WHERE parsedFilterDate IS NOT NULL
        AND (
          @trendName IS NULL
          OR LOWER(LTRIM(RTRIM(TrendName))) = LOWER(LTRIM(RTRIM(@trendName)))
        )
        AND (@startDate IS NULL OR CAST(parsedFilterDate AS date) >= TRY_CAST(@startDate AS date))
        AND (@endDate IS NULL OR CAST(parsedFilterDate AS date) <= TRY_CAST(@endDate AS date))
        AND ((@startDate IS NOT NULL OR @endDate IS NOT NULL) OR parsedFilterDate >= DATEADD(DAY, -6, SYSUTCDATETIME()))
      GROUP BY CAST(parsedFilterDate AS date)
      ORDER BY CAST(parsedFilterDate AS date) ASC
    `);

      const trendHeatMapPromise = pool
        .request()
        .input("startDate", startDate)
        .input("endDate", endDate)
        .input("trendName", trendName)
        .query<LocationRow>(`
      WITH parsed AS (
        SELECT
          t.TrendName,
          LTRIM(RTRIM(u.UserLocation)) AS location,
          COALESCE(
            TRY_CONVERT(datetime2, t.CreatedAt, 126),
            TRY_CONVERT(datetime2, t.CreatedAt, 120),
            TRY_CONVERT(datetime2, t.CreatedAt, 103),
            TRY_CONVERT(datetime2, t.CreatedAt, 105),
            TRY_CONVERT(datetime2, t.CreatedAt, 101),
            TRY_CONVERT(datetime2, t.CreatedAt, 112),
            CAST(TRY_PARSE(CONVERT(nvarchar(100), t.CreatedAt) AS datetimeoffset USING 'en-US') AS datetime2),
            CAST(TRY_PARSE(REPLACE(CONVERT(nvarchar(100), t.CreatedAt), ' +0000', '') AS datetime2 USING 'en-US') AS datetime2),
            CAST(
              TRY_PARSE(
                CONCAT(
                  SUBSTRING(CONVERT(nvarchar(100), t.CreatedAt), 5, 6),
                  ' ',
                  RIGHT(CONVERT(nvarchar(100), t.CreatedAt), 4),
                  ' ',
                  SUBSTRING(CONVERT(nvarchar(100), t.CreatedAt), 12, 8),
                  ' ',
                  LEFT(SUBSTRING(CONVERT(nvarchar(100), t.CreatedAt), 21, 5), 3),
                  ':',
                  RIGHT(SUBSTRING(CONVERT(nvarchar(100), t.CreatedAt), 21, 5), 2)
                ) AS datetimeoffset USING 'en-US'
              ) AS datetime2
            ),
            TRY_CAST(t.CreatedAt AS datetime2),
            TRY_CONVERT(datetime2, t.TweetCollectedAt, 126),
            TRY_CONVERT(datetime2, t.TweetCollectedAt, 120),
            TRY_CONVERT(datetime2, t.TweetCollectedAt, 103),
            TRY_CONVERT(datetime2, t.TweetCollectedAt, 105),
            TRY_CONVERT(datetime2, t.TweetCollectedAt, 101),
            TRY_CONVERT(datetime2, t.TweetCollectedAt, 112),
            CAST(TRY_PARSE(CONVERT(nvarchar(100), t.TweetCollectedAt) AS datetimeoffset USING 'en-US') AS datetime2),
            TRY_CAST(t.TweetCollectedAt AS datetime2)
          ) AS parsedFilterDate
        FROM dbo.TwitterTrendTweets_All t
        LEFT JOIN dbo.TwitterUsers u
          ON LOWER(REPLACE(LTRIM(RTRIM(u.ScreenName)), '@', '')) = LOWER(REPLACE(LTRIM(RTRIM(t.ScreenName)), '@', ''))
      )
      SELECT TOP (8)
        location,
        COUNT_BIG(1) AS tweetCount
      FROM parsed
      WHERE location IS NOT NULL
        AND location <> ''
        AND (
          @trendName IS NULL
          OR LOWER(LTRIM(RTRIM(TrendName))) = LOWER(LTRIM(RTRIM(@trendName)))
        )
        AND (@startDate IS NULL OR CAST(parsedFilterDate AS date) >= TRY_CAST(@startDate AS date))
        AND (@endDate IS NULL OR CAST(parsedFilterDate AS date) <= TRY_CAST(@endDate AS date))
      GROUP BY location
      ORDER BY COUNT_BIG(1) DESC
    `);

      const posterPromise = pool
        .request()
        .input("startDate", startDate)
        .input("endDate", endDate)
        .input("trendName", trendName)
        .query<PosterOrderRow>(`
      WITH parsed AS (
        SELECT
          t.[${columnMap.trendTweetIdColumn}] AS TweetID,
          t.ScreenName,
          t.Username,
          u.UserLocation,
          t.TrendName,
          COALESCE(
            TRY_CONVERT(datetime2, t.CreatedAt, 126),
            TRY_CONVERT(datetime2, t.CreatedAt, 120),
            TRY_CONVERT(datetime2, t.CreatedAt, 103),
            TRY_CONVERT(datetime2, t.CreatedAt, 105),
            TRY_CONVERT(datetime2, t.CreatedAt, 101),
            TRY_CONVERT(datetime2, t.CreatedAt, 112),
            CAST(TRY_PARSE(CONVERT(nvarchar(100), t.CreatedAt) AS datetimeoffset USING 'en-US') AS datetime2),
            CAST(TRY_PARSE(REPLACE(CONVERT(nvarchar(100), t.CreatedAt), ' +0000', '') AS datetime2 USING 'en-US') AS datetime2),
            CAST(
              TRY_PARSE(
                CONCAT(
                  SUBSTRING(CONVERT(nvarchar(100), t.CreatedAt), 5, 6),
                  ' ',
                  RIGHT(CONVERT(nvarchar(100), t.CreatedAt), 4),
                  ' ',
                  SUBSTRING(CONVERT(nvarchar(100), t.CreatedAt), 12, 8),
                  ' ',
                  LEFT(SUBSTRING(CONVERT(nvarchar(100), t.CreatedAt), 21, 5), 3),
                  ':',
                  RIGHT(SUBSTRING(CONVERT(nvarchar(100), t.CreatedAt), 21, 5), 2)
                ) AS datetimeoffset USING 'en-US'
              ) AS datetime2
            ),
            TRY_CAST(t.CreatedAt AS datetime2)
          ) AS postedAt
        FROM dbo.TwitterTrendTweets_All t
        LEFT JOIN dbo.TwitterUsers u
          ON LOWER(REPLACE(LTRIM(RTRIM(u.ScreenName)), '@', '')) = LOWER(REPLACE(LTRIM(RTRIM(t.ScreenName)), '@', ''))
      )
      SELECT TOP (32)
        TweetID AS tweetId,
        ScreenName AS screenName,
        Username AS userName,
        UserLocation AS userLocation,
        postedAt
      FROM parsed
      WHERE postedAt IS NOT NULL
        AND (
          @trendName IS NULL
          OR LOWER(LTRIM(RTRIM(TrendName))) = LOWER(LTRIM(RTRIM(@trendName)))
        )
        AND (@startDate IS NULL OR CAST(postedAt AS date) >= TRY_CAST(@startDate AS date))
        AND (@endDate IS NULL OR CAST(postedAt AS date) <= TRY_CAST(@endDate AS date))
      ORDER BY postedAt ASC
    `);

      const topPosterPromise = pool
        .request()
        .input("startDate", startDate)
        .input("endDate", endDate)
        .input("trendName", trendName)
        .query<TopPosterRow>(`
      WITH parsed AS (
        SELECT
          TrendName,
          COALESCE(ScreenName, Username, 'Unknown User') AS posterName,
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
          ) AS parsedDate
        FROM dbo.TwitterTrendTweets_All
      )
      SELECT TOP (1)
        posterName,
        COUNT_BIG(1) AS tweetCount
      FROM parsed
      WHERE posterName IS NOT NULL
        AND posterName <> ''
        AND (
          @trendName IS NULL
          OR LOWER(LTRIM(RTRIM(TrendName))) = LOWER(LTRIM(RTRIM(@trendName)))
        )
        AND (@startDate IS NULL OR CAST(parsedDate AS date) >= TRY_CAST(@startDate AS date))
        AND (@endDate IS NULL OR CAST(parsedDate AS date) <= TRY_CAST(@endDate AS date))
      GROUP BY posterName
      ORDER BY COUNT_BIG(1) DESC
    `);

      const trendSentimentPromise = canJoin
        ? pool.request()
          .input("startDate", startDate)
          .input("endDate", endDate)
          .query<{ trendName: string, sentiment: string | null, tweetCount: number }>(`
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
            ),
            top_trends AS (
              SELECT TOP (20) TrendName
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
        : Promise.resolve({ recordset: [] });

      const trendFakePromise = pool
        .request()
        .input("startDate", startDate)
        .input("endDate", endDate)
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
            ),
            top_trends AS (
              SELECT TOP (20) TrendName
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
        topTrendsResult,
        availableTrendsResult,
        trendCountResult,
        dailyVolumeResult,
        trendHeatMapResult,
        posterResult,
        topPosterResult,
        trendSentimentResult,
        trendFakeResult,
      ] = await Promise.all([
        topTrendsPromise,
        availableTrendsPromise,
        trendCountPromise,
        dailyVolumePromise,
        trendHeatMapPromise,
        posterPromise,
        topPosterPromise,
        trendSentimentPromise,
        trendFakePromise,
      ]);

      const trendSentimentMap = new Map<string, { positive: number, negative: number, neutral: number }>();
      (trendSentimentResult.recordset as any[]).forEach((row) => {
        const name = row.trendName;
        if (!trendSentimentMap.has(name)) {
          trendSentimentMap.set(name, { positive: 0, negative: 0, neutral: 0 });
        }
        const counts = trendSentimentMap.get(name)!;
        const key = (row.sentiment || "").trim().toLowerCase();
        const count = safeNumber(row.tweetCount);

        if (key === "positive" || key === "verified") {
          counts.positive += count;
        } else if (key === "negative" || key === "misinformation" || key === "misinfo") {
          counts.negative += count;
        } else {
          counts.neutral += count;
        }
      });

      const trendFakeMap = new Map<string, { info: number, misinfo: number }>();
      (trendFakeResult.recordset as any[]).forEach((row) => {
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

      const topTrends = topTrendsResult.recordset.map((row) => ({
        trendName: row.trendName,
        tweetCount: safeNumber(row.tweetCount),
        latestSeen: formatDate(row.latestSeen),
        sentiment: trendSentimentMap.get(row.trendName) || { positive: 0, negative: 0, neutral: 0 },
        misinfoData: trendFakeMap.get(row.trendName) || { info: 0, misinfo: 0 },
      }));

      const availableTrends = availableTrendsResult.recordset
        .map((row) => row.trendName)
        .filter((name): name is string => Boolean(name));

      const dailyVolume = dailyVolumeResult.recordset.map((row) => ({
        dayLabel: row.dayLabel,
        tweetCount: safeNumber(row.tweetCount),
      }));

      const posterTree: PosterTreeNode[] = posterResult.recordset.map((row, index) => {
        const id = String(index + 1);
        const parentId = index === 0 ? null : String(Math.floor((index - 1) / 2) + 1);
        const label = row.screenName || row.userName || "Unknown User";
        const location = row.userLocation?.trim() ? row.userLocation.trim() : "Unknown location";

        return {
          id,
          parentId,
          label,
          location,
          postedAt: formatDateTime(row.postedAt),
          ordinal: index + 1,
        };
      });

      const posterTimeline: PosterTimelinePoint[] = posterResult.recordset
        .map((row, index) => {
          const parsed = parseDateTime(row.postedAt);
          return {
            sequence: index + 1,
            postedAtLabel: formatTimeOnly(row.postedAt),
            epochMs: parsed?.getTime() ?? 0,
          };
        })
        .filter((point) => point.epochMs > 0);

      const maxLocationCount = Math.max(
        0,
        ...trendHeatMapResult.recordset.map((row) => safeNumber(row.tweetCount)),
      );

      const trendHeatMap: TrendHeatMapPoint[] = trendHeatMapResult.recordset.map((row) => {
        const tweets = safeNumber(row.tweetCount);
        return {
          location: row.location,
          tweets,
          level: toHeatLevel(tweets, maxLocationCount),
        };
      });

      const firstPoster = posterTree[0]?.label ?? "N/A";
      const secondPoster = posterTree[1]?.label ?? "N/A";

      const topPoster = topPosterResult.recordset[0]
        ? {
            name: String(topPosterResult.recordset[0].posterName || "Unknown User"),
            tweetCount: safeNumber(topPosterResult.recordset[0].tweetCount),
          }
        : null;

      const posterFrequency = new Map<string, number>();
      posterTree.forEach((node) => {
        const count = posterFrequency.get(node.label) ?? 0;
        posterFrequency.set(node.label, count + 1);
      });

      const top5Posters = Array.from(posterFrequency.entries())
        .map(([name, appearances]) => ({ name, appearances }))
        .sort((a, b) => b.appearances - a.appearances)
        .slice(0, 5);

      const totalTweets = safeNumber(trendCountResult.recordset[0]?.totalTweets ?? 0);
      const trendCount = safeNumber(trendCountResult.recordset[0]?.trendCount ?? 0);

      const diffusionNodesMap = new Map<string, DiffusionGraphNode>();
      const diffusionEdges: DiffusionGraphEdge[] = [];
      
      const postersSample = posterResult.recordset;
      const posterCounts = new Map<string, number>();
      const locationFirstSeen = new Set<string>();
      
      postersSample.forEach(p => {
        const name = p.screenName || p.userName || "Unknown";
        posterCounts.set(name, (posterCounts.get(name) ?? 0) + 1);
      });
      
      const maxCount = Math.max(0, ...Array.from(posterCounts.values()));
      const frequentName = Array.from(posterCounts.entries()).find(([_, count]) => count === maxCount && count > 1)?.[0];

      postersSample.forEach((row, index) => {
        const name = row.screenName || row.userName || "Unknown";
        const location = row.userLocation?.trim() ? row.userLocation.trim() : "Remote";
        
        let shouldInclude = false;
        let nodeType: DiffusionGraphNode["type"] = "normal";

        if (index === 0) {
          shouldInclude = true;
          nodeType = "seed";
          locationFirstSeen.add(location);
        } else if (name === frequentName && !diffusionNodesMap.has(name)) {
          shouldInclude = true;
          nodeType = "frequent";
        } else if (!locationFirstSeen.has(location)) {
          shouldInclude = true;
          nodeType = "popular"; // Using 'popular' to represent unique location pivots
          locationFirstSeen.add(location);
        }

        if (shouldInclude && !diffusionNodesMap.has(name) && diffusionNodesMap.size < 12) {
          diffusionNodesMap.set(name, {
            id: name,
            label: name,
            type: nodeType,
            location: location,
            time: formatTimeOnly(row.postedAt),
            sequence: index + 1,
            size: 1 + (posterCounts.get(name) || 1) * 0.5,
          });
        }
      });

      const nodesArray = Array.from(diffusionNodesMap.values()).sort((a, b) => a.sequence - b.sequence);
      for (let i = 0; i < nodesArray.length - 1; i++) {
        diffusionEdges.push({
          source: nodesArray[i].id,
          target: nodesArray[i+1].id,
        });
      }

      return {
        totalTweets,
        trendCount,
        topTrends,
        availableTrends,
        selectedTrendName: trendName ?? "",
        selectedStartDate: startDate ?? "",
        selectedEndDate: endDate ?? "",
        dailyVolume,
        posterTree,
        posterTimeline,
        diffusionGraph: {
          nodes: nodesArray,
          edges: diffusionEdges,
        },
        trendHeatMap,
        firstPoster,
        secondPoster,
        topPoster,
        top5Posters,
        warning: null,
      };
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unknown trend data error";
      return fallbackTrendData(`Trend data fallback enabled: ${message}`);
    }
  });
}
