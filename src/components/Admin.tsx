import { useEffect, useState } from "react";
import { toast } from "sonner";
import { IconRefresh } from "@tabler/icons-react";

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

export function Admin() {
  const [token, setToken] = useState(localStorage.getItem(KEY) ?? "");
  const [authed, setAuthed] = useState(false);
  const [tab, setTab] = useState<Tab>("leads");
  const [rows, setRows] = useState<any[]>([]);
  const [draft, setDraft] = useState<string>("");
  const [selected, setSelected] = useState<string>("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!token) return;
    call("/api/admin/session", {}, token).then(() => setAuthed(true)).catch(() => setAuthed(false));
  }, [token]);

  const load = async (t: Tab = tab) => {
    setBusy(true);
    try {
      if (t === "leads") setRows((await call("/api/admin/leads", {}, token)).items);
      if (t === "jobs") setRows((await call("/api/admin/jobs", {}, token)).items);
      if (t === "styles") setRows((await call("/api/admin/styles", {}, token)).items);
      if (t === "prompts") setRows((await call("/api/prompts", {}, token)).items);
      if (t === "content") { setRows([]); setDraft(""); }
    } catch { toast.error("Не удалось загрузить данные"); }
    finally { setBusy(false); }
  };

  useEffect(() => { if (authed) load(tab); /* eslint-disable-next-line */ }, [authed, tab]);

  const openRow = async (r: any) => {
    setSelected(r.code ?? r.job_id ?? r.id ?? "");
    if (tab === "prompts" || tab === "styles") {
      setDraft(tab === "prompts" ? r.template ?? "" : r.prompt ?? "");
    }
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

  const regen = async (code: string) => {
    try { await call(`/api/admin/prompt-preview/${code}`, { method: "POST" }, token); toast.success("Генерация запущена"); }
    catch { toast.error("Не удалось запустить"); }
  };

  if (!authed) {
    return (
      <div className="grid min-h-screen place-items-center bg-bg px-6">
        <form
          onSubmit={(e) => { e.preventDefault(); localStorage.setItem(KEY, token); call("/api/admin/session", {}, token).then(() => setAuthed(true)).catch(() => toast.error("Неверный токен")); }}
          className="w-full max-w-sm rounded-lg border border-border bg-surface p-6"
        >
          <p className="eyebrow">Vitrina</p>
          <h1 className="display-md mt-2 text-fg">Админка</h1>
          <p className="mt-1 text-[13px] text-fg-muted">Введите токен доступа.</p>
          <input value={token} onChange={(e) => setToken(e.target.value)} placeholder="admin token" type="password"
            className="mt-5 h-11 w-full rounded-sm border border-border bg-bg px-3 text-sm text-fg focus:border-accent-line focus:outline-none" />
          <button className="btn btn-primary mt-3 w-full">Войти</button>
        </form>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-bg text-fg">
      <header className="border-b border-border">
        <div className="container-x flex h-14 items-center justify-between">
          <div className="flex items-baseline gap-2">
            <a href="/" className="font-display text-[17px]">vitrina</a>
            <span className="font-mono text-[10px] uppercase tracking-[0.16em] text-fg-subtle">admin</span>
          </div>
          <button className="btn btn-ghost btn-sm" onClick={() => { localStorage.removeItem(KEY); setAuthed(false); setToken(""); }}>
            Выйти
          </button>
        </div>
      </header>

      <div className="container-x grid gap-6 py-6 lg:grid-cols-[200px_1fr]">
        <nav className="flex gap-1 overflow-x-auto lg:flex-col">
          {([["leads", "Заявки"], ["jobs", "Задания"], ["styles", "Стили"], ["prompts", "Промпты"], ["content", "Контент"]] as [Tab, string][]).map(([k, label]) => (
            <button key={k} onClick={() => setTab(k)}
              className={`shrink-0 rounded-sm px-3 py-2 text-left text-[13.5px] transition-colors ${tab === k ? "bg-accent-soft text-fg" : "text-fg-muted hover:text-fg"}`}>
              {label}
            </button>
          ))}
        </nav>

        <main>
          {(tab === "leads" || tab === "jobs") && (
            <div className="overflow-hidden rounded-lg border border-border">
              <table className="w-full text-left text-[13px]">
                <thead className="bg-surface-2 text-fg-subtle">
                  <tr>
                    {tab === "leads"
                      ? ["Имя", "Контакт", "План", "Статус", "Дата"].map((h) => <th key={h} className="px-3 py-2 font-normal">{h}</th>)
                      : ["Товар", "Слайды", "Статус", "Создано"].map((h) => <th key={h} className="px-3 py-2 font-normal">{h}</th>)}
                  </tr>
                </thead>
                <tbody>
                  {rows.map((r, i) => (
                    <tr key={i} className="border-t border-border">
                      {tab === "leads" ? (
                        <>
                          <td className="px-3 py-2">{r.name}</td>
                          <td className="px-3 py-2 font-mono text-[12px]">{r.contact}</td>
                          <td className="px-3 py-2">{r.plan ?? "—"}</td>
                          <td className="px-3 py-2">{r.status}</td>
                          <td className="px-3 py-2 font-mono text-[11px] text-fg-subtle">{String(r.created_at ?? "").slice(0, 16).replace("T", " ")}</td>
                        </>
                      ) : (
                        <>
                          <td className="px-3 py-2">{r.product}</td>
                          <td className="px-3 py-2">{r.slides}</td>
                          <td className="px-3 py-2">{r.status}</td>
                          <td className="px-3 py-2 font-mono text-[11px] text-fg-subtle">{String(r.created_at ?? "").slice(0, 16).replace("T", " ")}</td>
                        </>
                      )}
                    </tr>
                  ))}
                  {!rows.length && <tr><td className="px-3 py-6 text-fg-subtle" colSpan={5}>{busy ? "Загрузка…" : "Пока пусто"}</td></tr>}
                </tbody>
              </table>
            </div>
          )}

          {(tab === "styles" || tab === "prompts") && (
            <div className="grid gap-4 lg:grid-cols-[280px_1fr]">
              <div className="max-h-[70vh] overflow-y-auto rounded-lg border border-border">
                {rows.map((r) => (
                  <button key={r.code} onClick={() => openRow(r)}
                    className={`flex w-full items-center justify-between gap-2 border-b border-border px-3 py-2 text-left text-[13px] last:border-0 ${selected === r.code ? "bg-accent-soft" : "hover:bg-surface-2"}`}>
                    <span className="truncate">{r.name ?? r.title ?? r.code}</span>
                    <span className="shrink-0 font-mono text-[10px] text-fg-subtle">{r.code}</span>
                  </button>
                ))}
              </div>
              <div>
                {selected ? (
                  <>
                    <div className="mb-2 flex items-center justify-between gap-2">
                      <p className="font-mono text-[12px] text-fg-subtle">{selected}</p>
                      <div className="flex gap-2">
                        {tab === "styles" && (
                          <button className="btn btn-ghost btn-sm" onClick={() => regen(selected)}>
                            <IconRefresh size={15} /> Перегенерировать
                          </button>
                        )}
                        <button className="btn btn-primary btn-sm" onClick={save}>Сохранить</button>
                      </div>
                    </div>
                    <textarea value={draft} onChange={(e) => setDraft(e.target.value)} rows={22}
                      className="w-full resize-y rounded-lg border border-border bg-surface p-3 font-mono text-[12.5px] leading-relaxed text-fg focus:border-accent-line focus:outline-none" />
                  </>
                ) : (
                  <p className="text-[13.5px] text-fg-subtle">Выберите запись слева.</p>
                )}
              </div>
            </div>
          )}

          {tab === "content" && (
            <div>
              <div className="flex flex-wrap gap-2">
                {["showcase", "plans", "faq"].map((k) => (
                  <button key={k} className={`btn btn-sm ${selected === k ? "btn-primary" : "btn-ghost"}`}
                    onClick={async () => {
                      setSelected(k);
                      const r = await call(`/api/admin/content/${k}`, {}, token);
                      setDraft(JSON.stringify(r.items, null, 2));
                    }}>
                    {k}
                  </button>
                ))}
              </div>
              {selected && (
                <>
                  <div className="my-2 flex justify-end"><button className="btn btn-primary btn-sm" onClick={save}>Сохранить JSON</button></div>
                  <textarea value={draft} onChange={(e) => setDraft(e.target.value)} rows={24}
                    className="w-full resize-y rounded-lg border border-border bg-surface p-3 font-mono text-[12px] leading-relaxed text-fg focus:border-accent-line focus:outline-none" />
                </>
              )}
            </div>
          )}
        </main>
      </div>
    </div>
  );
}