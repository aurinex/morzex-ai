import { useEffect, useState } from "react";
import { motion } from "motion/react";
import { ChevronDown, Send } from "lucide-react";
import { toast } from "sonner";
import { api, type FaqItem } from "@/lib/api";
import { GlowButton, SectionHeading } from "@/components/ui";
import { cn } from "@/lib/cn";

function Faq() {
  const [items, setItems] = useState<FaqItem[]>([]);
  const [open, setOpen] = useState<number | null>(0);

  useEffect(() => {
    api.faq().then((r) => setItems(r.items)).catch(() => {});
  }, []);

  return (
    <section id="faq" className="py-[var(--section-y)]">
      <div className="container-x grid gap-10 lg:grid-cols-[0.9fr_1.1fr]">
        <SectionHeading eyebrow="Вопросы" title={<>Честные ответы<br />без маркетинга</>} lead="Если чего-то не хватает — спросите, ответим в чате." />
        <div className="divide-y divide-border rounded-[var(--radius-lg)] border border-border bg-surface">
          {items.map((it, i) => (
            <div key={it.q}>
              <button
                onClick={() => setOpen(open === i ? null : i)}
                className="flex w-full items-center justify-between gap-4 px-5 py-4 text-left"
              >
                <span className="text-sm font-semibold">{it.q}</span>
                <ChevronDown className={cn("size-4 shrink-0 text-fg-subtle transition-transform", open === i && "rotate-180 text-accent")} />
              </button>
              <motion.div
                initial={false}
                animate={{ height: open === i ? "auto" : 0, opacity: open === i ? 1 : 0 }}
                className="overflow-hidden"
              >
                <p className="px-5 pb-5 text-sm text-fg-muted">{it.a}</p>
              </motion.div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

function Contact() {
  const [name, setName] = useState("");
  const [contact, setContact] = useState("");
  const [shop, setShop] = useState("");
  const [busy, setBusy] = useState(false);

  const send = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || contact.trim().length < 3) {
      toast.error("Заполните имя и контакт");
      return;
    }
    setBusy(true);
    try {
      await api.lead({ name, contact, shop });
      toast.success("Заявка улетела", { description: "Ответим в течение рабочего дня" });
      setName(""); setContact(""); setShop("");
    } catch {
      toast.error("Не удалось отправить — попробуйте ещё раз");
    } finally {
      setBusy(false);
    }
  };

  return (
    <section id="contact" className="relative overflow-hidden py-[var(--section-y)]">
      <div className="beams" aria-hidden />
      <div className="container-x relative">
        <div className="glow-ring rounded-[var(--radius-xl)] border border-border bg-surface p-8 shadow-[var(--shadow-lg)] sm:p-12">
          <div className="grid gap-10 lg:grid-cols-[1.1fr_0.9fr]">
            <div>
              <span className="eyebrow">Первый шаг</span>
              <h2 className="display-lg mt-3">Соберём карточку<br />для вашего товара</h2>
              <p className="mt-4 max-w-md text-fg-muted">Пришлите ссылку на магазин или одно фото — вернёмся с готовым комплектом и цифрами по CTR.</p>
              <div className="mt-6 flex flex-wrap gap-2 text-xs text-fg-subtle">
                <span className="chip">без предоплаты</span>
                <span className="chip">первая карточка бесплатно</span>
                <span className="chip">ответ в тот же день</span>
              </div>
            </div>

            <form onSubmit={send} className="space-y-3">
              <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Имя" className="w-full rounded-[var(--radius-sm)] border border-border bg-surface-2 px-3 py-2.5 text-sm outline-none focus:border-accent-line" />
              <input value={contact} onChange={(e) => setContact(e.target.value)} placeholder="Telegram или телефон" className="w-full rounded-[var(--radius-sm)] border border-border bg-surface-2 px-3 py-2.5 text-sm outline-none focus:border-accent-line" />
              <input value={shop} onChange={(e) => setShop(e.target.value)} placeholder="Ссылка на магазин (необязательно)" className="w-full rounded-[var(--radius-sm)] border border-border bg-surface-2 px-3 py-2.5 text-sm outline-none focus:border-accent-line" />
              <GlowButton type="submit" disabled={busy} className="w-full">
                {busy ? "Отправляем…" : <><Send className="size-4" /> Отправить заявку</>}
              </GlowButton>
              <p className="text-[11px] text-fg-subtle">Нажимая, вы соглашаетесь на обработку контактных данных для ответа на заявку.</p>
            </form>
          </div>
        </div>
      </div>
    </section>
  );
}

export function Footer() {
  return (
    <>
      <Faq />
      <Contact />
      <footer className="border-t border-border py-8">
        <div className="container-x flex flex-col items-center justify-between gap-4 text-xs text-fg-subtle sm:flex-row">
          <p className="font-display tracking-[0.18em] uppercase">Vitrina · ИИ-карточки для маркетплейсов</p>
          <p>Цены и условия — не публичная оферта. C2PA: изображения помечены как сгенерированные.</p>
        </div>
      </footer>
    </>
  );
}
