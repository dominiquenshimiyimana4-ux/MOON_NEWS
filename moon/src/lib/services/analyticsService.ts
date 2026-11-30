"use client";

import { readStoredToken } from "./authService";
import type {
  AnalyticsSnapshot,
  TrafficRange,
  VisitorFeed,
  VisitorStats,
  TrafficSeries,
} from "@/lib/types";

/**
 * Client for the visitor-analytics API.
 *
 * Ingestion (`track`) is public — the visitor tracker calls it. All reporting
 * endpoints require an admin token, which is stored in an HTTP-only cookie.
 * Requests go to the app's own `/api/*` routes with credentials, which the
 * backend uses to authenticate.
 */

export interface TrackPayload {
  visitorToken: string;
  sessionId: string;
  page: string;
  source?: string;
  device?: "desktop" | "mobile" | "tablet";
  browser?: string;
  os?: string;
  kind?: "pageview" | "heartbeat";
}

export interface TrackResult {
  recorded: boolean;
  visitorId: string;
  sessionId: string;
  isNewVisitor: boolean;
  onlineNow: number;
}

function adminHeaders(): HeadersInit {
  const token = readStoredToken();
  return token ? { Authorization: `Bearer ${token}` } : {};
}

export const analyticsService = {
  /** Public: record a visit or heartbeat. Never throws — analytics is best-effort. */
  async track(payload: TrackPayload): Promise<TrackResult | null> {
    try {
      const res = await fetch("/api/analytics/visit", {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
        keepalive: true,
      });
      if (!res.ok) return null;
      return (await res.json()) as TrackResult;
    } catch {
      return null;
    }
  },

  /** Admin: full snapshot (stats + traffic + breakdowns). */
  async snapshot(range: TrafficRange = "7d"): Promise<AnalyticsSnapshot | null> {
    try {
      const res = await fetch(`/api/admin/analytics/visitors?range=${range}`, {
        credentials: "same-origin",
        cache: "no-store",
        headers: adminHeaders(),
      });
      if (!res.ok) return null;
      return (await res.json()) as AnalyticsSnapshot;
    } catch {
      return null;
    }
  },

  /** Admin: live visitor feed for polling (online count + who visited today). */
  async online(): Promise<(VisitorFeed & { at: string }) | null> {
    try {
      const res = await fetch("/api/admin/analytics/online", {
        credentials: "same-origin",
        cache: "no-store",
        headers: adminHeaders(),
      });
      if (!res.ok) return null;
      return (await res.json()) as VisitorFeed & { at: string };
    } catch {
      return null;
    }
  },

  /** Admin: just the traffic series. */
  async daily(range: TrafficRange = "7d"): Promise<TrafficSeries | null> {
    try {
      const res = await fetch(`/api/admin/analytics/daily?range=${range}`, {
        credentials: "same-origin",
        cache: "no-store",
        headers: adminHeaders(),
      });
      if (!res.ok) return null;
      return (await res.json()) as TrafficSeries;
    } catch {
      return null;
    }
  },

  /** Admin: totals only (used by the dashboard summary cards). */
  async stats(): Promise<VisitorStats | null> {
    const snap = await this.snapshot("7d");
    return snap?.stats ?? null;
  },
};
