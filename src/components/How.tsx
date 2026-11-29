const STEPS = [
  { n: "01", t: "Загрузите фото", d: "Один кадр товара на нейтральном фоне — с телефона достаточно." },
  { n: "02", t: "Выберите стиль", d: "Студия, лайфстайл, интерьер, графика, премиум — 40+ готовых направлений." },
  { n: "03", t: "Заберите комплект", d: "Обложка и 6 слайдов в 3:4, готовые к загрузке в кабинет площадки." },
];

export function How() {
  return (
    <section id="how" className="container-x" style={{ paddingBlock: "var(--section-y)" }}>
      <div className="grid gap-10 lg:grid-cols-[0.85fr_1.15fr] lg:gap-16">
        <div>
          <p className="eyebrow">Как это работает</p>
          <h2 className="display-lg mt-4 text-fg">Три шага<br />без дизайнера</h2>
          <p className="mt-4 max-w-[38ch] text-[15.5px] text-fg-muted">
            Ничего настраивать не нужно: сервис сам подберёт свет, фон и композицию под категорию товара.
          </p>
        </div>

        <ol className="divide-y divide-border border-y border-border">
          {STEPS.map((s) => (
            <li key={s.n} className="grid grid-cols-[auto_1fr] gap-5 py-6 sm:gap-8">
              <span className="font-mono text-[12px] text-fg-subtle pt-1">{s.n}</span>
              <div>
                <h3 className="display-md text-fg">{s.t}</h3>
                <p className="mt-2 max-w-[52ch] text-[14.5px] text-fg-muted">{s.d}</p>
              </div>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
