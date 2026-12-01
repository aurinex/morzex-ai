import { useEffect, useState } from "react";
import { IconPlus } from "@tabler/icons-react";
import { api, type FaqItem } from "@/lib/api";

export function Faq() {
  const [items, setItems] = useState<FaqItem[]>([]);
  const [open, setOpen] = useState<number | null>(0);
  useEffect(() => { api.faq().then((r) => setItems(r.items)).catch(() => {}); }, []);

  return (
    <section id="faq" className="bg-bg-deep" style={{ paddingBlock: "var(--section-y)" }}>
      <div className="container-x">
      <div className="grid gap-10 lg:grid-cols-[0.75fr_1.25fr] lg:gap-16">
        <div>
          <span className="sticker">вопросы</span>
          <h2 className="display-md mt-3 text-fg">Коротко о главном</h2>
        </div>
        <div className="divide-y divide-border border-y border-border">
          {items.map((it, i) => (
            <div key={it.order}>
              <button onClick={() => setOpen(open === i ? null : i)}
                className="flex w-full items-start justify-between gap-4 py-4 text-left cursor-pointer transition-all">
                <span className="text-[0.9688rem] text-fg">{it.q}</span>
                <IconPlus size={18} stroke={1.6}
                  className={`mt-0.5 shrink-0 text-fg-subtle transition-transform ${open === i ? "rotate-45" : ""}`} />
              </button>
              {open === i && <p className="max-w-[62ch] pb-5 text-[0.9062rem] text-fg-muted">{it.a}</p>}
            </div>
          ))}
        </div>
      </div>
      </div>
    </section>
  );
}