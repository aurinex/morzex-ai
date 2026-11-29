import { useEffect, useState } from "react";
import { api, type ShowcaseItem } from "@/lib/api";

export function Showcase() {
  const [items, setItems] = useState<ShowcaseItem[]>([]);
  useEffect(() => { api.showcase().then((r) => setItems(r.items.slice(0, 8))).catch(() => {}); }, []);

  return (
    <section id="cards" className="container-x" style={{ paddingBlock: "var(--section-y)" }}>
      <div className="flex flex-wrap items-end justify-between gap-6">
        <div>
          <p className="eyebrow">Примеры</p>
          <h2 className="display-lg mt-4 text-fg">Готовые карточки</h2>
        </div>
        <a href="#cta" className="btn btn-ghost btn-sm">Сделать свою</a>
      </div>

      <div className="mt-9 grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 lg:grid-cols-4">
        {items.map((it) => (
          <figure key={it.order} className="overflow-hidden rounded-md border border-border bg-surface">
            <img src={it.image} alt={it.title} loading="lazy" className="aspect-[3/4] w-full object-cover" />
            <figcaption className="flex items-center justify-between gap-2 px-3 py-2 text-[12.5px]">
              <span className="truncate text-fg">{it.title}</span>
              <span className="shrink-0 font-mono text-[11px] text-fg-subtle">{it.price.toLocaleString("ru-RU")} ₽</span>
            </figcaption>
          </figure>
        ))}
      </div>
    </section>
  );
}