import { useState } from "react";
import { toast } from "sonner";
import { api } from "@/lib/api";

export function Footer() {
  const [name, setName] = useState("");
  const [contact, setContact] = useState("");
  const [busy, setBusy] = useState(false);

  const send = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !contact.trim()) return toast.error("Заполните имя и контакт");
    setBusy(true);
    try {
      await api.lead({ name, contact });
      toast.success("Заявка отправлена — свяжемся в течение дня");
      setName(""); setContact("");
    } catch {
      toast.error("Не получилось отправить, попробуйте ещё раз");
    } finally { setBusy(false); }
  };

  return (
    <footer id="cta" className="border-t border-border bg-bg-deep">
      <div className="container-x grid gap-10 py-14 lg:grid-cols-[1.1fr_0.9fr] lg:gap-16 lg:py-20">
        <div>
          <h2 className="display-lg max-w-[24ch] text-fg">Сделайте первую карточку бесплатно</h2>
          <p className="mt-4 max-w-[42ch] text-[0.9375rem] text-fg-muted">
            Оставьте контакт — откроем доступ и покажем, как собрать комплект из шести слайдов под ваш товар.
          </p>

          <form onSubmit={send} className="mt-7 flex max-w-[27.5rem] flex-col gap-2.5 sm:flex-row">
            <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Имя"
              className="h-11 flex-1 rounded-sm border border-none bg-surface px-3 text-[0.875rem] text-fg placeholder:text-fg-subtle focus:border-accent-line focus:outline-none" />
            <input value={contact} onChange={(e) => setContact(e.target.value)} placeholder="Телефон или @telegram"
              className="h-11 flex-1 rounded-sm border border-none bg-surface px-3 text-[0.875rem] text-fg placeholder:text-fg-subtle focus:border-accent-line focus:outline-none" />
            <button disabled={busy} className="btn border-none btn-primary h-11 disabled:opacity-60">{busy ? "Отправка…" : "Отправить"}</button>
          </form>

          <p className="mt-3 text-[0.75rem] text-fg-subtle">
            Изображения генерируются ИИ и содержат метку C2PA. Не публикуйте превью с водяным знаком.
          </p>
        </div>

        <div className="grid grid-cols-2 gap-8 text-[0.8438rem] lg:justify-items-end">
          <div>
            <p className="font-mono text-[0.6875rem] uppercase tracking-[0.16em] text-fg-subtle">Продукт</p>
            <ul className="mt-3 space-y-2 text-fg-muted">
              <li><a href="#styles" className="hover:text-fg">Стили</a></li>
              <li><a href="#cards" className="hover:text-fg">Примеры</a></li>
              <li><a href="#pricing" className="hover:text-fg">Тарифы</a></li>
              <li><a href="#faq" className="hover:text-fg">Вопросы</a></li>
            </ul>
          </div>
          <div>
            <p className="font-mono text-[0.6875rem] uppercase tracking-[0.16em] text-fg-subtle">Компания</p>
            <ul className="mt-3 space-y-2 text-fg-muted">
              <li><a href="#cta" className="hover:text-fg">Связаться</a></li>
              <li><a href="/admin" className="hover:text-fg">Админка</a></li>
              <li><span className="text-fg-subtle">Оферта</span></li>
            </ul>
          </div>
        </div>
      </div>

      <div className="border-t border-border">
        <div className="container-x flex flex-wrap items-center justify-between gap-3 py-5 text-[0.75rem] text-fg-subtle">
          <span>© {new Date().getFullYear()} morzex</span>
          <span className="font-mono">Wildberries · Ozon · Яндекс Маркет</span>
        </div>
      </div>
    </footer>
  );
}
