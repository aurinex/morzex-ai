import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { IconArrowLeft, IconArrowRight } from "@tabler/icons-react";
import { api, type StyleGroup } from "@/lib/api";

const OFFSET_VISIBLE = 2;

export function Styles() {
  const [groups, setGroups] = useState<StyleGroup[]>([]);
  const [active, setActive] = useState("");
  const [index, setIndex] = useState(0);
  const [width, setWidth] = useState(1100);
  const [fade, setFade] = useState(false);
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

  // предзагрузка превью активной группы — чтобы первый свайп был плавным
  useEffect(() => {
    styles.forEach((st) => {
      if (st.preview) { const im = new Image(); im.decoding = "async"; im.src = st.preview; }
    });
  }, [styles]);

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
    if (code === active) return;
    setFade(true);
    window.setTimeout(() => {
      setActive(code);
      setIndex(0);
      requestAnimationFrame(() => setFade(false));
    }, 170);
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
  const gap = Math.max(10, mainW * 0.05);
  const rawX1 = mainW * (0.5 + 0.72 / 2) + gap;
  const rawX2 = rawX1 + mainW * ((0.72 + 0.58) / 2) + gap;
  const maxX1 = width / 2 - (mainW * 0.72) / 2 - 4;
  const maxX2 = width / 2 - (mainW * 0.58) / 2 - 4;
  const x1 = Math.min(rawX1, maxX1);
  const x2 = Math.max(x1, Math.min(rawX2, maxX2));
  const showFar = width >= 560;

  return (
    <section id="styles" className="section-y overflow-x-clip border-y-2 border-edge">
      <div className="container-x">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <span className="sticker">стили</span>
            <h2 className="display-md mt-3 text-fg">{total ? `${total} стилей` : "Стили"}</h2>
          </div>
          {total > 0 && (
            <p className="font-mono text-[0.75rem] uppercase tracking-[0.14em] text-fg-subtle">
              {groups.length} групп
            </p>
          )}
        </div>

        <div className="mt-5 flex gap-2 overflow-x-auto pb-1 pt-1 no-scrollbar" role="tablist" aria-label="Группы стилей">
          {groups.map((g) => (
            <button
              key={g.code}
              role="tab"
              aria-selected={active === g.code}
              onClick={() => pickGroup(g.code)}
              className={`shrink-0 inline-flex min-h-[44px] items-center rounded-sm border-2 px-3 py-1.5 text-[0.875rem] font-bold transition-transform ${
                active === g.code
                  ? "-translate-y-0.5 border-ink bg-accent-2 text-ink shadow-sm"
                  : "border-edge bg-surface text-fg-muted shadow-xs hover:-translate-y-0.5 hover:text-fg"
              }`}
            >
              {g.name}<span className="ml-1.5 font-mono text-[0.75rem] opacity-60">{g.styles.length}</span>
            </button>
          ))}
        </div>

        <div
          ref={stageRef}
          className="styles-stage mt-6"
          style={{ height: mainW * 1.42 + 16, opacity: fade ? 0 : 1, transition: "opacity 0.17s ease" }}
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
          onPointerCancel={() => { dragX.current = null; }}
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
            const abs = Math.min(Math.abs(delta), 3);
            const hiddenByWidth = abs === 2 && !showFar;
            const visible = Math.abs(delta) <= OFFSET_VISIBLE && !hiddenByWidth;
            const scale = abs === 0 ? 1 : abs === 1 ? 0.72 : abs === 2 ? 0.58 : 0.45;
            const dir = delta === 0 ? 0 : Math.sign(delta);
            const x = abs === 0 ? 0 : abs === 1 ? x1 : x2 * (abs === 2 ? 1 : 1.25);
            const rot = abs === 0 ? 0 : dir < 0 ? 22 : -22;
            const z = abs === 0 ? 0 : abs === 1 ? -70 : abs === 2 ? -160 : -240;
            return (
              <div
                key={s.code}
                className="styles-card"
                onClick={() => (delta === 0 ? tryStyle() : go(delta))}
                style={{
                  width: mainW,
                  height: mainW * 1.42,
                  transform: `translate(-50%, -50%) translateX(${dir * x}px) translateZ(${z}px) rotateY(${rot}deg) scale(${scale})`,
                  zIndex: visible ? 10 - abs : 0,
                  opacity: visible ? 1 : 0,
                  pointerEvents: visible ? "auto" : "none",
                  filter: abs === 0 ? "none" : `brightness(${abs === 1 ? 0.7 : 0.45})`,
                }}
                aria-current={delta === 0 ? "true" : undefined}
                aria-hidden={!visible}
              >
                {s.preview ? (
                  <img src={s.preview} alt={s.name} draggable={false} loading={abs <= 1 ? "eager" : "lazy"} decoding="async" />
                ) : (
                  <div className="grid size-full place-items-center font-mono text-[0.75rem] uppercase tracking-wider text-fg-subtle">превью</div>
                )}
              </div>
            );
          })}
        </div>

        <div className="mt-5 flex flex-wrap items-center justify-between gap-4">
          <div className="min-w-0">
            <p key={current?.code} aria-live="polite" className="style-name font-display text-[1.125rem] font-bold text-fg">
              {current?.name ?? "—"}
            </p>
            <div className="mt-2 flex items-center gap-3">
              <div className="flex min-w-0 flex-1 items-center overflow-x-auto no-scrollbar">
                {styles.map((s, i) => (
                  <button
                    key={s.code}
                    onClick={() => setIndex(i)}
                    aria-label={`Стиль ${s.name}`}
                    aria-current={i === index ? "true" : undefined}
                    className="styles-dot"
                  >
                    <span className={i === index ? "w-7 bg-accent-2" : "w-2.5 bg-fg/30"} />
                  </button>
                ))}
              </div>
              <span className="shrink-0 font-mono text-[0.75rem] tracking-[0.12em] text-fg-subtle">
                {String(index + 1).padStart(2, "0")} / {String(styles.length).padStart(2, "0")}
              </span>
            </div>
          </div>
          <button onClick={tryStyle} className="btn btn-lime max-w-full whitespace-normal text-center">
            Попробовать «{current?.name ?? "этот стиль"}» <IconArrowRight size={16} stroke={2.2} className="shrink-0" />
          </button>
        </div>
      </div>
    </section>
  );
}
