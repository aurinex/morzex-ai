import { useEffect, useState } from "react";

const KEY = "vitrina-cookie-ok";

export function CookieNotice() {
  const [show, setShow] = useState(false);

  useEffect(() => {
    try {
      if (localStorage.getItem(KEY) !== "1") {
        const t = window.setTimeout(() => setShow(true), 1200);
        return () => window.clearTimeout(t);
      }
    } catch { /* noop */ }
  }, []);

  // Пока плашка висит, освобождаем место внизу — иначе она закрывает футер
  useEffect(() => {
    document.documentElement.classList.toggle("cookie-open", show);
    return () => document.documentElement.classList.remove("cookie-open");
  }, [show]);

  if (!show) return null;

  const accept = () => {
    try { localStorage.setItem(KEY, "1"); } catch { /* noop */ }
    setShow(false);
  };

  return (
    <div
      role="dialog"
      aria-label="Использование cookie"
      className="fixed bottom-4 left-4 z-[70] w-[min(22rem,calc(100vw-2rem))] rounded-md border-2 border-edge bg-surface p-4 shadow-md"
    >
      <p className="text-[0.875rem] leading-snug text-fg">
        Мы используем технические cookie и IP, чтобы демо было честным: один бесплатный запуск на браузер.
        Подробнее — <a href="/privacy" className="underline decoration-accent-2 decoration-2 underline-offset-2">в политике</a>.
      </p>
      <div className="mt-3 flex items-center gap-2">
        <button onClick={accept} className="btn btn-primary btn-sm">Понятно</button>
        <a href="/privacy" className="btn btn-ghost btn-sm">Политика</a>
      </div>
    </div>
  );
}
