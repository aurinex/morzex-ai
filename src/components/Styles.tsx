import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { IconArrowLeft, IconArrowRight } from "@tabler/icons-react";
import { api, type StyleGroup } from "@/lib/api";

const OFFSET_VISIBLE = 2;

export function Styles() {
  const [groups, setGroups] = useState<StyleGroup[]>([]);
  const [active, setActive] = useState("");
  const [index, setIndex] = useState(0);
  const [width, setWidth] = useState(1100);
  const stageRef = useRef<HTMLDivElement | null>(null);
  const dragX = useRef<number | null>(null);

  useEffect(() => {
    api.styles()
      .then((r) => {
        setGroups(r.items);
        setActive(r.items[0]?.code ?? "");
      })
      .catch(() => setGroups([]));
  }, []);

  const group = useMemo(() => groups.find((g) => g.code === active), [groups, active]);
  const styles = group?.styles ?? [];
  const current = styles[index];
  const total = useMemo(() => groups.reduce((n, g) => n + g.styles.length, 0), [groups]);

  useEffect(() => {
    const el = stageRef.current;
    if (!el) return;
    const ro = new ResizeObserver(([entry]) => setWidth(entry.contentRect.width));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const go = useCallback((delta: number) => {
    setIndex((i) => {
      if (!styles.length) return 0;
      return (i + delta + styles.length) % styles.length;
    });
  }, [styles.length]);

  const pickGroup = (code: string) => {
    setActive(code);
    setIndex(0);
  };

  const tryStyle = () => {
    if (!current) return;
    try {
      localStorage.setItem("vitrina-preselect-style", current.code);
      window.dispatchEvent(new CustomEvent("vitrina:preselect-style", { detail: current.code }));
      document.getElementById("demo")?.scrollIntoView({ behavior: "smooth", block: "start" });
    } catch { /* noop */ }
  };

  // размеры карточек от ширины сцены
  const mainW = Math.min(400, Math.max(220, width * 0.3));
  const side1W = mainW * 0.72;
  const side2W = mainW * 0.6;
  const gap = Math.max(10, mainW * 0.05);
  const rawX1 = (mainW + side1W) / 2 + gap;
  const rawX2 = rawX1 + (side1W + side2W) / 2 + gap;
  // вписываем крайние карточки в ширину сцены
  const fit = Math.min(1, (width / 2 - 6) / (rawX2 + side2W / 2));
  const x1 = rawX1 * fit;
  const x2 = rawX2 * fit;
  const showFar = width >= 560;

  return (
    <section id="styles" className="border-y-2 border-ink bg-bg-deep" style={{ paddingBlock: "clamp(32px, 3.5vw, 56px)" }}>
      <div className="container-x">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="flex items-center gap-2">
            <span className="sticker">стили</span>
            <h2 className="display-md text-fg">48 стилей. Один товар.</h2>
          </div>
          <p className="font-mono text-[0.6875rem] uppercase tracking-[0.14em] text-fg/60">
            {total || 48} стилей · {groups.length || 6} групп
          </p>
        </div>

        <div className="mt-5 flex gap-2 overflow-x-auto pb-1 pt-1 no-scrollbar" role="tablist" aria-label="Группы стилей">
          {groups.map((g) => (
            <button
              key={g.code}
              role="tab"
              aria-selected={active === g.code}
              onClick={() => pickGroup(g.code)}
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

        <div
          ref={stageRef}
          className="styles-stage mt-6"
          tabIndex={0}
          onKeyDown={(e) => {
            if (e.key === "ArrowLeft") { e.preventDefault(); go(-1); }
            if (e.key === "ArrowRight") { e.preventDefault(); go(1); }
          }}
          onPointerDown={(e) => { dragX.current = e.clientX; }}
          onPointerUp={(e) => {
            if (dragX.current === null) return;
            const dx = e.clientX - dragX.current;
            dragX.current = null;
            if (Math.abs(dx) > 40) go(dx < 0 ? 1 : -1);
          }}
          aria-roledescription="карусель"
          aria-label="Стили съёмки"
        >
          <button className="styles-arrow left" onClick={() => go(-1)} aria-label="Предыдущий стиль">
            <IconArrowLeft size={22} stroke={2.2} />
          </button>
          <button className="styles-arrow right" onClick={() => go(1)} aria-label="Следующий стиль">
            <IconArrowRight size={22} stroke={2.2} />
          </button>

          {styles.map((s, i) => {
            let delta = i - index;
            const n = styles.length;
            if (delta > n / 2) delta -= n;
            if (delta < -n / 2) delta += n;
            if (Math.abs(delta) > OFFSET_VISIBLE) return null;
            const abs = Math.abs(delta);
            if (abs === 2 && !showFar) return null;
            const scale = abs === 0 ? 1 : abs === 1 ? 0.72 : 0.6;
            const x = Math.sign(delta) * (abs === 1 ? x1 : x2);
            const rot = delta === 0 ? 0 : delta < 0 ? 22 : -22;
            const cardW = mainW * scale;
            return (
              <div
                key={s.code}
                className="styles-card"
                onClick={() => (delta === 0 ? tryStyle() : go(delta))}
                style={{
                  width: cardW,
                  height: cardW * 1.42,
                  transform: `translate(-50%, -50%) translateX(${x}px) translateZ(${abs === 0 ? 0 : abs === 1 ? -70 : -160}px) rotateY(${rot}deg)`,
                  zIndex: 10 - abs,
                  opacity: abs === 2 ? 0.55 : 1,
                  filter: abs === 0 ? "none" : `brightness(${abs === 1 ? 0.7 : 0.45})`,
                }}
                aria-current={delta === 0 ? "true" : undefined}
                aria-hidden={abs !== 0}
              >
                {s.preview ? (
                  <img src={s.preview} alt={s.name} draggable={false} loading="lazy" />
                ) : (
                  <div className="grid size-full place-items-center font-mono text-[0.625rem] uppercase tracking-wider text-fg-subtle">превью</div>
                )}
              </div>
            );
          })}
        </div>

        <div className="mt-5 flex flex-wrap items-center justify-between gap-4">
          <div className="min-w-0">
            <p aria-live="polite" className="font-display text-[1.125rem] font-bold text-fg">
              {current?.name ?? "—"}
            </p>
            <div className="mt-2 flex items-center gap-3">
              <div className="flex gap-1.5">
                {styles.map((s, i) => (
                  <button
                    key={s.code}
                    onClick={() => setIndex(i)}
                    aria-label={`Стиль ${s.name}`}
                    className={`h-1.5 rounded-full transition-all ${i === index ? "w-8 bg-accent-2" : "w-3 bg-fg/25 hover:bg-fg/50"}`}
                  />
                ))}
              </div>
              <span className="font-mono text-[0.6875rem] tracking-[0.12em] text-fg/60">
                {String(index + 1).padStart(2, "0")} / {String(styles.length).padStart(2, "0")}
              </span>
            </div>
          </div>
          <button onClick={tryStyle} className="btn !bg-accent-2 !text-ink !text-[0.9375rem] px-6">
            Попробовать «{current?.name ?? "этот стиль"}» <IconArrowRight size={16} stroke={2.2} />
          </button>
        </div>
      </div>
    </section>
  );
}
