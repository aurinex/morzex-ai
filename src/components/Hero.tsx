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
      <div className="container-x relative grid gap-10 pt-10 pb-14 lg:grid-cols-[1.08fr_0.92fr] lg:items-center lg:gap-14 lg:pt-16 lg:pb-20">
        <div>
          <h1 className="display-xl text-fg">
            Карточка,<br />которую<br /><span className="text-hl">хочется открыть</span>
          </h1>
          {/* <p className="lead-hero mt-5">
            Для селлеров Wildberries и Ozon — комплект карточек из одного фото за ~40 секунд.
          </p> */}
          <div className="mt-6 flex flex-wrap items-center gap-3">
            <CtaLink href={createCard} className="btn btn-primary">Создать карточку <IconArrowRight size={17} stroke={1.8} /></CtaLink>
            <a href="#styles" className="btn btn-ghost">Посмотреть стили</a>
          </div>
          <div className="mt-6 flex flex-wrap gap-2.5">
            {[
              { t: "без карты и подписки", cls: "bg-surface text-fg" },
              { t: "3 карточки бесплатно", cls: "bg-accent-2 text-ink" },
            ].map((b) => (
              <span key={b.t} className={`inline-flex items-center gap-2 rounded-md border-2 border-ink px-3 py-1.5 font-mono text-[0.6875rem] font-bold uppercase tracking-[0.1em] shadow-[3px_3px_0_var(--ink)] transition-transform hover:-translate-y-0.5 ${b.cls}`}>
                <span className="grid size-4 place-items-center rounded-full bg-ink/10 text-[0.625rem]">✦</span>
                {b.t}
              </span>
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
                  className="absolute left-1/2 top-1/2 w-[11.875rem] origin-center overflow-hidden rounded-md border border-border bg-surface shadow-[0_18px_40px_-24px_rgba(0,0,0,.75)] transition-all duration-700 ease-out sm:w-[14.375rem] lg:w-[15.625rem]"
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

          <div className="mx-auto flex flex-col items-center gap-0.5">
            <div className="flex flex-wrap gap-2.5">
            {[
              { t: "WildBerries", cls: "bg-surface text-fg" },
              { t: "OZON", cls: "bg-accent-2 text-ink" },
            ].map((b) => (
              <span key={b.t} className={`inline-flex items-center gap-2 rounded-md border-2 border-ink px-3 py-1.5 font-mono text-[0.6875rem] font-bold uppercase tracking-[0.1em] shadow-[3px_3px_0_var(--ink)] transition-transform hover:-translate-y-0.5 ${b.cls}`}>
                <span className="grid size-4 place-items-center rounded-full bg-ink/10 text-[0.625rem]">✦</span>
                {b.t}
              </span>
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