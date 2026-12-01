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
    <footer id="cta" className="border-t-2 border-border bg-bg-deep">
      <div className="container-x grid gap-10 py-[var(--section-y)] lg:grid-cols-[1.1fr_0.9fr] lg:gap-16">
        <div>
          <h2 className="display-lg max-w-[24ch] text-fg">Сделайте первую карточку бесплатно</h2>
          <p className="mt-4 max-w-[42ch] text-[1rem] text-fg-muted">
            Оставьте контакт — откроем доступ и покажем, как собрать комплект из шести слайдов под ваш товар.
          </p>

          <form onSubmit={send} className="mt-7 max-w-[27.5rem] space-y-3">
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="block">
                <span className="field-label">Имя</span>
                <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Как к вам обращаться"
                  className="field" />
              </label>
              <label className="block">
                <span className="field-label">Телефон или @telegram</span>
                <input value={contact} onChange={(e) => setContact(e.target.value)} placeholder="+7 … или @ник"
                  className="field" />
              </label>
            </div>
            <button disabled={busy} className="btn btn-primary w-full">{busy ? "Отправка…" : "Отправить"}</button>
            <p className="text-[0.75rem] leading-relaxed text-fg-subtle">
              Отправляя форму, вы соглашаетесь на обработку персональных данных согласно{" "}
              <a href="/privacy" className="underline underline-offset-2 hover:text-fg">политике конфиденциальности</a>.
            </p>
          </form>

          <p className="mt-3 text-[0.75rem] text-fg-subtle">
            Изображения генерируются ИИ и содержат метку C2PA. Не публикуйте превью с водяным знаком.
          </p>
        </div>

        <div className="grid grid-cols-2 gap-8 text-[0.875rem] lg:justify-items-end">
          <div>
            <p className="font-mono text-[0.75rem] uppercase tracking-[0.16em] text-fg-subtle">Продукт</p>
            <ul className="mt-2 space-y-0 text-fg-muted">
              <li><a href="#styles" className="inline-flex min-h-[44px] items-center hover:text-fg">Стили</a></li>
              <li><a href="#cards" className="inline-flex min-h-[44px] items-center hover:text-fg">Примеры</a></li>
              <li><a href="#pricing" className="inline-flex min-h-[44px] items-center hover:text-fg">Тарифы</a></li>
              <li><a href="#faq" className="inline-flex min-h-[44px] items-center hover:text-fg">Вопросы</a></li>
            </ul>
          </div>
          <div>
            <p className="font-mono text-[0.75rem] uppercase tracking-[0.16em] text-fg-subtle">Компания</p>
            <ul className="mt-2 space-y-0 text-fg-muted">
              <li><a href="#cta" className="inline-flex min-h-[44px] items-center hover:text-fg">Связаться</a></li>
              <li><a href="/admin" className="inline-flex min-h-[44px] items-center hover:text-fg">Админка</a></li>
              <li><span className="inline-flex min-h-[44px] items-center text-fg-subtle">Оферта</span></li>
            </ul>
          </div>
        </div>
      </div>

      <div className="border-t-2 border-border">
        <div className="container-x flex flex-wrap items-center justify-between gap-3 py-5 text-[0.75rem] text-fg-subtle">
          <span>© {new Date().getFullYear()} morzex</span>
          <span className="font-mono">Wildberries · Ozon · Яндекс Маркет</span>
        </div>
      </div>
    </footer>
  );
}
