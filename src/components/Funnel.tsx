import { useEffect, useRef, useState } from "react";

const SLIDES = [
  { src: "/img/funnel_1.webp", n: "01", t: "Обложка", d: "Товар, заголовок, главный акцент" },
  { src: "/img/funnel_2.webp", n: "02", t: "Преимущества", d: "Три-четыре ключевые выгоды" },
  { src: "/img/funnel_3.webp", n: "03", t: "Детали и материалы", d: "Крупные планы и фактуры" },
  { src: "/img/funnel_4.webp", n: "04", t: "Использование", d: "Сцена из жизни покупателя" },
  { src: "/img/funnel_5.webp", n: "05", t: "Характеристики", d: "Размеры и параметры" },
  { src: "/img/funnel_6.webp", n: "06", t: "Продающий слайд", d: "Снимает возражения" },
];

export function Funnel() {
  const section = useRef<HTMLElement | null>(null);
  const track = useRef<HTMLDivElement | null>(null);
  const bar = useRef<HTMLDivElement | null>(null);
  const [desktop, setDesktop] = useState(true);
  const [active, setActive] = useState(0);
  const idxRef = { current: -1 } as { current: number };

  useEffect(() => {
    const mq = window.matchMedia("(min-width: 1024px) and (prefers-reduced-motion: no-preference)");
    const apply = () => setDesktop(mq.matches);
    apply();
    mq.addEventListener("change", apply);
    return () => mq.removeEventListener("change", apply);
  }, []);

  useEffect(() => {
    if (!desktop) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduce) return;

    let raf = 0;
    let current = 0;
    const tick = () => {
      const el = section.current;
      const tr = track.current;
      if (el && tr) {
        const rect = el.getBoundingClientRect();
        const vh = window.innerHeight;
        // вне экрана ничего не считаем: секция высокая, кадры не должны крутиться впустую
        if (rect.bottom < -200 || rect.top > vh + 200) {
          raf = requestAnimationFrame(tick);
          return;
        }
        const total = rect.height - vh;
        const p = Math.min(1, Math.max(0, -rect.top / Math.max(1, total)));
        const travel = Math.max(0, tr.scrollWidth - window.innerWidth + 40);
        const target = p * travel;
        current += (target - current) * 0.14;
        tr.style.transform = `translate3d(${-current}px,0,0)`;
        if (bar.current) bar.current.style.transform = `scaleX(${Math.max(0.02, p)})`;
        const idx = Math.min(SLIDES.length - 1, Math.floor(p * SLIDES.length + 0.15));
        if (idx !== idxRef.current) { idxRef.current = idx; setActive(idx); }
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [desktop]);

  return (
    <section id="series" ref={section} className="relative lg:h-[340vh]">
      <div className="section-y lg:sticky lg:top-0 lg:flex lg:h-screen lg:flex-col lg:justify-center lg:py-0">
        <div className="container-x">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <span className="sticker">фотоворонка</span>
              <h2 className="display-md mt-3 text-fg">Один товар — шесть слайдов</h2>
            </div>
            <div className="flex items-center gap-2">
              <span className="rounded-md border-2 border-ink bg-accent-2 px-2.5 py-1 font-mono text-[0.75rem] font-bold tracking-[0.1em] text-ink shadow-xs">
                {String(active + 1).padStart(2, "0")} / {String(SLIDES.length).padStart(2, "0")}
              </span>
              <span className="font-mono text-[0.75rem] uppercase tracking-[0.12em] text-fg-subtle">листайте →</span>
            </div>
          </div>
        </div>

        <div className="mt-8 overflow-hidden lg:mt-10">
          <div
            ref={track}
            className="flex gap-4 bleed-x overflow-x-auto pb-2 no-scrollbar snap-x snap-mandatory lg:overflow-visible lg:pb-0"
          >
            {SLIDES.map((s, i) => (
              <figure key={s.n} className="w-[74vw] shrink-0 snap-center sm:w-[46vw] lg:w-[18.75rem]">
                <div className={`overflow-hidden rounded-md border-2 bg-surface shadow-sm transition-colors duration-200 ${active === i ? "border-accent" : "border-edge"}`}>
                  <img src={s.src} alt={s.t} loading="eager" decoding="async" className="aspect-[3/4.5] w-full object-cover" />
                </div>
                <figcaption className="mt-3 flex items-start gap-3">
                  <span className="font-mono text-[0.75rem] text-fg-subtle">{s.n}</span>
                  <span>
                    <span className="block text-[0.875rem] text-fg">{s.t}</span>
                    <span className="mt-0.5 block text-[0.75rem] text-fg-subtle">{s.d}</span>
                  </span>
                </figcaption>
              </figure>
            ))}
          </div>
        </div>

        <div className="container-x mt-6 hidden lg:block">
          <div className="h-px w-full bg-border">
            <div ref={bar} className="h-px origin-left scale-x-0 bg-accent" />
          </div>
        </div>
      </div>
    </section>
  );
}