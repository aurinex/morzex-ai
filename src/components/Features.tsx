import { useRef, useState } from "react";
import { motion } from "motion/react";
import { Boxes, Gauge, ScanLine, Sparkles } from "lucide-react";
import { SectionHeading, TiltCard } from "@/components/ui";

const ITEMS = [
  {
    icon: ScanLine,
    title: "Товар остаётся товаром",
    text: "Режим редактирования, а не генерации с нуля: силуэт, цвет, фурнитура и текст на упаковке переносятся с вашего фото. Проверено на обуви и косметике — совпадение 10/10.",
    span: "lg:col-span-3",
  },
  {
    icon: Gauge,
    title: "2 минуты на комплект",
    text: "Пять слайдов и три формата собираются в очереди. Прогресс виден по этапам — сцена, слайды, проверка.",
    span: "lg:col-span-3",
  },
  {
    icon: Boxes,
    title: "Типографика шаблоном",
    text: "Плашки и тексты — векторный слой, а не «нарисованные» моделью. Один шрифт и одна сетка на всём комплекте.",
    span: "lg:col-span-2",
  },
  {
    icon: Sparkles,
    title: "0,38 ₽ за картинку",
    text: "Себестоимость генерации измерена на реальном счёте, а не взята из прайса. Поэтому тарифы держатся на подписке, а не на цене за штуку.",
    span: "lg:col-span-2",
  },
  {
    icon: ScanLine,
    title: "Проверка требований",
    text: "Формат, разрешение, запрещённые элементы и объём текста на обложке — до выгрузки, а не после блокировки карточки.",
    span: "lg:col-span-2",
  },
];

function BeforeAfter() {
  const [pos, setPos] = useState(52);
  const ref = useRef<HTMLDivElement>(null);

  const move = (clientX: number) => {
    const el = ref.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    setPos(Math.min(96, Math.max(4, ((clientX - r.left) / r.width) * 100)));
  };

  return (
    <div
      ref={ref}
      className="relative aspect-[4/3] w-full cursor-ew-resize overflow-hidden rounded-[var(--radius-lg)] border border-border select-none"
      onPointerMove={(e) => e.buttons === 1 && move(e.clientX)}
      onPointerDown={(e) => move(e.clientX)}
    >
      <img src="/img/before.webp" alt="Фото на белом фоне" className="absolute inset-0 size-full object-cover" />
      <div className="absolute inset-0 overflow-hidden" style={{ width: `${pos}%` }}>
        <img src="/img/after.webp" alt="Готовая сцена" className="size-full object-cover" style={{ width: `${100 / (pos / 100)}%`, maxWidth: "none" }} />
      </div>
      <div className="absolute inset-y-0 z-10 w-px bg-accent" style={{ left: `${pos}%` }}>
        <span className="absolute top-1/2 left-1/2 grid size-9 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full bg-accent text-accent-fg shadow-[var(--shadow-accent)]">
          ↔
        </span>
      </div>
      <span className="absolute left-3 top-3 rounded-full bg-black/55 px-2 py-1 font-mono text-[0.625rem] tracking-widest text-white backdrop-blur">ДО</span>
      <span className="absolute right-3 top-3 rounded-full bg-accent px-2 py-1 font-mono text-[0.625rem] tracking-widest text-accent-fg">ПОСЛЕ</span>
    </div>
  );
}

export function Features() {
  return (
    <section id="features" className="relative py-[var(--section-y)]">
      <div className="container-x">
        <SectionHeading eyebrow="Возможности" title={<>Что внутри, кроме<br />красивой картинки</>} lead="Сервис закрывает путь целиком: от вырезания объекта до проверки требований площадки." />

        <div className="mt-12 grid gap-4 lg:grid-cols-6">
          {ITEMS.map((it, i) => (
            <motion.div
              key={it.title}
              initial={{ opacity: 0, y: 22 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, margin: "-10%" }}
              transition={{ duration: 0.6, delay: i * 0.05 }}
              className={it.span}
            >
              <TiltCard intensity={5} className="h-full">
                <div className="glow-ring h-full rounded-[var(--radius-lg)] border border-border bg-surface p-6 shadow-[var(--shadow-md)]">
                  <it.icon className="size-6 text-accent" />
                  <h3 className="mt-4 font-display text-lg uppercase tracking-wide">{it.title}</h3>
                  <p className="mt-2 text-sm text-fg-muted">{it.text}</p>
                </div>
              </TiltCard>
            </motion.div>
          ))}

          <motion.div
            initial={{ opacity: 0, y: 22 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, margin: "-10%" }}
            transition={{ duration: 0.6, delay: 0.2 }}
            className="lg:col-span-4"
          >
            <div className="rounded-[var(--radius-lg)] border border-border bg-surface p-4 shadow-[var(--shadow-md)]">
              <BeforeAfter />
              <p className="mt-3 px-2 text-xs text-fg-subtle">Потяните за разделитель: слева — ваше фото, справа — сцена, которую собрал сервис.</p>
            </div>
          </motion.div>
        </div>
      </div>
    </section>
  );
}
