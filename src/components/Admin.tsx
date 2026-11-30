import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { IconRefresh, IconSearch } from "@tabler/icons-react";

const KEY = "vitrina-admin-token";
type Tab = "leads" | "jobs" | "styles" | "prompts" | "content";

async function call(path: string, init?: RequestInit, token?: string) {
  const res = await fetch(path, {
    ...init,
    headers: {
      "content-type": "application/json",
      ...(token ? { "x-admin-token": token } : {}),
      ...(init?.headers ?? {}),
    },
  });
  if (!res.ok) throw new Error(`${res.status}`);
  return res.json();
}

const TABS: [Tab, string][] = [["leads", "Заявки"], ["jobs", "Задания"], ["styles", "Стили"], ["prompts", "Промпты"], ["content", "Контент"]];
const CONTENT_KEYS = ["showcase", "plans", "faq"];

export function Admin() {
  const [token, setToken] = useState(localStorage.getItem(KEY) ?? "");
  const [authed, setAuthed] = useState(false);
  const [tab, setTab] = useState<Tab>("leads");
  const [rows, setRows] = useState<any[]>([]);
  const [draft, setDraft] = useState("");
  const [selected, setSelected] = useState("");
  const [q, setQ] = useState("");
  const [busy, setBusy] = useState(false);
  const [preview, setPreview] = useState("");
  const [selectedName, setSelectedName] = useState("");

  useEffect(() => {
    if (!token) return;
    call("/api/admin/session", {}, token).then(() => setAuthed(true)).catch(() => setAuthed(false));
  }, [token]);

  const load = async (t: Tab) => {
    setBusy(true);
    try {
      if (t === "leads") setRows((await call("/api/admin/leads", {}, token)).items);
      if (t === "jobs") setRows((await call("/api/admin/jobs", {}, token)).items);
      if (t === "styles") setRows((await call("/api/admin/styles", {}, token)).items);
      if (t === "prompts") setRows((await call("/api/prompts", {}, token)).items);
      if (t === "content") { setRows([]); setDraft(""); setSelected(""); }
    } catch { toast.error("Не удалось загрузить данные"); }
    finally { setBusy(false); }
  };

  useEffect(() => { if (authed) load(tab); /* eslint-disable-next-line */ }, [authed, tab]);

  const filtered = useMemo(() => {
    const s = q.trim().toLowerCase();
    if (!s) return rows;
    return rows.filter((r) => [r.name, r.title, r.code, r.group_name].some((v) => String(v ?? "").toLowerCase().includes(s)));
  }, [rows, q]);

  const grouped = useMemo(() => {
    const map = new Map<string, any[]>();
    for (const r of filtered) {
      const k = r.group_name ?? "—";
      if (!map.has(k)) map.set(k, []);
      map.get(k)!.push(r);
    }
    return [...map.entries()];
  }, [filtered]);

  const open = (r: any) => {
    setSelected(r.code);
    setSelectedName(r.name ?? r.title ?? r.code);
    setPreview(r.preview ?? "");
    setDraft(tab === "prompts" ? r.template ?? "" : r.prompt ?? "");
  };

  const save = async () => {
    try {
      if (tab === "prompts") await call(`/api/prompts/${selected}`, { method: "PUT", body: JSON.stringify({ template: draft }) }, token);
      else if (tab === "styles") await call(`/api/admin/styles/${selected}`, { method: "PUT", body: JSON.stringify({ prompt: draft }) }, token);
      else if (tab === "content") await call(`/api/admin/content/${selected}`, { method: "PUT", body: draft }, token);
      toast.success("Сохранено");
      load(tab);
    } catch { toast.error("Ошибка сохранения"); }
  };

  const regen = async () => {
    try { await call(`/api/admin/prompt-preview/${selected}`, { method: "POST" }, token); toast.success("Генерация запущена — превью обновится через минуту"); }
    catch { toast.error("Не удалось запустить"); }
  };

  if (!authed) {
    return (
      <div className="grid min-h-screen place-items-center bg-bg px-6">
        <form onSubmit={(e) => { e.preventDefault(); localStorage.setItem(KEY, token); call("/api/admin/session", {}, token).then(() => setAuthed(true)).catch(() => toast.error("Неверный токен")); }}
          className="w-full max-w-sm rounded-lg border border-border bg-surface p-6">
          <p className="eyebrow">morzex</p>
          <h1 className="display-md mt-2 text-fg">Админка</h1>
          <p className="mt-1 text-[0.8125rem] text-fg-muted">Введите токен доступа.</p>
          <input value={token} onChange={(e) => setToken(e.target.value)} placeholder="admin token" type="password" autoFocus
            className="mt-5 h-11 w-full rounded-sm border border-border bg-bg px-3 text-sm text-fg focus:border-accent-line focus:outline-none" />
          <button className="btn btn-primary mt-3 w-full">Войти</button>
        </form>
      </div>
    );
  }

  const listTitle = TABS.find(([k]) => k === tab)?.[1];

  return (
    <div className="min-h-screen bg-bg text-fg">
      <header className="sticky top-0 z-20 border-b border-border bg-bg/90 backdrop-blur">
        <div className="container-x flex h-14 items-center justify-between">
          <div className="flex items-baseline gap-2">
            <a href="/" className="font-display text-[1.0625rem]">vitrina</a>
            <span className="font-mono text-[0.625rem] uppercase tracking-[0.16em] text-fg-subtle">admin</span>
          </div>
          <div className="flex items-center gap-2">
            <a href="/board" className="btn btn-ghost btn-sm">Доска</a>
            <button className="btn btn-ghost btn-sm" onClick={() => { localStorage.removeItem(KEY); setAuthed(false); setToken(""); }}>Выйти</button>
          </div>
        </div>
      </header>

      <div className="container-x grid gap-6 py-6 lg:grid-cols-[190px_1fr]">
        <nav className="flex gap-1 overflow-x-auto lg:flex-col">
          {TABS.map(([k, label]) => (
            <button key={k} onClick={() => { setTab(k); setSelected(""); setQ(""); }}
              className={`shrink-0 rounded-sm px-3 py-2 text-left text-[0.8438rem] transition-colors ${tab === k ? "bg-accent-soft font-medium text-fg" : "text-fg-muted hover:bg-surface-2 hover:text-fg"}`}>
              {label}
            </button>
          ))}
        </nav>

        <main>
          {(tab === "leads" || tab === "jobs") && (
            <div className="overflow-hidden rounded-lg border border-border">
              <div className="flex items-center justify-between border-b border-border px-3 py-2">
                <span className="text-[0.8125rem] text-fg">{listTitle}</span>
                <span className="font-mono text-[0.6875rem] text-fg-subtle">{rows.length} записей</span>
              </div>
              <table className="w-full text-left text-[0.8125rem]">
                <thead className="bg-surface-2 text-fg-subtle">
                  <tr>
                    {(tab === "leads" ? ["Имя", "Контакт", "План", "Статус", "Дата"] : ["Товар", "Слайды", "Статус", "Создано"]).map((h) => (
                      <th key={h} className="px-3 py-2 font-normal">{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {rows.map((r, i) => (
                    <tr key={i} className="border-t border-border">
                      {tab === "leads" ? (
                        <>
                          <td className="px-3 py-2">{r.name}</td>
                          <td className="px-3 py-2 font-mono text-[0.75rem]">{r.contact}</td>
                          <td className="px-3 py-2">{r.plan ?? "—"}</td>
                          <td className="px-3 py-2">{r.status}</td>
                          <td className="px-3 py-2 font-mono text-[0.6875rem] text-fg-subtle">{String(r.created_at ?? "").slice(0, 16).replace("T", " ")}</td>
                        </>
                      ) : (
                        <>
                          <td className="px-3 py-2">{r.product}</td>
                          <td className="px-3 py-2">{r.slides}</td>
                          <td className="px-3 py-2">{r.status}</td>
                          <td className="px-3 py-2 font-mono text-[0.6875rem] text-fg-subtle">{String(r.created_at ?? "").slice(0, 16).replace("T", " ")}</td>
                        </>
                      )}
                    </tr>
                  ))}
                  {!rows.length && <tr><td className="px-3 py-6 text-fg-subtle" colSpan={5}>{busy ? "Загрузка…" : "Пока нет записей"}</td></tr>}
                </tbody>
              </table>
            </div>
          )}

          {(tab === "styles" || tab === "prompts") && (
            <div className="grid gap-4 lg:grid-cols-[300px_1fr]">
              <div className="flex max-h-[72vh] flex-col overflow-hidden rounded-lg border border-border">
                <div className="flex items-center gap-2 border-b border-border px-3 py-2">
                  <IconSearch size={15} className="shrink-0 text-fg-subtle" />
                  <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Поиск по названию"
                    className="h-6 w-full bg-transparent text-[0.8125rem] text-fg placeholder:text-fg-subtle focus:outline-none" />
                  <span className="shrink-0 font-mono text-[0.625rem] text-fg-subtle">{filtered.length}</span>
                </div>
                <div className="overflow-y-auto">
                  {grouped.map(([group, items]) => (
                    <div key={group}>
                      {tab === "styles" && (
                        <p className="sticky top-0 bg-surface-2 px-3 py-1.5 font-mono text-[0.625rem] uppercase tracking-[0.14em] text-fg-subtle">{group}</p>
                      )}
                      {items.map((r) => (
                        <button key={r.code} onClick={() => open(r)}
                          className={`flex w-full items-center justify-between gap-2 border-b border-border px-3 py-2 text-left text-[0.8125rem] last:border-0 ${selected === r.code ? "bg-accent-soft text-fg" : "text-fg-muted hover:bg-surface-2 hover:text-fg"}`}>
                          <span className="truncate">{r.name ?? r.title ?? r.code}</span>
                          <span className="shrink-0 font-mono text-[0.625rem] text-fg-subtle">{r.code}</span>
                        </button>
                      ))}
                    </div>
                  ))}
                  {!filtered.length && <p className="px-3 py-6 text-[0.8125rem] text-fg-subtle">Ничего не найдено</p>}
                </div>
              </div>

              <div>
                {selected ? (
                  <>
                    <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                      <p className="text-[0.8125rem] text-fg">{selectedName} <span className="ml-1 font-mono text-[0.6875rem] text-fg-subtle">{selected}</span></p>
                      <div className="flex gap-2">
                        {tab === "styles" && <button className="btn btn-ghost btn-sm" onClick={regen}><IconRefresh size={15} /> Перегенерировать</button>}
                        <button className="btn btn-primary btn-sm" onClick={save}>Сохранить</button>
                      </div>
                    </div>
                    {tab === "styles" && preview && (
                      <img src={preview} alt="" className="mb-2 h-36 w-auto rounded-md border border-border object-cover" />
                    )}
                    <textarea value={draft} onChange={(e) => setDraft(e.target.value)} rows={20}
                      className="w-full resize-y rounded-lg border border-border bg-surface p-3 font-mono text-[0.7812rem] leading-relaxed text-fg focus:border-accent-line focus:outline-none" />
                  </>
                ) : (
                  <div className="grid h-40 place-items-center rounded-lg border border-dashed border-border text-[0.8125rem] text-fg-subtle">
                    {tab === "styles" ? "Выберите стиль в списке" : "Выберите промпт в списке"}
                  </div>
                )}
              </div>
            </div>
          )}

          {tab === "content" && (
            <div>
              <div className="flex flex-wrap gap-2">
                {CONTENT_KEYS.map((k) => (
                  <button key={k} className={`btn btn-sm ${selected === k ? "btn-primary" : "btn-ghost"}`}
                    onClick={async () => { setSelected(k); const r = await call(`/api/admin/content/${k}`, {}, token); setDraft(JSON.stringify(r.items, null, 2)); }}>
                    {k}
                  </button>
                ))}
              </div>
              {selected ? (
                <>
                  <div className="my-2 flex justify-end"><button className="btn btn-primary btn-sm" onClick={save}>Сохранить JSON</button></div>
                  <textarea value={draft} onChange={(e) => setDraft(e.target.value)} rows={24}
                    className="w-full resize-y rounded-lg border border-border bg-surface p-3 font-mono text-[0.75rem] leading-relaxed text-fg focus:border-accent-line focus:outline-none" />
                </>
              ) : (
                <div className="mt-4 grid h-32 place-items-center rounded-lg border border-dashed border-border text-[0.8125rem] text-fg-subtle">
                  Выберите коллекцию: showcase, plans или faq
                </div>
              )}
            </div>
          )}
        </main>
      </div>
    </div>
  );
}