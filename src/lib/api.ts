export type Platform = "wb" | "ozon";

export interface ShowcaseItem {
  order: number;
  title: string;
  platform: Platform;
  price: number;
  ctr: number;
  tag: string;
  image: string;
  scene: string;
}

export interface Plan {
  order: number;
  code: "start" | "flow" | "turnkey";
  name: string;
  price: number;
  unit: string;
  tagline: string;
  features: string[];
  cta: string;
  highlight: boolean;
}

export interface StatItem {
  label: string;
  value: number;
  suffix: string;
}

export interface Stats {
  title: string;
  items: StatItem[];
}

export interface FaqItem {
  order: number;
  q: string;
  a: string;
}

export interface StyleItem {
  code: string;
  name: string;
  group: string;
  prompt: string;
  preview: string;
}

export interface StyleGroup {
  code: string;
  name: string;
  styles: StyleItem[];
}

export interface DemoStatus {
  job_id: string;
  status: "running" | "done" | "failed";
  image: string;
  cached: boolean;
  product: string;
  error: string;
  progress: number;
  stage: string;
  elapsed: number;
  minutes_saved: number;
  cost_rub: number;
}

async function get<T>(path: string): Promise<T> {
  const res = await fetch(path, { headers: { accept: "application/json" } });
  if (!res.ok) throw new Error(`${path}: ${res.status}`);
  return (await res.json()) as T;
}

export const api = {
  health: () => get<{ status: string; mongo: { ok: boolean; version: string } }>("/api/health"),
  showcase: () => get<{ items: ShowcaseItem[] }>("/api/showcase"),
  plans: () => get<{ items: Plan[] }>("/api/plans"),
  stats: () => get<Stats>("/api/stats"),
  faq: () => get<{ items: FaqItem[] }>("/api/faq"),
  styles: () => get<{ items: StyleGroup[] }>("/api/styles"),

  lead: async (payload: {
    name: string;
    contact: string;
    shop?: string;
    plan?: string;
    message?: string;
  }) => {
    const res = await fetch("/api/lead", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ ...payload, source: "landing" }),
    });
    if (!res.ok) throw new Error("lead failed");
    return (await res.json()) as { ok: boolean; id: string };
  },

  demo: async (payload: { product: string; category: string; style?: string; image_b64?: string }) => {
    const res = await fetch("/api/demo", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(payload),
    });
    if (!res.ok) {
      const detail = await res.json().catch(() => ({}));
      throw new Error(detail?.detail ?? "demo failed");
    }
    return (await res.json()) as { job_id: string; seconds: number };
  },

  demoStatus: (jobId: string) => get<DemoStatus>(`/api/demo/${jobId}`),
};

export const money = (n: number) =>
  new Intl.NumberFormat("ru-RU", { maximumFractionDigits: 0 }).format(n) + " ₽";