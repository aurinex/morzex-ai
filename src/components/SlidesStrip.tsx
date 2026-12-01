import { IconArrowRight } from "@tabler/icons-react";

const SLIDES = [
  { src: "/img/bag_1.webp", tag: "обложка" },
  { src: "/img/bag_2.webp", tag: "преимущества" },
  { src: "/img/bag_3.webp", tag: "детали" },
];

export function SlidesStrip() {
  return (
    <section className="section-y-tight bg-bg-deep">
      <div className="container-x">
        <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <span className="sticker">из одного фото</span>
          <h2 className="display-md mt-3 text-fg">Три слайда</h2>
        </div>
        <a href="#demo" className="btn btn-lime btn-sm">Попробовать <IconArrowRight size={15} stroke={2} /></a>
      </div>

      <div className="mt-5 grid grid-cols-3 gap-2.5 sm:gap-3">
        {SLIDES.map((s, i) => (
          <figure key={s.src} className="overflow-hidden rounded-md border-2 border-edge bg-surface shadow-sm transition-transform duration-200 ease-out hover:-translate-y-1">
            <img src={s.src} alt={s.tag} loading="lazy" className="aspect-[3/4.5] w-full object-cover" />
            <figcaption className="border-t-2 border-ink bg-accent-2 px-2 py-1.5 font-mono text-[0.75rem] font-bold uppercase tracking-[0.1em] text-ink">
              {String(i + 1).padStart(2, "0")} · {s.tag}
            </figcaption>
          </figure>
        ))}
      </div>
      </div>
    </section>
  );
}