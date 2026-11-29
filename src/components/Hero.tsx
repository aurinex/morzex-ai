import { IconArrowRight, IconCheck } from "@tabler/icons-react";

export function Hero() {
  return (
    <section id="top">
      <div className="container-x grid gap-12 pt-12 pb-14 lg:grid-cols-[1.05fr_0.95fr] lg:items-center lg:gap-16 lg:pt-20 lg:pb-20">
        <div>
          <p className="eyebrow">Карточки товара для Wildberries и Ozon</p>
          <h1 className="display-xl mt-5 text-fg">
            Карточка,<br />которую<br /><span className="text-accent-strong">хочется открыть</span>
          </h1>
          <p className="mt-6 max-w-[46ch] text-[16.5px] leading-relaxed text-fg-muted">
            Загрузите фото товара и получите обложку с галереей из шести слайдов:
            сцена, инфографика, детали. Дизайнер и фотостудия не нужны.
          </p>
          <div className="mt-8 flex flex-wrap items-center gap-3">
            <a href="#cta" className="btn btn-primary">Создать карточку <IconArrowRight size={17} stroke={1.8} /></a>
            <a href="#styles" className="btn btn-ghost">Посмотреть стили</a>
          </div>
          <ul className="mt-10 flex flex-wrap items-center gap-x-5 gap-y-2 text-[13.5px] text-fg-muted">
            {["3 бесплатные генерации", "Комплект из 6 слайдов", "Формат 3:4"].map((t, i) => (
              <li key={t} className="flex items-center gap-2">
                {i > 0 && <span className="mr-1 hidden size-1 rounded-full bg-fg-subtle sm:block" />}
                <IconCheck size={15} stroke={2} className="text-accent-strong" /> {t}
              </li>
            ))}
          </ul>
        </div>

        <div>
          <div className="grid grid-cols-2 gap-3 sm:gap-4">
            <figure className="col-span-2 overflow-hidden rounded-lg border border-border bg-surface">
              <img src="/img/p1.webp" alt="Карточка: кроссовки" className="aspect-[2/3] w-full object-cover" />
            </figure>
            <figure className="overflow-hidden rounded-lg border border-border bg-surface">
              <img src="/img/p2.webp" alt="Карточка: крем" className="aspect-[2/3] w-full object-cover" loading="lazy" />
            </figure>
            <figure className="overflow-hidden rounded-lg border border-border bg-surface">
              <img src="/img/p4.webp" alt="Карточка: кресло" className="aspect-[2/3] w-full object-cover" loading="lazy" />
            </figure>
          </div>
          <p className="mt-3 font-mono text-[11px] uppercase tracking-[0.14em] text-fg-subtle">
            Сгенерировано в Vitrina · 6 слайдов за 40 секунд
          </p>
        </div>
      </div>
    </section>
  );
}