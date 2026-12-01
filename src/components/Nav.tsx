import { useEffect, useState } from "react";
import { IconMoon, IconSun, IconUserCircle } from "@tabler/icons-react";
import { api } from "@/lib/api";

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
  const [authed, setAuthed] = useState<boolean | null>(null);

  useEffect(() => {
    api.me().then((u) => setAuthed(Boolean(u))).catch(() => setAuthed(false));
  }, []);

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
          <span className="rotate-3 rounded-md border-2 border-ink bg-accent-2 px-2 py-0.5 font-display text-[1.0625rem] font-extrabold tracking-tight text-ink shadow-[3px_3px_0_var(--ink)]">morzex</span>
          <span className="hidden font-mono text-[0.6562rem] uppercase tracking-[0.14em] text-fg-subtle sm:inline">ai cards</span>
        </a>

        <nav className="hidden items-center gap-7 md:flex">
          {LINKS.map((l) => (
            <a key={l.href} href={l.href} className="text-[0.875rem] text-fg-muted transition-colors hover:text-fg">{l.label}</a>
          ))}
        </nav>

        <div className="flex items-center gap-2">
          <button onClick={onToggleTheme} aria-label="Сменить тему"
            className="grid size-11 place-items-center rounded-sm border-2 border-ink bg-surface text-fg shadow-[2px_2px_0_var(--ink)] transition-transform hover:-translate-y-0.5">
            {theme === "dark" ? <IconSun size={17} stroke={1.6} /> : <IconMoon size={17} stroke={1.6} />}
          </button>
          <a href={authed ? "/account" : "/login"}
             className="hidden items-center gap-1.5 text-[0.875rem] text-fg-muted transition-colors hover:text-fg sm:inline-flex">
            <IconUserCircle size={17} /> {authed ? "Кабинет" : "Войти"}
          </a>
          <a href="/register" className="btn btn-primary btn-sm hidden sm:inline-flex">Создать карточку</a>
          <button onClick={() => setOpen((v) => !v)} aria-label="Меню"
            className="grid size-11 place-items-center rounded-sm border border-border text-fg-muted md:hidden">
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
            <a href={authed ? "/account" : "/login"} onClick={() => setOpen(false)} className="btn btn-ghost my-1">
              {authed ? "Кабинет" : "Войти"}
            </a>
            <a href="/register" onClick={() => setOpen(false)} className="btn btn-primary my-3">Создать карточку</a>
          </div>
        </div>
      )}
    </header>
  );
}