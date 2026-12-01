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
  /** приходит только с /api/styles?full=1 (админка) */
  prompt?: string;
  preview: string;
}

export interface StyleGroup {
  code: string;
  name: string;
  styles: StyleItem[];
}

export interface CategoryItem {
  code: string;
  name: string;
  desc: string;
  attributes: string[];
  questions: string[];
}

export interface CategoryGroup {
  code: string;
  name: string;
  items: CategoryItem[];
}

export interface CategoriesResponse {
  items: CategoryGroup[];
  count: number;
}

export interface AnalyzeResult {
  ok: boolean;
  title: string;
  description: string;
  category: string;
  attributes: string[];
  questions?: { q: string; options: string[] }[];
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

/** Короткий in-memory кэш для справочников: компоненты запрашивают одни и те же данные
 *  (Styles + Demo тянут /api/styles, StrictMode в dev дублирует эффекты). */
const memo = new Map<string, { at: number; value: Promise<unknown> }>();

function cached<T>(key: string, ttlMs: number, load: () => Promise<T>): Promise<T> {
  const hit = memo.get(key);
  if (hit && Date.now() - hit.at < ttlMs) return hit.value as Promise<T>;
  const value = load().catch((err: unknown) => {
    memo.delete(key);
    throw err;
  });
  memo.set(key, { at: Date.now(), value });
  return value;
}

export const api = {
  health: () => get<{ status: string; mongo: { ok: boolean; version: string } }>("/api/health"),
  showcase: () => cached("showcase", 60_000, () => get<{ items: ShowcaseItem[] }>("/api/showcase")),
  plans: () => cached("plans", 60_000, () => get<{ items: Plan[] }>("/api/plans")),
  stats: () => cached("stats", 60_000, () => get<Stats>("/api/stats")),
  faq: () => cached("faq", 60_000, () => get<{ items: FaqItem[] }>("/api/faq")),
  styles: () => cached("styles", 60_000, () => get<{ items: StyleGroup[] }>("/api/styles")),
  categories: () => cached("categories", 60_000, () => get<CategoriesResponse>("/api/categories")),

  analyze: async (image_b64: string) => {
    const res = await fetch("/api/demo/analyze", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ image_b64 }),
    });
    if (!res.ok) {
      const body = await res.json().catch(() => ({}));
      throw new Error(typeof body?.detail === "string" ? body.detail : "Не удалось разобрать фото");
    }
    return (await res.json()) as AnalyzeResult;
  },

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

  register: async (email: string, password: string, name: string) => {
    const res = await fetch("/api/auth/register", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ email, password, name }) });
    const body = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(typeof body?.detail === "string" ? body.detail : "Не удалось зарегистрироваться");
    return body as { ok: boolean; user: { id: string; email: string; name: string } };
  },
  login: async (email: string, password: string) => {
    const res = await fetch("/api/auth/login", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ email, password }) });
    const body = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(typeof body?.detail === "string" ? body.detail : "Не удалось войти");
    return body as { ok: boolean; user: { id: string; email: string; name: string } };
  },
  logout: async () => { await fetch("/api/auth/logout", { method: "POST" }); },
  authConfig: async () => {
    const res = await fetch("/api/auth/config");
    if (!res.ok) return { email: false, telegram: false };
    return (await res.json()) as { email: boolean; telegram: boolean; telegram_bot?: string };
  },
  verifyEmail: async (token: string) => {
    const res = await fetch(`/api/auth/verify?token=${encodeURIComponent(token)}`);
    const body = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(typeof body?.detail === "string" ? body.detail : "Не удалось подтвердить почту");
    return body as { ok: boolean; email: string };
  },
  resendVerification: async () => {
    const res = await fetch("/api/auth/resend", { method: "POST" });
    const body = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(typeof body?.detail === "string" ? body.detail : "Не удалось отправить письмо");
    return body as { ok: boolean; already?: boolean };
  },
  me: async () => {
    const res = await fetch("/api/auth/me");
    if (res.status === 401) return null;
    if (!res.ok) throw new Error("me failed");
    const body = await res.json();
    return body.user as { id: string; email: string; name: string; plan: string; telegram?: string };
  },
  generations: async () => {
    const res = await fetch("/api/account/generations");
    if (!res.ok) return { items: [] as { job_id: string; product: string; image: string; created_at: string }[] };
    return (await res.json()) as { items: { job_id: string; product: string; image: string; created_at: string }[] };
  },
  questions: async (payload: { title: string; description: string; category: string }) => {
    const res = await fetch("/api/demo/questions", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(payload) });
    if (!res.ok) return { questions: [] as { q: string; options: string[] }[] };
    return (await res.json()) as { questions: { q: string; options: string[] }[] };
  },
  demoAvailable: async () => {
    const res = await fetch("/api/demo/available");
    if (!res.ok) return { available: true, authed: false, reason: "unknown" };
    return (await res.json()) as { available: boolean; authed: boolean; reason: string };
  },
  demoReset: async () => {
    const res = await fetch("/api/demo/reset", { method: "POST", headers: { "content-type": "application/json" }, body: "{}" });
    if (!res.ok) throw new Error(`reset: ${res.status}`);
    return (await res.json()) as { ok: boolean; removed: number };
  },
  demo: async (payload: { product: string; category: string; style?: string; description?: string; attributes?: string[]; image_b64?: string }) => {
    const res = await fetch("/api/demo", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(payload),
    });
    if (!res.ok) {
      const body = await res.json().catch(() => ({}));
      const detail = body?.detail;
      let msg = "Не удалось запустить демо";
      const human: Record<string, string> = {
        string_too_short: "Текст слишком короткий",
        string_too_long: "Текст слишком длинный",
        missing: "Заполните поле",
      };
      if (typeof detail === "string") msg = detail;
      else if (Array.isArray(detail) && detail.length) {
        const first = detail[0];
        const field = Array.isArray(first?.loc) ? String(first.loc[first.loc.length - 1]) : "";
        const base = human[String(first?.type)] ?? "Проверьте данные";
        msg = field === "image_b64" ? "Фото слишком большое — уменьшите или сожмите" : `${base}${field ? ` (${field})` : ""}`;
      } else if (detail && typeof detail === "object") {
        msg = detail.msg ?? msg;
      }
      throw new Error(msg);
    }
    return (await res.json()) as { job_id: string; seconds: number };
  },

  demoStatus: (jobId: string) => get<DemoStatus>(`/api/demo/${jobId}`),
};

export const money = (n: number) =>
  new Intl.NumberFormat("ru-RU", { maximumFractionDigits: 0 }).format(n) + " ₽";