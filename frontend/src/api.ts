// Typed fetch client for the Run Rate FastAPI backend.
import type {
  BankDetail,
  BankSummary,
  HealthResponse,
  MetaResponse,
  ShockResponse,
  ShockSingleBankResponse,
} from "./types";

export const API_BASE =
  (import.meta.env.VITE_API_BASE as string | undefined) ?? "http://localhost:8011";

async function get<T>(path: string): Promise<T> {
  const res = await fetch(`${API_BASE}${path}`);
  if (!res.ok) throw new Error(`${res.status} ${res.statusText} on ${path}`);
  return res.json() as Promise<T>;
}

export const api = {
  banks: (status?: "failed" | "peer") =>
    get<BankSummary[]>(`/api/banks${status ? `?status=${status}` : ""}`),
  bank: (cert: number) => get<BankDetail>(`/api/banks/${cert}`),
  simulateAll: (bps: number, durationYears?: number) =>
    get<ShockResponse>(
      `/api/simulate?bps=${bps}${durationYears ? `&duration_years=${durationYears}` : ""}`,
    ),
  simulateBank: (cert: number, bps: number, durationYears?: number) =>
    get<ShockSingleBankResponse>(
      `/api/simulate/${cert}?bps=${bps}${durationYears ? `&duration_years=${durationYears}` : ""}`,
    ),
  meta: () => get<MetaResponse>("/api/meta"),
  health: () => get<HealthResponse>("/api/health"),
};
