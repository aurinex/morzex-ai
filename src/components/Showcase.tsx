import { useEffect, useRef, useState } from "react";
import { motion, useScroll, useTransform } from "motion/react";
import type { ShowcaseItem } from "@/lib/api";
import { api } from "@/lib/api";
import { SectionHeading } from "@/components/ui";
import { cn } from "@/lib/cn";

function Card({ item }: { item: ShowcaseItem }) {
  return (
    <div className="group relative w-[220px] shrink-0 overflow-hidden rounded-[var(--radius-lg)] border border-border bg-surface shadow-[var(--shadow-md)] transition-transform duration-300 hover:-translate-y-1 sm:w-[260px]">
      <div className="relative aspect-[3/4] overflow-hidden">
        <img src={item.image} alt={item.title} loading="lazy" className="size-full object-cover transition-transform duration-700 group-hover:scale-[1.04]" />

        {/* верхний скрим под бейджи, чтобы не спорить с инфографикой */}
        <div className="pointer-events-none absolute inset-x-0 top-0 h-16 bg-gradient-to-b from-black/45 to-transparent" />
        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-black/50 to-transparent" />

        <div className="absolute inset-x-2 top-2 flex items-start justify-between gap-2">
          <span className={cn("shrink-0 rounded-full px-2 py-0.5 font-mono text-[9px] tracking-widest text-white backdrop-blur", item.platform === "wb" ? "bg-[#cb11ab]/85" : "bg-[#005bff]/85")}>
            {item.platform === "wb" ? "WB" : "OZON"}
          </span>
          <span className="shrink-0 rounded-full bg-black/55 px-2 py-0.5 font-mono text-[9px] text-white/90 backdrop-blur">
            CTR {item.ctr}%
          </span>
        </div>

        <div className="absolute inset-x-2 bottom-2 flex items-center justify-between gap-2">
          <span className="min-w-0 truncate rounded-full bg-black/50 px-2 py-0.5 font-mono text-[9px] tracking-wider text-white/75 backdrop-blur">
            {item.tag}
          </span>
          <span className="shrink-0 rounded-full bg-surface/95 px-2 py-0.5 font-display text-[11px] text-fg shadow-[var(--shadow-sm)]">
            {item.price.toLocaleString("ru-RU")} ₽
          </span>
        </div>
      </div>
    </div>
  );
}

export function Showcase() {
  const [items, setItems] = useState<ShowcaseItem[]>([]);
  const ref = useRef<HTMLDivElement>(null);
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start end", "end start"] });
  const xLeft = useTransform(scrollYProgress, [0, 1], ["8%", "-24%"]);
  const xRight = useTransform(scrollYProgress, [0, 1], ["-22%", "10%"]);

  useEffect(() => {
    api.showcase().then((r) => setItems(r.items)).catch(() => setItems([]));
  }, []);

  const top = items.filter((_, i) => i % 2 === 0);
  const bottom = items.filter((_, i) => i % 2 === 1);

  return (
    <section id="showcase" ref={ref} className="relative overflow-hidden py-[var(--section-y)]">
      <div className="container-x">
        <SectionHeading
          eyebrow="Витрина"
          title={<>Карточки, которые уже<br />работают на площадках</>}
          lead="Каждая сцена собрана под категорию: обувь на дубе, косметика на мраморе, мебель в интерьере. Товар остаётся вашим — меняется только окружение."
        />
      </div>

      <div className="mt-12 space-y-4 mask-fade-x">
        <motion.div style={{ x: xLeft }} className="flex gap-4">
          {[...top, ...top].map((item, i) => <Card key={`t-${i}`} item={item} />)}
        </motion.div>
        <motion.div style={{ x: xRight }} className="flex gap-4">
          {[...bottom, ...bottom].map((item, i) => <Card key={`b-${i}`} item={item} />)}
        </motion.div>
      </div>

      <div className="container-x mt-10 flex flex-wrap items-center gap-3 text-sm text-fg-subtle">
        <span className="chip">две полосы двигаются навстречу при скролле</span>
        <span className="chip">10 категорий сцен</span>
        <span className="chip">кэш по фото — повтор не тратит генерации</span>
      </div>
    </section>
  );
}