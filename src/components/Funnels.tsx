import { useEffect, useRef, useState } from "react";
import { motion, useScroll, useTransform } from "motion/react";
import { ArrowRight, Image, Layers, ShieldCheck, Wand2 } from "lucide-react";
import { GlowButton, GlowOrb } from "@/components/ui";

const STEPS = [
  { n: "01", icon: Image, title: "Фото на белом", text: "Загрузите снимок товара с любого фона — сервис сам вырезает объект и выравнивает его по сетке карточки.", metric: "1 фото → 5 слайдов" },
  { n: "02", icon: Wand2, title: "Сцена и свет", text: "Модель подбирает окружение под категорию: дуб и утренний свет для обуви, мрамор для косметики, интерьер для мебели.", metric: "12 готовых сцен" },
  { n: "03", icon: Layers, title: "Слайды и тексты", text: "Заголовок, преимущества и плашки собираются шаблонным слоем — единый шрифт и сетка на всём комплекте.", metric: "3 формата на выходе" },
  { n: "04", icon: ShieldCheck, title: "Проверка и выгрузка", text: "Сервис проверяет формат, разрешение, запрещённые элементы и объём текста на обложке. Дальше — ZIP или прямая загрузка.", metric: "модерация пройдена" },
];

export function Funnels() {
  const sectionRef = useRef<HTMLDivElement>(null);
  const trackRef = useRef<HTMLDivElement>(null);
  const [distance, setDistance] = useState(0);

  const { scrollYProgress } = useScroll({ target: sectionRef, offset: ["start start", "end end"] });
  const x = useTransform(scrollYProgress, [0, 1], [0, -distance]);
  const progress = useTransform(scrollYProgress, [0, 1], ["0%", "100%"]);

  useEffect(() => {
    const measure = () => {
      const el = trackRef.current;
      if (!el) return;
      setDistance(Math.max(0, el.scrollWidth - window.innerWidth + 32));
    };
    measure();
    window.addEventListener("resize", measure);
    const t = setTimeout(measure, 400);
    return () => { window.removeEventListener("resize", measure); clearTimeout(t); };
  }, []);

  return (
    <>
    <section id="funnels" ref={sectionRef} className="relative hidden md:block" style={{ height: "340vh" }}>
      <div className="sticky top-0 flex h-screen flex-col justify-center overflow-hidden">
        <GlowOrb className="left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2" size={720} opacity={0.16} />

        <div className="container-x relative">
          <div className="flex items-end justify-between gap-6">
            <div>
              <span className="eyebrow">Фотоворонка</span>
              <h2 className="display-lg mt-3 max-w-xl">Путь от фото<br />до готовой карточки</h2>
            </div>
            <p className="hidden max-w-xs text-sm text-fg-subtle lg:block">
              Скролл превращается в горизонтальное движение — листайте, чтобы пройти все четыре шага.
            </p>
          </div>
          <div className="mt-8 h-[0.125rem] w-full overflow-hidden rounded-full bg-border">
            <motion.div style={{ width: progress }} className="h-full bg-accent" />
          </div>
        </div>

        <motion.div ref={trackRef} style={{ x }} className="mt-8 flex gap-5 pl-[max(16px,calc((100vw-1240px)/2+clamp(16px,4vw,40px)))] pr-10">
          {STEPS.map((s) => (
            <div key={s.n} className="w-[78vw] max-w-[35.0rem] shrink-0">
              <div className="glow-ring h-full rounded-[var(--radius-xl)] border border-border bg-surface p-8 shadow-[var(--shadow-lg)]">
                <div className="flex items-start justify-between">
                  <span className="font-display text-6xl leading-none text-accent/25">{s.n}</span>
                  <s.icon className="size-7 text-accent" />
                </div>
                <h3 className="mt-5 display-md">{s.title}</h3>
                <p className="mt-3 max-w-md text-fg-muted">{s.text}</p>
                <div className="mt-7 inline-flex items-center gap-2 rounded-full border border-accent-line bg-accent-soft px-3 py-1.5 font-mono text-[0.6875rem] tracking-wider text-accent">
                  {s.metric}
                </div>
              </div>
            </div>
          ))}
          <div className="flex w-[70vw] max-w-[30.0rem] shrink-0 items-center">
            <div className="w-full rounded-[var(--radius-xl)] border border-dashed border-border-strong bg-surface/40 p-9 text-center">
              <p className="display-md">Готово</p>
              <p className="mt-3 text-fg-muted">Комплект лежит в ZIP, а обложки уже можно тестировать на CTR.</p>
              <GlowButton href="#demo" className="mt-6">Собрать свою <ArrowRight className="size-4" /></GlowButton>
            </div>
          </div>
        </motion.div>
      </div>
    </section>

    {/* мобильная версия: вертикальный степпер вместо горизонтального скролла */}
    <section className="container-x py-[var(--section-y)] md:hidden">
      <span className="eyebrow">Фотоворонка</span>
      <h2 className="display-lg mt-3">Путь от фото<br />до готовой карточки</h2>
      <div className="mt-8 space-y-3">
        {STEPS.map((s) => (
          <div key={s.n} className="rounded-[var(--radius-lg)] border border-border bg-surface p-5 shadow-[var(--shadow-md)]">
            <div className="flex items-center justify-between">
              <span className="font-display text-4xl leading-none text-accent/25">{s.n}</span>
              <s.icon className="size-6 text-accent" />
            </div>
            <h3 className="mt-3 font-display text-xl uppercase tracking-wide">{s.title}</h3>
            <p className="mt-2 text-sm text-fg-muted">{s.text}</p>
            <span className="mt-4 inline-flex rounded-full border border-accent-line bg-accent-soft px-3 py-1 font-mono text-[0.625rem] tracking-wider text-accent">{s.metric}</span>
          </div>
        ))}
      </div>
    </section>
    </>
  );
}