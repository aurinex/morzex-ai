import { motion, useInView, useMotionValue, useReducedMotion, useSpring, useTransform } from "motion/react";
import type { ReactNode } from "react";
import { useEffect, useRef, useState } from "react";
import { cn } from "@/lib/cn";

export function Reveal({ children, delay = 0, y = 26, className }: { children: ReactNode; delay?: number; y?: number; className?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const inView = useInView(ref, { once: true, margin: "-12% 0px" });
  const reduce = useReducedMotion();
  return (
    <motion.div
      ref={ref}
      className={className}
      initial={reduce ? false : { opacity: 0, y }}
      animate={reduce || inView ? { opacity: 1, y: 0 } : { opacity: 0, y }}
      transition={{ duration: 0.5, delay, ease: [0.19, 1, 0.22, 1] }}
    >
      {children}
    </motion.div>
  );
}

export function SectionHeading({ eyebrow, title, lead, align = "left", className }: { eyebrow: string; title: ReactNode; lead?: string; align?: "left" | "center"; className?: string }) {
  return (
    <div className={cn("flex flex-col gap-4", align === "center" && "items-center text-center", className)}>
      <span className="eyebrow">{eyebrow}</span>
      <h2 className="display-lg max-w-3xl">{title}</h2>
      {lead && <p className="max-w-2xl text-base text-fg-muted sm:text-lg">{lead}</p>}
    </div>
  );
}

export function TiltCard({ children, className, intensity = 8 }: { children: ReactNode; className?: string; intensity?: number }) {
  const ref = useRef<HTMLDivElement>(null);
  const px = useMotionValue(0.5);
  const py = useMotionValue(0.5);
  const rx = useSpring(useTransform(py, [0, 1], [intensity, -intensity]), { stiffness: 150, damping: 18 });
  const ry = useSpring(useTransform(px, [0, 1], [-intensity, intensity]), { stiffness: 150, damping: 18 });

  return (
    <motion.div
      ref={ref}
      className={cn("relative will-change-transform [transform-style:preserve-3d]", className)}
      style={{ rotateX: rx, rotateY: ry, perspective: 1200 }}
      onPointerMove={(e) => {
        const el = ref.current;
        if (!el) return;
        const r = el.getBoundingClientRect();
        px.set((e.clientX - r.left) / r.width);
        py.set((e.clientY - r.top) / r.height);
      }}
      onPointerLeave={() => { px.set(0.5); py.set(0.5); }}
    >
      {children}
    </motion.div>
  );
}

export function GlowOrb({ className, size = 520, opacity = 0.34 }: { className?: string; size?: number; opacity?: number }) {
  return (
    <div
      aria-hidden
      className={cn("pointer-events-none absolute rounded-full blur-[90px]", className)}
      style={{
        width: size,
        height: size,
        opacity: `calc(${opacity} * var(--orb-mult, 1))`,
        background:
          "radial-gradient(circle at 30% 30%, var(--accent), transparent 62%), radial-gradient(circle at 70% 70%, var(--glow-2), transparent 60%)",
      }}
    />
  );
}

export function Counter({ value, suffix = "", decimals = 0, duration = 1500 }: { value: number; suffix?: string; decimals?: number; duration?: number }) {
  const ref = useRef<HTMLSpanElement>(null);
  const inView = useInView(ref, { once: true, margin: "-20%" });
  const [shown, setShown] = useState(0);
  useEffect(() => {
    // страховка: если элемент так и не попал в зону видимости, показываем финальное значение
    const guard = setTimeout(() => setShown((s) => (s === 0 ? value : s)), 2500);
    return () => clearTimeout(guard);
  }, [value]);

  useEffect(() => {
    if (!inView) return;
    let raf = 0;
    const start = performance.now();
    const tick = (t: number) => {
      const p = Math.min(1, (t - start) / duration);
      setShown(value * (1 - Math.pow(1 - p, 3)));
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [inView, value, duration]);
  return (
    <span ref={ref} className="tabular-nums">
      {shown.toLocaleString("ru-RU", { maximumFractionDigits: decimals, minimumFractionDigits: decimals })}
      {suffix}
    </span>
  );
}

export function Marquee({ children, reverse = false, speed = 46, className, pauseOnHover = true }: { children: ReactNode; reverse?: boolean; speed?: number; className?: string; pauseOnHover?: boolean }) {
  return (
    <div className={cn("relative overflow-hidden", pauseOnHover && "marquee-paused", className)}>
      <div className={cn("marquee gap-4", reverse && "marquee-reverse")} style={{ animationDuration: `${speed}s` }}>
        {children}
        {children}
      </div>
    </div>
  );
}

export function GlowButton({ children, onClick, variant = "primary", className, href, type, disabled }: { children: ReactNode; onClick?: () => void; variant?: "primary" | "ghost"; className?: string; href?: string; type?: "button" | "submit"; disabled?: boolean }) {
  const cls = cn("btn", variant === "primary" ? "btn-primary" : "btn-ghost", className);
  if (href) return <a href={href} className={cls} onClick={onClick}>{children}</a>;
  return <button type={type ?? "button"} className={cls} onClick={onClick} disabled={disabled}>{children}</button>;
}

export function Kbd({ children }: { children: ReactNode }) {
  return (
    <kbd className="rounded-md border border-border bg-surface-2 px-1.5 py-0.5 font-mono text-[0.75rem] text-fg-muted">
      {children}
    </kbd>
  );
}