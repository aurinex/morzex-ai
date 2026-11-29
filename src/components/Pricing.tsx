import { useEffect, useState } from "react";
import { IconCheck } from "@tabler/icons-react";
import { api, money, type Plan } from "@/lib/api";

export function Pricing() {
  const [plans, setPlans] = useState<Plan[]>([]);
  useEffect(() => { api.plans().then((r) => setPlans(r.items)).catch(() => {}); }, []);

  return (
    <section id="pricing" className="border-y border-border bg-bg-deep" style={{ paddingBlock: "var(--section-y)" }}>
      <div className="container-x">
        <div className="max-w-[52ch]">
          <p className="eyebrow">Тарифы</p>
          <h2 className="display-lg mt-4 text-fg">Платите за результат</h2>
          <p className="mt-4 max-w-[60ch] text-[15.5px] text-fg-muted">
            Начните бесплатно: три генерации с водяным знаком. Дальше — по мере роста магазина.
            <a href="#cta" className="ml-1 text-accent-strong underline-offset-4 hover:underline">Начать бесплатно →</a>
          </p>
        </div>

        <div className="mt-10 grid items-stretch gap-4 lg:grid-cols-3">
          {plans.map((p) => (
            <div key={p.code}
              className={`flex h-full flex-col rounded-lg border p-6 ${p.highlight ? "border-accent-line bg-surface" : "border-border bg-surface"}`}>
              <div className="flex items-center justify-between">
                <h3 className="font-display text-[17px] text-fg">{p.name}</h3>
                {p.highlight && <span className="chip border-accent-line text-accent-strong">выбирают чаще</span>}
              </div>
              <p className="mt-2 text-[13px] text-fg-muted">{p.tagline}</p>

              <p className="mt-5 flex items-baseline gap-1.5">
                <span className="font-display text-[32px] leading-none text-fg">{money(p.price)}</span>
                <span className="text-[13px] text-fg-subtle">{p.unit}</span>
              </p>

              <ul className="mt-6 mb-7 space-y-2.5 text-[13.5px] text-fg-muted">
                {p.features.map((f) => (
                  <li key={f} className="flex gap-2">
                    <IconCheck size={16} stroke={2} className="mt-0.5 shrink-0 text-accent" />
                    <span>{f}</span>
                  </li>
                ))}
              </ul>

              <a href="#cta" className={`btn mt-auto w-full ${p.highlight ? "btn-primary" : "btn-ghost"}`}>{p.cta}</a>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}