import { useEffect, useState } from "react";
import { IconArrowRight, IconCheck } from "@tabler/icons-react";

const DECK = [
  { src: "/img/s01.webp", alt: "Сумка кожаная" },
  { src: "/img/s02.webp", alt: "Кресло велюр" },
  { src: "/img/s03.webp", alt: "Парфюм" },
  { src: "/img/s05.webp", alt: "Рюкзак городской" },
];

export function Hero() {
  const [i, setI] = useState(0);
  const [hover, setHover] = useState(false);

  useEffect(() => {
    if (hover) return;
    const t = setInterval(() => setI((v) => (v + 1) % DECK.length), 3800);
    return () => clearInterval(t);
  }, [hover]);

  const slots = (idx: number) => {
    const rel = (idx - i + DECK.length) % DECK.length;
    if (rel === 0) return { x: 0, y: 0, r: 0, s: 1, z: 30, o: 1 };
    if (rel === 1) return { x: hover ? 78 : 42, y: hover ? 4 : 10, r: hover ? 8 : 6, s: 0.97, z: 20, o: 1 };
    if (rel === 2) return { x: hover ? -78 : -42, y: hover ? 12 : 20, r: hover ? -8 : -6, s: 0.94, z: 10, o: 1 };
    return { x: 0, y: 0, r: 0, s: 0.86, z: 0, o: 0 };
  };

  return (
    <section id="top" className="relative overflow-hidden">
      <span className="blob -left-24 top-10 size-[320px] bg-accent opacity-40" />
      <span className="blob right-0 top-40 size-[260px] bg-accent-5 opacity-40" />
      <span className="blob left-1/3 bottom-0 size-[220px] bg-accent-3 opacity-30" />
      <div className="container-x relative grid gap-10 pt-10 pb-14 lg:grid-cols-[1.08fr_0.92fr] lg:items-center lg:gap-14 lg:pt-16 lg:pb-20">
        <div>
          <p className="eyebrow text-fg-muted">Карточки товара для Wildberries и Ozon</p>
          <h1 className="display-xl mt-5 text-fg">
            Карточка,<br />которую<br /><span className="text-hl">хочется открыть</span>
          </h1>
          <p className="mt-6 max-w-[44ch] text-[16.5px] leading-relaxed text-fg-muted">
            Загрузите фото товара и получите комплект из шести изображений:
            обложка, сцена, инфографика, детали. Дизайнер и фотостудия не нужны.
          </p>
          <div className="mt-7 flex flex-wrap items-center gap-3">
            <a href="#cta" className="btn btn-primary">Создать карточку <IconArrowRight size={17} stroke={1.8} /></a>
            <a href="#styles" className="btn btn-ghost">Посмотреть стили</a>
          </div>
          <ul className="mt-8 flex flex-wrap items-center gap-x-5 gap-y-2 text-[13.5px] text-fg-muted">
            {["3 бесплатные генерации", "Комплект из 6 изображений", "Формат 3:4"].map((t, k) => (
              <li key={t} className="flex items-center gap-2">
                {k > 0 && <span className="mr-1 hidden size-1 rounded-full bg-fg-subtle sm:block" />}
                <IconCheck size={15} stroke={2} className="text-accent-strong" /> {t}
              </li>
            ))}
          </ul>
        </div>

        <div
          className="mx-auto w-full max-w-[400px]"
          onMouseEnter={() => setHover(true)}
          onMouseLeave={() => setHover(false)}
        >
          <div className="relative h-[300px] sm:h-[340px] lg:h-[410px]">
            {DECK.map((c, idx) => {
              const p = slots(idx);
              return (
                <figure
                  key={c.src}
                  className="absolute left-1/2 top-1/2 w-[190px] origin-center overflow-hidden rounded-md border border-border bg-surface shadow-[0_18px_40px_-24px_rgba(0,0,0,.75)] transition-all duration-700 ease-out sm:w-[230px] lg:w-[250px]"
                  style={{
                    transform: `translate(calc(-50% + ${p.x}px), calc(-50% + ${p.y}px)) rotate(${p.r}deg) scale(${p.s})`,
                    zIndex: p.z,
                    opacity: p.o,
                    transitionTimingFunction: "cubic-bezier(.22,.61,.36,1)",
                  }}
                >
                  <img src={c.src} alt={c.alt} className="aspect-[3/4.5] w-full object-cover" loading={idx === i ? "eager" : "lazy"} />
                </figure>
              );
            })}
          </div>

          <div className="mx-auto mt-4 flex max-w-[300px] items-center justify-between gap-3">
            <p className="whitespace-nowrap font-mono text-[10.5px] uppercase tracking-[0.12em] text-fg-muted">
              Комплект: 6 изображений · 40 секунд
            </p>
            <div className="flex gap-1.5">
              {DECK.map((c, idx) => (
                <button
                  key={c.src}
                  onClick={() => setI(idx)}
                  aria-label={`Пример ${idx + 1}`}
                  className={`h-1.5 rounded-full transition-all ${idx === i ? "w-6 bg-accent" : "w-1.5 bg-border-strong hover:bg-fg-subtle"}`}
                />
              ))}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}