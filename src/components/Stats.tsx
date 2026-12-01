import { IconPalette, IconStack2, IconClockBolt, IconGift } from "@tabler/icons-react";
import { CountUp } from "@/components/CountUp";
import { Reveal } from "@/components/Reveal";

const ITEMS = [
  { to: 48, suffix: "", label: "стилей на выбор", icon: IconPalette, tone: "bg-accent-2 text-ink" },
  { to: 6, suffix: "", label: "изображений на карточку", icon: IconStack2, tone: "bg-accent text-white" },
  { to: 40, suffix: " с", label: "на комплект", icon: IconClockBolt, tone: "bg-surface-2 text-fg" },
  { to: 0, suffix: " ₽", label: "первые три карточки", icon: IconGift, tone: "bg-surface-2 text-fg" },
];

export function Stats() {
  return (
    <section className="bg-bg-deep" style={{ paddingBlock: "clamp(40px, 5vw, 72px)" }}>
      <div className="container-x">
        <p className="eyebrow mb-4">Коротко</p>
      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        {ITEMS.map((it, i) => (
          <Reveal key={it.label} delay={i * 70}>
            <div className={`card-surface flex h-full flex-col justify-between p-5 transition-transform duration-200 hover:-translate-y-1.5 ${i % 2 ? "rotate-1" : ""}`}>
              <span className={`self-start rounded-md border-2 border-ink p-1.5 ${it.tone}`}>
                <it.icon size={16} stroke={2.2} />
              </span>
              <p className={`mt-6 font-display text-[clamp(2rem,4vw,2.9rem)] leading-none ${i < 2 ? "text-accent-2" : "text-fg"}`}>
                <CountUp to={it.to} suffix={it.suffix} />
              </p>
              <p className="mt-2 text-[0.8438rem] text-fg/75">{it.label}</p>
            </div>
          </Reveal>
        ))}
      </div>
      </div>
    </section>
  );
}