import { useEffect, useState } from "react";
import { useCta } from "@/lib/useCta";
import { IconArrowRight } from "@tabler/icons-react";
import { CtaLink } from "@/components/CtaLink";

const DECK = [
  { src: "/img/s01.webp", alt: "Сумка кожаная" },
  { src: "/img/s02.webp", alt: "Кресло велюр" },
  { src: "/img/s03.webp", alt: "Парфюм" },
  { src: "/img/s05.webp", alt: "Рюкзак городской" },
];

export function Hero() {
  const { createCard } = useCta();
  const [i, setI] = useState(0);
  const [hover, setHover] = useState(false);

  useEffect(() => {
    if (hover) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const t = setInterval(() => setI((v) => (v + 1) % DECK.length), 3800);
    return () => clearInterval(t);
  }, [hover]);

  const slots = (idx: number) => {
    const rel = (idx - i + DECK.length) % DECK.length;
    if (rel === 0) return { x: 0, y: 0, r: 0, s: 1, z: 30, o: 1 };
    if (rel === 1) return { x: hover ? 132 : 84, y: hover ? 4 : 12, r: hover ? 8 : 7, s: 0.96, z: 20, o: 1 };
    if (rel === 2) return { x: hover ? -132 : -84, y: hover ? 14 : 24, r: hover ? -8 : -7, s: 0.92, z: 10, o: 1 };
    return { x: 0, y: 0, r: 0, s: 0.86, z: 0, o: 0 };
  };

  return (
    <section id="top" className="relative overflow-hidden">
      <span className="blob -left-24 top-10 size-[20.0rem] bg-accent opacity-40 animate-[drift_14s_ease-in-out_infinite]" />
      <span className="blob right-0 top-40 size-[16.25rem] bg-accent-5 opacity-40 animate-[drift_18s_ease-in-out_infinite_reverse]" />
      <span className="blob left-1/3 bottom-0 size-[13.75rem] bg-accent-3 opacity-30 animate-[drift_22s_ease-in-out_infinite]" />
      <div className="container-x relative grid gap-10 pt-8 pb-[var(--section-y)] lg:grid-cols-[1.08fr_0.92fr] lg:items-center lg:gap-14 lg:pt-12">
        <div>
          <h1 className="display-xl text-fg">
            Карточка,<br />которую<br /><span className="text-hl">хочется открыть</span>
          </h1>
          <p className="lead-hero mt-5">
            Комплект из шести карточек для&nbsp;Wildberries и&nbsp;Ozon — из&nbsp;одного фото.
          </p>
          <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center">
            <CtaLink href={createCard} className="btn btn-primary">Создать карточку <IconArrowRight size={17} stroke={1.8} /></CtaLink>
            <a href="#styles" className="btn btn-ghost">Посмотреть стили</a>
          </div>
          <div className="mt-6 flex flex-wrap gap-2">
            {[
              { t: "без карты и подписки", cls: "" },
              { t: "3 карточки бесплатно", cls: "chip-lime" },
            ].map((b) => (
              <span key={b.t} className={`chip ${b.cls}`}>{b.t}</span>
            ))}
          </div>
        </div>

        <div
          className="mx-auto w-full max-w-[25.0rem]"
          onMouseEnter={() => setHover(true)}
          onMouseLeave={() => setHover(false)}
        >
          <div className="relative h-[18.75rem] sm:h-[21.25rem] lg:h-[25.625rem]">
            {DECK.map((c, idx) => {
              const p = slots(idx);
              return (
                <figure
                  key={c.src}
                  className="absolute left-1/2 top-1/2 w-[11.875rem] origin-center overflow-hidden rounded-md border-2 border-edge bg-surface shadow-md transition-[transform,opacity] duration-[420ms] ease-out sm:w-[14.375rem] lg:w-[15.625rem]"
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

          <div className="mx-auto flex flex-col items-center gap-1">
            <div className="flex flex-wrap justify-center gap-2">
              {["Wildberries", "Ozon", "Яндекс Маркет"].map((t, idx) => (
                <span key={t} className={`chip ${idx === 1 ? "chip-lime" : ""}`}>{t}</span>
              ))}
            </div>
            <div className="flex">
              {DECK.map((c, idx) => (
                <button
                  key={c.src}
                  onClick={() => setI(idx)}
                  aria-label={`Пример ${idx + 1}`}
                  aria-current={idx === i ? "true" : undefined}
                  className="group grid h-11 w-11 place-items-center rounded-full"
                >
                  <span className={`block h-1.5 rounded-full transition-all ${idx === i ? "w-6 bg-accent" : "w-1.5 bg-border-strong group-hover:bg-fg-subtle"}`} />
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}