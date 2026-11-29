import { useEffect, useState } from "react";
import { motion } from "motion/react";
import { Check } from "lucide-react";
import { api, money, type Plan, type StatItem } from "@/lib/api";
import { Counter, GlowButton, Reveal, SectionHeading } from "@/components/ui";
import { cn } from "@/lib/cn";

export function Pricing() {
  const [plans, setPlans] = useState<Plan[]>([]);
  const [stats, setStats] = useState<StatItem[]>([]);

  useEffect(() => {
    api.plans().then((r) => setPlans(r.items)).catch(() => {});
    api.stats().then((r) => setStats(r.items ?? [])).catch(() => {});
  }, []);

  return (
    <section id="pricing" className="relative py-[var(--section-y)]">
      <div className="container-x">
        <div className="grid gap-4 rounded-[var(--radius-xl)] border border-border bg-surface p-6 sm:grid-cols-2 lg:grid-cols-4">
          {stats.map((s, i) => (
            <Reveal key={s.label} delay={i * 0.06}>
              <div className="px-2">
                <p className="font-display text-3xl sm:text-4xl">
                  <Counter value={s.value} suffix={s.suffix} decimals={Number.isInteger(s.value) ? 0 : 2} />
                </p>
                <p className="mt-1 text-xs text-fg-subtle">{s.label}</p>
              </div>
            </Reveal>
          ))}
        </div>

        <SectionHeading className="mt-16" eyebrow="Тарифы" title={<>Платите за поток,<br />а не за картинки</>} lead="Себестоимость генерации — копейки, поэтому ценность в скорости, комплекте и проверке требований. Никакого pay-to-win." />

        <div className="mt-10 grid items-stretch gap-4 lg:grid-cols-3">
          {plans.map((p, i) => (
            <motion.div
              key={p.code}
              initial={{ opacity: 0, y: 24 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, margin: "-8%" }}
              transition={{ duration: 0.6, delay: i * 0.07 }}
              className={cn("relative flex h-full flex-col rounded-[var(--radius-xl)] border p-7 shadow-[var(--shadow-md)]", p.highlight ? "border-accent-line bg-accent-soft" : "border-border bg-surface")}
            >
              {p.highlight && (
                <span className="absolute -top-3 left-7 rounded-full bg-accent px-3 py-1 font-mono text-[10px] tracking-widest text-accent-fg">
                  ВЫБОР СЕЛЛЕРОВ
                </span>
              )}
              <p className="font-display text-xl uppercase tracking-wide">{p.name}</p>
              <p className="mt-1 text-sm text-fg-muted">{p.tagline}</p>
              <p className="mt-6 font-display text-4xl">{money(p.price)}</p>
              <p className="text-xs text-fg-subtle">{p.unit}</p>

              <ul className="mt-6 mb-7 space-y-2.5 text-sm">
                {p.features.map((f) => (
                  <li key={f} className="flex items-start gap-2 text-fg-muted">
                    <Check className="mt-0.5 size-4 shrink-0 text-accent" /> {f}
                  </li>
                ))}
              </ul>

              <GlowButton href="#contact" variant={p.highlight ? "primary" : "ghost"} className="mt-auto w-full">
                {p.cta}
              </GlowButton>
            </motion.div>
          ))}
        </div>
      </div>
    </section>
  );
}