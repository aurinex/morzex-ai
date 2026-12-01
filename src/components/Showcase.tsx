import { useEffect, useRef, useState } from "react";
import { api, type ShowcaseItem } from "@/lib/api";

const GAP = 0;

function Row({
  items,
  rowRef,
}: {
  items: ShowcaseItem[];
  rowRef: React.RefObject<HTMLDivElement | null>;
}) {
  // три копии — чтобы полоса была шире экрана при любом сдвиге
  const seq = [...items, ...items, ...items];
  return (
    <div className="overflow-hidden" style={{ maskImage: "linear-gradient(to right, transparent, #000 6%, #000 94%, transparent)", WebkitMaskImage: "linear-gradient(to right, transparent, #000 6%, #000 94%, transparent)" }}>
      <div ref={rowRef} className="flex w-max will-change-transform" style={{ gap: GAP }}>
        {seq.map((it, i) => (
          <figure key={`${it.order}-${i}`} className="w-[11.5rem] p-2 shrink-0 transition-transform duration-300 hover:-rotate-2 hover:scale-[1.02] sm:w-[13.75rem]">
            <div className="overflow-hidden rounded-md bg-surface">
              <img src={it.image} alt={it.title} loading="lazy" className="aspect-[3/4.5] w-full object-cover" />
            </div>
            {/* <figcaption className="mt-2 flex items-center justify-between gap-2 text-[0.7812rem]">
              <span className="truncate text-fg-muted">{it.title}</span>
              <span className="shrink-0 font-mono text-[0.6875rem] text-fg-subtle">{it.price.toLocaleString("ru-RU")} ₽</span>
            </figcaption> */}
          </figure>
        ))}
      </div>
    </div>
  );
}

export function Showcase() {
  const [items, setItems] = useState<ShowcaseItem[]>([]);
  const sectionRef = useRef<HTMLElement | null>(null);
  const rowA = useRef<HTMLDivElement | null>(null);
  const rowB = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    api.showcase().then((r) => setItems(r.items.slice(0, 10))).catch(() => {});
  }, []);

  useEffect(() => {
    if (!items.length) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduce) return;

    let current = 0;
    let target = 0;
    let raf = 0;

    const measure = () => {
      const el = sectionRef.current;
      const row = rowA.current;
      if (!el || !row) return;
      // на сколько полоса шире экрана — столько и есть запас хода
      return Math.max(0, (row.scrollWidth - window.innerWidth) / 3);
    };

    const onScroll = () => {
      const el = sectionRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      const vh = window.innerHeight;
      // 0 — секция только вошла снизу, 1 — ушла вверх
      const progress = Math.min(1, Math.max(0, (vh - rect.top) / (vh + rect.height)));
      const travel = measure() ?? 0;
      target = progress * travel;
    };

    const tick = () => {
      const diff = target - current;
      if (Math.abs(diff) > 0.4) {
        current += diff * 0.12;
        if (rowA.current) rowA.current.style.transform = `translate3d(${-current}px,0,0)`;
        if (rowB.current) rowB.current.style.transform = `translate3d(${current - (measure() ?? 0)}px,0,0)`;
      }
      raf = requestAnimationFrame(tick);
    };

    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    raf = requestAnimationFrame(tick);

    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
      cancelAnimationFrame(raf);
    };
  }, [items.length]);

  const half = Math.ceil(items.length / 2) || 1;

  return (
    <section id="cards" ref={sectionRef} className="bg-bg-deep pt-[var(--section-y)] pb-[var(--section-y)]">
      <div className="container-x flex flex-wrap items-end justify-between gap-6">
        <div>
          <span className="sticker">примеры</span>
          <h2 className="display-md mt-3 text-fg">Готовые карточки</h2>
        </div>
        <a href="#demo" className="btn !bg-accent-2 !text-ink hover:!brightness-95">Попробовать <span className="text-[0.9375rem]">→</span></a>
      </div>

      <div className="mt-9 space-y-4">
        <Row items={items.slice(0, half)} rowRef={rowA} />
        <Row items={items.slice(half)} rowRef={rowB} />
      </div>

    </section>
  );
}