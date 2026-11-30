import { useEffect, useMemo, useState } from "react";
import { IconArrowRight } from "@tabler/icons-react";
import { api, type StyleGroup } from "@/lib/api";

export function Styles() {
  const [groups, setGroups] = useState<StyleGroup[]>([]);
  const [active, setActive] = useState<string>("");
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
    <section id="styles" className="border-y border-border bg-bg-deep" style={{ paddingBlock: "var(--section-y)" }}>
      <div className="container-x">
        <div className="flex flex-wrap items-end justify-between gap-6">
          <div>
            <p className="eyebrow">Стили</p>
            <h2 className="display-lg mt-4 max-w-[22ch] text-fg">Один товар —<br />разные истории</h2>
          </div>
          <p className="max-w-[40ch] text-[15px] text-fg-muted">
            48 готовых направлений в шести группах. Выберите стиль — увидите, как будет выглядеть ваша карточка.
          </p>
        </div>

        <div className="mt-7 flex gap-2 overflow-x-auto pb-1 no-scrollbar">
          {groups.map((g) => (
            <button
              key={g.code}
              onClick={() => setActive(g.code)}
              className={`shrink-0 rounded-sm border-2 px-3.5 py-2 text-[13.5px] font-bold transition-transform ${
                active === g.code
                  ? "-translate-y-0.5 border-ink bg-accent-2 text-ink shadow-[3px_3px_0_var(--ink)]"
                  : "border-ink bg-surface text-fg-muted shadow-[2px_2px_0_var(--ink)] hover:-translate-y-0.5 hover:text-fg"
              }`}
            >
              {g.name}
              <span className="ml-2 font-mono text-[11px] text-fg-subtle">{g.styles.length}</span>
            </button>
          ))}
        </div>

        <div className="mt-6 grid gap-6 lg:grid-cols-[1fr_300px] lg:gap-8">
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4">
            {group?.styles.map((s) => (
              <button
                key={s.code}
                onClick={() => setPicked({ name: s.name, preview: s.preview })}
                className={`group relative overflow-hidden rounded-md border text-left transition-colors ${
                  picked?.name === s.name ? "border-accent" : "border-none hover:border-border-strong"
                }`}
              >
                <div className="relative aspect-[3/4.5] bg-surface-2">
                  {s.preview ? (
                    <img src={s.preview} alt={s.name} loading="lazy" className="size-full object-cover transition-transform duration-500 group-hover:scale-[1.015]" />
                  ) : (
                    <div className="grid size-full place-items-center px-3 text-center font-mono text-[10px] uppercase tracking-wider text-fg-subtle">
                      превью<br />готовится
                    </div>
                  )}
                </div>
                <span className="bg-surface-2 flex items-center justify-between gap-2 px-2.5 py-2 text-[12.5px] text-fg">
                  {s.name}
                  <span className="font-mono text-[10px] uppercase tracking-wider text-fg-subtle opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100">выбрать</span>
                </span>
                {picked?.name === s.name && (
                  <span className="absolute right-1.5 top-1.5 rounded-sm border-2 border-ink bg-accent-2 px-1.5 py-0.5 font-mono text-[9px] font-bold uppercase tracking-wider text-ink">выбрано</span>
                )}
              </button>
            ))}
          </div>

          <aside className="lg:sticky lg:top-20 lg:self-start">
            <div className="overflow-hidden rounded-lg bg-surface">
              {picked?.preview ? (
                <img src={picked.preview} alt={picked.name} className="aspect-[3/4.5] w-full object-cover" />
              ) : (
                <div className="grid aspect-[3/4] place-items-center font-mono text-[11px] uppercase tracking-wider text-fg-subtle">
                  выберите стиль
                </div>
              )}
              <div className="border-t border-border p-4">
                <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-fg-subtle">Выбранный стиль</p>
                <p className="mt-1 font-display text-[15px] text-fg">{picked?.name ?? "—"}</p>
                <p className="mt-1 text-[13px] text-fg-muted">Пример на кроссовках. Ваш товар встанет в ту же сцену.</p>
                <a href="#cta" className="btn btn-primary btn-sm mt-4 w-full">
                  Создать в этом стиле <IconArrowRight size={15} stroke={1.8} />
                </a>
              </div>
            </div>
          </aside>
        </div>
      </div>
    </section>
  );
}