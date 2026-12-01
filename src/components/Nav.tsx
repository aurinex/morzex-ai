import { useEffect, useState } from "react";
import { IconMoon, IconSun, IconUserCircle, IconMenu2, IconX } from "@tabler/icons-react";
import { useCta } from "@/lib/useCta";
import { CtaLink } from "@/components/CtaLink";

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
  const { authed, createCard } = useCta();

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  return (
    <header className={`sticky top-0 z-50 border-b transition-colors ${scrolled ? "border-border bg-bg/85 backdrop-blur-md" : "border-transparent"}`}>
      <div className="container-x flex h-16 items-center justify-between gap-6">
        <a href="#top" className="inline-flex min-h-11 items-center gap-2">
          <span className="rotate-3 rounded-md border-2 border-ink bg-accent-2 px-2 py-0.5 font-display text-[1.125rem] font-extrabold tracking-tight text-ink shadow-sm">morzex</span>
          <span className="hidden font-mono text-[0.75rem] uppercase tracking-[0.14em] text-fg-subtle sm:inline">ai cards</span>
        </a>

        <nav className="hidden items-center gap-5 xl:flex">
          {LINKS.map((l) => (
            <a key={l.href} href={l.href} className="whitespace-nowrap text-[0.875rem] text-fg-muted transition-colors hover:text-fg">{l.label}</a>
          ))}
        </nav>

        <div className="flex items-center gap-2">
          <button onClick={onToggleTheme} aria-label="Сменить тему"
            className="grid size-11 place-items-center rounded-sm border-2 border-edge bg-surface text-fg shadow-xs transition-transform hover:-translate-y-0.5">
            {theme === "dark" ? <IconSun size={17} stroke={1.6} /> : <IconMoon size={17} stroke={1.6} />}
          </button>
          <CtaLink href={authed ? "/account" : "/login"}
             className="hidden min-h-11 items-center gap-1.5 text-[0.875rem] text-fg-muted transition-colors hover:text-fg sm:inline-flex">
            <IconUserCircle size={17} /> {authed ? "Кабинет" : "Войти"}
          </CtaLink>
          <CtaLink href={createCard} className="btn btn-primary btn-sm hidden sm:inline-flex">Создать карточку</CtaLink>
          <button onClick={() => setOpen((v) => !v)} aria-label={open ? "Закрыть меню" : "Открыть меню"} aria-expanded={open}
            className="grid size-11 place-items-center rounded-sm border-2 border-edge bg-surface text-fg shadow-xs transition-transform hover:-translate-y-0.5 xl:hidden">
            {open ? <IconX size={19} stroke={2} /> : <IconMenu2 size={19} stroke={2} />}
          </button>
        </div>
      </div>

      {open && (
        <div className="border-t border-border bg-bg xl:hidden">
          <div className="container-x flex flex-col py-2">
            {LINKS.map((l) => (
              <a key={l.href} href={l.href} onClick={() => setOpen(false)} className="border-b border-border py-3 text-sm text-fg-muted last:border-0">{l.label}</a>
            ))}
            <div className="flex flex-col sm:hidden">
              <CtaLink href={authed ? "/account" : "/login"} onClick={() => setOpen(false)} className="btn btn-ghost my-1">
                {authed ? "Кабинет" : "Войти"}
              </CtaLink>
              <CtaLink href={createCard} onClick={() => setOpen(false)} className="btn btn-primary my-2">Создать карточку</CtaLink>
            </div>
          </div>
        </div>
      )}
    </header>
  );
}