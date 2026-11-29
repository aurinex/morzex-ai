import { useEffect, useState } from "react";
import { IconMoon, IconSun } from "@tabler/icons-react";

const LINKS = [
  { href: "#styles", label: "Стили" },
  { href: "#cards", label: "Примеры" },
  { href: "#how", label: "Как работает" },
  { href: "#pricing", label: "Тарифы" },
  { href: "#faq", label: "Вопросы" },
];

export function Nav({ theme, onToggleTheme }: { theme: "dark" | "light"; onToggleTheme: () => void }) {
  const [scrolled, setScrolled] = useState(false);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  return (
    <header className={`sticky top-0 z-50 border-b transition-colors ${scrolled ? "border-border bg-bg/85 backdrop-blur-md" : "border-transparent"}`}>
      <div className="container-x flex h-16 items-center justify-between gap-6">
        <a href="#top" className="flex items-baseline gap-2">
          <span className="font-display text-[19px] tracking-tight text-fg">vitrina</span>
          <span className="hidden font-mono text-[10.5px] uppercase tracking-[0.14em] text-fg-subtle sm:inline">ai cards</span>
        </a>

        <nav className="hidden items-center gap-7 md:flex">
          {LINKS.map((l) => (
            <a key={l.href} href={l.href} className="text-[14px] text-fg-muted transition-colors hover:text-fg">{l.label}</a>
          ))}
        </nav>

        <div className="flex items-center gap-2">
          <button onClick={onToggleTheme} aria-label="Сменить тему"
            className="grid size-9 place-items-center rounded-sm border border-border text-fg-muted transition-colors hover:border-border-strong hover:text-fg">
            {theme === "dark" ? <IconSun size={17} stroke={1.6} /> : <IconMoon size={17} stroke={1.6} />}
          </button>
          <a href="#cta" className="btn btn-ghost btn-sm hidden sm:inline-flex">Создать карточку</a>
          <button onClick={() => setOpen((v) => !v)} aria-label="Меню"
            className="grid size-9 place-items-center rounded-sm border border-border text-fg-muted md:hidden">
            <span className="text-lg leading-none">{open ? "×" : "≡"}</span>
          </button>
        </div>
      </div>

      {open && (
        <div className="border-t border-border bg-bg md:hidden">
          <div className="container-x flex flex-col py-2">
            {LINKS.map((l) => (
              <a key={l.href} href={l.href} onClick={() => setOpen(false)} className="border-b border-border py-3 text-sm text-fg-muted last:border-0">{l.label}</a>
            ))}
            <a href="#cta" onClick={() => setOpen(false)} className="btn btn-primary my-3">Создать карточку</a>
          </div>
        </div>
      )}
    </header>
  );
}