import { useEffect, useState } from "react";
import { Command, Moon, Sun, Zap } from "lucide-react";
import { cn } from "@/lib/cn";
import { GlowButton, Kbd } from "@/components/ui";

const LINKS = [
  { href: "#showcase", label: "Витрина" },
  { href: "#funnels", label: "Фотоворонка" },
  { href: "#features", label: "Возможности" },
  { href: "#pricing", label: "Тарифы" },
  { href: "#faq", label: "Вопросы" },
];

export function Nav({ theme, onToggleTheme, onOpenPalette }: { theme: "dark" | "light"; onToggleTheme: () => void; onOpenPalette: () => void }) {
  const [scrolled, setScrolled] = useState(false);
  const [progress, setProgress] = useState(0);

  useEffect(() => {
    const onScroll = () => {
      const top = window.scrollY;
      const h = document.documentElement.scrollHeight - window.innerHeight;
      setScrolled(top > 24);
      setProgress(h > 0 ? top / h : 0);
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  return (
    <header className={cn("fixed inset-x-0 top-0 z-50 transition-all duration-300", scrolled ? "py-2" : "py-4")}>
      <div className="container-x">
        <div className={cn("flex items-center justify-between gap-3 rounded-full border px-4 py-2.5 transition-all duration-300", scrolled ? "glass border-border shadow-[var(--shadow-md)]" : "border-transparent")}>
          <a href="#top" className="flex items-center gap-2 font-display text-sm tracking-[0.16em] uppercase">
            <span className="grid size-7 place-items-center rounded-full bg-accent text-accent-fg">
              <Zap className="size-4" />
            </span>
            Vitrina
          </a>

          <nav className="hidden items-center gap-1 lg:flex">
            {LINKS.map((l) => (
              <a key={l.href} href={l.href} className="rounded-full px-3 py-1.5 text-sm text-fg-muted transition-colors hover:bg-surface-2 hover:text-fg">
                {l.label}
              </a>
            ))}
          </nav>

          <div className="flex items-center gap-2">
            <button onClick={onOpenPalette} className="hidden items-center gap-2 rounded-full border border-border bg-surface-2 px-2.5 py-1.5 text-xs text-fg-muted transition-colors hover:text-fg sm:flex" aria-label="Открыть меню">
              <Command className="size-3.5" />
              <Kbd>K</Kbd>
            </button>
            <button onClick={onToggleTheme} className="grid size-9 place-items-center rounded-full border border-border bg-surface-2 text-fg-muted transition-colors hover:text-fg" aria-label="Сменить тему">
              {theme === "dark" ? <Sun className="size-4" /> : <Moon className="size-4" />}
            </button>
            <GlowButton href="#demo" className="hidden px-4 py-2 text-sm sm:inline-flex">
              Попробовать
            </GlowButton>
          </div>
        </div>
      </div>
      <div className="mx-auto mt-2 h-px w-full max-w-[1240px] bg-border">
        <div className="h-px origin-left bg-accent transition-transform duration-150" style={{ transform: `scaleX(${progress})` }} />
      </div>
    </header>
  );
}
