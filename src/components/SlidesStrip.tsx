import { IconArrowRight } from "@tabler/icons-react";

const SLIDES = [
  { src: "/img/bag_1.webp", tag: "обложка" },
  { src: "/img/bag_2.webp", tag: "преимущества" },
  { src: "/img/bag_3.webp", tag: "детали" },
];

export function SlidesStrip() {
  return (
    <section className="bg-bg-deep" style={{ paddingBlock: "clamp(28px, 3vw, 52px)" }}>
      <div className="container-x">
        <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <span className="sticker">из одного фото</span>
          <h2 className="display-md text-fg">Три слайда</h2>
        </div>
        <a href="#demo" className="btn btn-sm !bg-accent-2 !text-ink hover:!brightness-95">Попробовать <IconArrowRight size={15} stroke={2} /></a>
      </div>

      <div className="mt-4 grid grid-cols-3 gap-2.5 sm:gap-3">
        {SLIDES.map((s, i) => (
          <figure key={s.src} className={`overflow-hidden rounded-md border-2 border-ink bg-surface shadow-[4px_4px_0_var(--ink)] transition-transform duration-300 hover:-translate-y-1`}>
            <img src={s.src} alt={s.tag} loading="lazy" className="aspect-[3/4.5] w-full object-cover" />
            <figcaption className="border-t-2 border-ink bg-accent-2 px-2 py-1 font-mono text-[0.5938rem] font-bold uppercase tracking-[0.12em] text-ink">
              {String(i + 1).padStart(2, "0")} · {s.tag}
            </figcaption>
          </figure>
        ))}
      </div>
      </div>
    </section>
  );
}