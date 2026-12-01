import { useEffect, useMemo, useState } from "react";
import { IconArrowRight } from "@tabler/icons-react";
import { api, type StyleGroup } from "@/lib/api";

export function Styles() {
  const [groups, setGroups] = useState<StyleGroup[]>([]);
  const [active, setActive] = useState("");
  const [picked, setPicked] = useState<{ name: string; preview: string } | null>(null);

  useEffect(() => {
    api.styles()
      .then((r) => {
        setGroups(r.items);
        setActive(r.items[0]?.code ?? "");
        const first = r.items[0]?.styles[0];
        if (first) setPicked({ name: first.name, preview: first.preview });
      })
      .catch(() => setGroups([]));
  }, []);

  const group = useMemo(() => groups.find((g) => g.code === active), [groups, active]);

  return (
    <section id="styles" className="border-y-2 border-ink bg-bg-deep" style={{ paddingBlock: "clamp(32px, 3.5vw, 56px)" }}>
      <div className="container-x">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="flex items-center gap-2">
            <span className="sticker">стили</span>
            <h2 className="display-md text-fg">Один товар — разные истории</h2>
          </div>
          <p className="font-mono text-[0.6875rem] uppercase tracking-[0.14em] text-fg/60">48 стилей · 6 групп</p>
        </div>

        <div className="mt-5 flex gap-2 overflow-x-auto pb-1 pt-1 no-scrollbar">
          {groups.map((g) => (
            <button
              key={g.code}
              onClick={() => setActive(g.code)}
              className={`shrink-0 inline-flex min-h-[44px] items-center rounded-sm border-2 px-3 py-1.5 text-[0.7812rem] font-bold transition-transform ${
                active === g.code
                  ? "-translate-y-0.5 border-ink bg-accent-2 text-ink shadow-[3px_3px_0_var(--ink)]"
                  : "border-ink bg-surface text-fg-muted shadow-[2px_2px_0_var(--ink)] hover:-translate-y-0.5 hover:text-fg"
              }`}
            >
              {g.name}<span className="ml-1.5 font-mono text-[0.625rem] opacity-60">{g.styles.length}</span>
            </button>
          ))}
        </div>

        <div className="mt-4 grid gap-4 lg:grid-cols-[minmax(0,40rem)_13rem] lg:items-start lg:gap-6">
          <div className="grid grid-cols-4 gap-2 sm:gap-2.5">
            {group?.styles.map((s) => (
              <button
                key={s.code}
                onClick={() => setPicked({ name: s.name, preview: s.preview })}
                className="group relative overflow-hidden rounded-sm border-2 border-ink bg-surface text-left shadow-[3px_3px_0_var(--ink)] transition-transform hover:-translate-y-0.5"
              >
                <div className="relative aspect-[3/4.5] bg-surface-2">
                  {s.preview ? (
                    <img src={s.preview} alt={s.name} loading="lazy" className="size-full object-cover transition-transform duration-500 group-hover:scale-[1.04]" />
                  ) : (
                    <div className="grid size-full place-items-center font-mono text-[0.5625rem] uppercase tracking-wider text-fg-subtle">превью</div>
                  )}
                </div>
                <span className="block truncate border-t-2 border-ink bg-surface px-1.5 py-1 text-[0.6875rem] text-fg">{s.name}</span>
              </button>
            ))}
          </div>

          <aside className="lg:self-start">
            <div className="overflow-hidden rounded-md border-2 border-ink bg-surface shadow-[4px_4px_0_var(--ink)]">
              {picked?.preview ? (
                <img src={picked.preview} alt={picked.name} className="aspect-[3/4.5] w-full object-cover" />
              ) : (
                <div className="grid aspect-[3/4.5] place-items-center font-mono text-[0.625rem] uppercase tracking-wider text-fg-subtle">выберите стиль</div>
              )}
              <div className="border-t-2 border-ink p-3">
                <p className="font-display text-[0.875rem] text-fg">{picked?.name ?? "—"}</p>
                <a href="#demo" className="btn btn-primary btn-sm mt-2.5 w-full">Попробовать <IconArrowRight size={14} stroke={2} /></a>
              </div>
            </div>
          </aside>
        </div>
      </div>
    </section>
  );
}