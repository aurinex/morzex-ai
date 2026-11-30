import { useCallback, useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { IconPlus, IconTrash, IconGripVertical, IconArrowRight } from "@tabler/icons-react";

const KEY = "vitrina-admin-token";

type Task = {
  id: string;
  title: string;
  desc: string;
  status: "backlog" | "doing" | "review" | "done";
  priority: "low" | "med" | "high";
  tag: string;
  order: number;
};

const COLUMNS: { code: Task["status"]; name: string; tone: string }[] = [
  { code: "backlog", name: "Бэклог", tone: "bg-surface-2" },
  { code: "doing", name: "В работе", tone: "bg-accent/10" },
  { code: "review", name: "На проверке", tone: "bg-accent-3/10" },
  { code: "done", name: "Готово", tone: "bg-accent-2/10" },
];

const PRIO: Record<string, string> = {
  high: "bg-accent text-white",
  med: "bg-accent-4 text-ink",
  low: "bg-surface-3 text-fg-muted",
};
const PRIO_LABEL: Record<string, string> = { high: "важно", med: "средне", low: "потом" };

export function Board() {
  const [tasks, setTasks] = useState<Task[]>([]);
  const [token, setToken] = useState(localStorage.getItem(KEY) ?? "");
  const [authed, setAuthed] = useState(false);
  const [dragId, setDragId] = useState<string | null>(null);
  const [overCol, setOverCol] = useState<string | null>(null);
  const [newTitle, setNewTitle] = useState("");
  const [addingIn, setAddingIn] = useState<string | null>(null);

  const call = useCallback(async (path: string, init?: RequestInit) => {
    const res = await fetch(path, {
      ...init,
      headers: { "content-type": "application/json", ...(token ? { "x-admin-token": token } : {}), ...(init?.headers ?? {}) },
    });
    if (!res.ok) {
      const body = await res.json().catch(() => ({}));
      throw new Error(typeof body?.detail === "string" ? body.detail : "Ошибка запроса");
    }
    return res.json();
  }, [token]);

  const load = useCallback(async () => {
    try {
      const r = await fetch("/api/tasks").then((x) => x.json());
      setTasks(r.items ?? []);
    } catch {
      toast.error("Не удалось загрузить задачи");
    }
  }, []);

  useEffect(() => { load(); }, [load]);
  useEffect(() => {
    if (!token) return;
    fetch("/api/admin/session", { headers: { "x-admin-token": token } })
      .then((r) => setAuthed(r.ok))
      .catch(() => setAuthed(false));
  }, [token]);

  const byCol = useMemo(() => {
    const map: Record<string, Task[]> = { backlog: [], doing: [], review: [], done: [] };
    for (const t of [...tasks].sort((a, b) => a.order - b.order)) map[t.status]?.push(t);
    return map;
  }, [tasks]);

  const move = async (id: string, status: Task["status"]) => {
    const prev = tasks;
    setTasks((list) => list.map((t) => (t.id === id ? { ...t, status } : t)));
    try {
      await call(`/api/tasks/${id}`, { method: "PATCH", body: JSON.stringify({ status }) });
      await load();
    } catch (e) {
      setTasks(prev);
      toast.error(e instanceof Error ? e.message : "Не удалось переместить");
    }
  };

  const remove = async (id: string) => {
    if (!confirm("Удалить задачу?")) return;
    try {
      await call(`/api/tasks/${id}`, { method: "DELETE" });
      setTasks((list) => list.filter((t) => t.id !== id));
    } catch {
      toast.error("Не удалось удалить");
    }
  };

  const add = async (status: string) => {
    const title = newTitle.trim();
    if (title.length < 2) return toast.error("Название слишком короткое");
    try {
      const created = await call("/api/tasks", { method: "POST", body: JSON.stringify({ title, status }) });
      setTasks((l) => [...l, created]);
      setNewTitle("");
      setAddingIn(null);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Не удалось создать");
    }
  };

  const onDrop = (status: Task["status"]) => {
    if (dragId) move(dragId, status);
    setDragId(null);
    setOverCol(null);
  };

  return (
    <div className="min-h-screen bg-bg pb-16 text-fg">
      <header className="sticky top-0 z-20 border-b-2 border-ink bg-bg/90 backdrop-blur">
        <div className="container-x flex h-14 items-center justify-between gap-3">
          <div className="flex items-baseline gap-2">
            <a href="/" className="font-display text-[17px]">morzex</a>
            <span className="font-mono text-[10px] uppercase tracking-[0.16em] text-fg-subtle">доска</span>
          </div>
          <div className="flex items-center gap-2">
            <a href="/admin" className="btn btn-ghost btn-sm">Админка</a>
            {!authed && (
              <input
                value={token}
                onChange={(e) => { setToken(e.target.value); localStorage.setItem(KEY, e.target.value); }}
                placeholder="токен для правок"
                type="password"
                className="h-8 w-40 rounded-sm border-2 border-ink bg-surface px-2 font-mono text-[11px] text-fg placeholder:text-fg-subtle focus:outline-none"
              />
            )}
            {authed && <span className="chip border-2 border-ink bg-accent-2 text-ink">правки вкл</span>}
          </div>
        </div>
      </header>

      <div className="container-x pt-6">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div className="flex items-center gap-2">
            <span className="sticker">проект</span>
            <h1 className="display-md text-fg">morzex · доска</h1>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-sm border-2 border-ink bg-accent px-1.5 py-0.5 font-mono text-[9px] font-bold uppercase tracking-wider text-white">важно</span>
            <span className="rounded-sm border-2 border-ink bg-accent-4 px-1.5 py-0.5 font-mono text-[9px] font-bold uppercase tracking-wider text-ink">средне</span>
            <span className="rounded-sm border-2 border-ink bg-surface-3 px-1.5 py-0.5 font-mono text-[9px] font-bold uppercase tracking-wider text-fg-muted">потом</span>
            <p className="ml-1 font-mono text-[11px] uppercase tracking-[0.12em] text-fg/50">{tasks.length} задач · drag&drop</p>
          </div>
        </div>

        <div className="mt-5 grid gap-3 md:grid-cols-2 xl:grid-cols-4">
          {COLUMNS.map((col) => (
            <section
              key={col.code}
              onDragOver={(e) => { e.preventDefault(); setOverCol(col.code); }}
              onDragLeave={() => setOverCol((c) => (c === col.code ? null : c))}
              onDrop={() => onDrop(col.code)}
              className={`flex min-h-[60vh] flex-col rounded-lg border-2 border-ink ${col.tone} p-3 shadow-[4px_4px_0_var(--ink)] ${
                overCol === col.code ? "ring-[3px] ring-accent-2" : ""
              }`}
            >
              <div className="mb-3 flex items-center justify-between">
                <h2 className="font-mono text-[11px] font-bold uppercase tracking-[0.14em] text-fg">{col.name}</h2>
                <span className="rounded-sm border-2 border-ink bg-surface px-1.5 py-0.5 font-mono text-[10px] text-fg">{byCol[col.code].length}</span>
              </div>

              <div className="flex min-h-0 flex-1 flex-col gap-2 overflow-y-auto pr-0.5">
                {byCol[col.code].map((t) => (
                  <article
                    key={t.id}
                    draggable
                    onDragStart={() => setDragId(t.id)}
                    onDragEnd={() => { setDragId(null); setOverCol(null); }}
                    className={`group cursor-grab rounded-md border-2 border-ink bg-surface p-2.5 shadow-[2px_2px_0_var(--ink)] transition-transform active:cursor-grabbing ${
                      dragId === t.id ? "opacity-60" : "hover:-translate-y-0.5"
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <p className="text-[13.5px] leading-snug text-fg">{t.title}</p>
                      <button
                        onClick={() => remove(t.id)}
                        aria-label="Удалить"
                        className="opacity-0 transition-opacity group-hover:opacity-100"
                      >
                        <IconTrash size={14} className="text-fg-subtle hover:text-danger" />
                      </button>
                    </div>
                    {t.desc && <p className="mt-1 text-[11.5px] leading-snug text-fg/60">{t.desc}</p>}
                    <div className="mt-2 flex flex-wrap items-center gap-1.5">
                      <span className={`rounded-sm border-2 border-ink px-1.5 py-0.5 font-mono text-[9px] font-bold uppercase tracking-wider ${PRIO[t.priority] ?? PRIO.med}`}>
                        {PRIO_LABEL[t.priority] ?? t.priority}
                      </span>
                      <span className="rounded-sm border border-border bg-surface-2 px-1.5 py-0.5 font-mono text-[9px] uppercase tracking-wider text-fg/70">{t.tag}</span>
                      <span className="ml-auto flex items-center gap-1 opacity-0 transition-opacity group-hover:opacity-100">
                        <IconGripVertical size={12} className="text-fg-subtle" />
                      </span>
                    </div>

                    <div className="mt-2 flex gap-1 opacity-0 transition-opacity group-hover:opacity-100 group-focus-within:opacity-100">
                      {COLUMNS.filter((c) => c.code !== t.status).map((c) => (
                        <button
                          key={c.code}
                          onClick={() => move(t.id, c.code)}
                          title={`В «${c.name}»`}
                          className="rounded-sm border border-border px-1.5 py-0.5 font-mono text-[9px] text-fg-subtle hover:border-border-strong hover:text-fg"
                        >
                          <IconArrowRight size={10} /> {c.name.toLowerCase()}
                        </button>
                      ))}
                    </div>
                  </article>
                ))}

                {addingIn === col.code ? (
                  <div className="rounded-md border-2 border-ink bg-surface p-2">
                    <textarea
                      autoFocus
                      value={newTitle}
                      onChange={(e) => setNewTitle(e.target.value)}
                      onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); add(col.code); } }}
                      rows={2}
                      placeholder="Что сделать?"
                      className="w-full resize-none bg-transparent text-[13px] text-fg placeholder:text-fg-subtle focus:outline-none"
                    />
                    <div className="mt-1 flex gap-1">
                      <button onClick={() => add(col.code)} className="btn btn-primary btn-sm flex-1">Добавить</button>
                      <button onClick={() => { setAddingIn(null); setNewTitle(""); }} className="btn btn-ghost btn-sm">Отмена</button>
                    </div>
                  </div>
                ) : (
                  <button
                    onClick={() => { setAddingIn(col.code); setNewTitle(""); }}
                    className="flex items-center justify-center gap-1 rounded-md border-2 border-dashed border-border-strong py-2 font-mono text-[10.5px] uppercase tracking-wider text-fg-subtle hover:border-ink hover:text-fg"
                  >
                    <IconPlus size={13} /> добавить
                  </button>
                )}
              </div>
            </section>
          ))}
        </div>
      </div>
    </div>
  );
}