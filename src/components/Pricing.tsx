import { useEffect, useState } from "react";
import { useCta } from "@/lib/useCta";
import { IconCheck } from "@tabler/icons-react";
import { api, money, type Plan } from "@/lib/api";
import { CtaLink } from "@/components/CtaLink";

export function Pricing() {
  const { pricing } = useCta();
  const [plans, setPlans] = useState<Plan[]>([]);
  useEffect(() => { api.plans().then((r) => setPlans(r.items)).catch(() => {}); }, []);

  return (
    <section id="pricing" style={{ paddingBlock: "var(--section-y)" }}>
      <div className="container-x">
        <div className="max-w-[52ch]">
          <span className="sticker">тарифы</span>
          <h2 className="display-md mt-3 text-fg">Платите за результат</h2>
        </div>

        <div className="mt-10 grid items-stretch gap-4 lg:grid-cols-3">
          {plans.map((p) => (
            <div key={p.code}
              className={`flex h-full flex-col rounded-lg border-2 border-ink p-6 shadow-[6px_6px_0_var(--ink)] ${p.highlight ? "bg-accent-soft" : "bg-surface"}`}>
              <div className="flex items-center justify-between">
                <h3 className="font-display text-[1.0625rem] text-fg">{p.name}</h3>
                {p.highlight && <span className="sticker rotate-2">выбирают чаще</span>}
              </div>
              <p className="mt-2 text-[0.875rem] text-fg/75">{p.tagline}</p>

              <p className="mt-5 flex items-baseline gap-1.5">
                <span className="font-display text-[2.0rem] leading-none text-fg">{money(p.price)}</span>
                <span className="text-[0.8125rem] text-fg-subtle">{p.unit}</span>
              </p>

              <ul className="mt-6 mb-7 space-y-3 text-[0.9062rem] text-fg/85">
                {p.features.map((f) => (
                  <li key={f} className="flex gap-2">
                    <IconCheck size={18} stroke={2.6} className="mt-0.5 shrink-0 text-accent" />
                    <span>{f}</span>
                  </li>
                ))}
              </ul>

              <CtaLink href={pricing} className={`btn mt-auto w-full ${p.highlight ? "btn-primary" : "btn-ghost"}`}>{p.cta}</CtaLink>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}