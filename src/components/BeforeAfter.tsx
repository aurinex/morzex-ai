import { useRef, useState } from "react";

export function BeforeAfter() {
  const [pos, setPos] = useState(52);
  const box = useRef<HTMLDivElement | null>(null);
  const dragging = useRef(false);

  const move = (clientX: number) => {
    const el = box.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    setPos(Math.min(96, Math.max(4, ((clientX - r.left) / r.width) * 100)));
  };

  return (
    <section className="container-x" style={{ paddingBlock: "clamp(32px, 4vw, 64px)" }}>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <span className="sticker">до / после</span>
          <h2 className="display-md text-fg">Одно фото — целый комплект</h2>
        </div>
        <p className="rounded-sm border-2 border-ink bg-accent-2 px-2 py-1 font-mono text-[0.625rem] font-bold uppercase tracking-[0.12em] text-ink">потяните ползунок</p>
      </div>

      <div
        ref={box}
        onPointerDown={(e) => { dragging.current = true; move(e.clientX); }}
        onPointerMove={(e) => dragging.current && move(e.clientX)}
        onPointerUp={() => (dragging.current = false)}
        onPointerLeave={() => (dragging.current = false)}
        className="relative select-none overflow-hidden rounded-lg border-2 border-ink shadow-[8px_8px_0_var(--ink)] [&_*]:cursor-ew-resize"
        style={{ touchAction: "pan-y" }}
      >
        <img src="/img/funnel_1.webp" alt="Готовая карточка" className="block aspect-[4/3] w-full object-cover" draggable={false} />
        <div className="absolute inset-0" style={{ clipPath: `inset(0 ${100 - pos}% 0 0)` }}>
          <img
            src="/img/funnel_1.webp"
            alt="Исходное фото"
            className="block aspect-[4/3] w-full object-cover"
            style={{ filter: "grayscale(1) contrast(0.9) brightness(1.08)" }}
            draggable={false}
          />
          <span className="absolute inset-0 bg-bg/20" />
          <span className="absolute left-3 top-3 rounded-sm border-2 border-ink bg-surface px-2 py-0.5 font-mono text-[0.625rem] font-bold uppercase tracking-wider text-fg">фото</span>
        </div>
        <span className="absolute right-3 top-3 rounded-sm border-2 border-ink bg-accent-2 px-2 py-0.5 font-mono text-[0.625rem] font-bold uppercase tracking-wider text-ink">карточка</span>
        <div className="absolute inset-y-0 z-10 w-0.5 bg-accent-2" style={{ left: `${pos}%` }}>
          <span className="absolute top-1/2 left-1/2 grid size-9 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full border-2 border-ink bg-surface-2 text-[0.8125rem] shadow-[3px_3px_0_var(--ink)]">↔</span>
        </div>
      </div>
    </section>
  );
}