const STEPS = [
  { n: "01", t: "Фото", d: "Один кадр с телефона." },
  { n: "02", t: "Стиль", d: "48 направлений." },
  { n: "03", t: "Комплект", d: "6 изображений 3:4." },
];

export function How() {
  return (
    <section id="how" className="bg-bg-deep" style={{ paddingBlock: "var(--section-y)" }}>
      <div className="container-x">
        <div className="grid gap-10 lg:grid-cols-[0.85fr_1.15fr] lg:items-stretch lg:gap-16">
        <div className="flex h-full flex-col items-center justify-center text-center">
          <span className="sticker">как работает</span>
          <h2 className="display-md mt-3 text-fg">Три шага</h2>
        </div>
        <ol className="divide-y divide-border border-y border-border">
          {STEPS.map((s) => (
            <li key={s.n} className="grid grid-cols-[auto_1fr] gap-5 py-6 sm:gap-8">
              <span className="grid size-9 shrink-0 place-items-center rounded-md border-2 border-ink bg-accent-2 font-mono text-[0.75rem] font-bold text-ink shadow-[2px_2px_0_var(--ink)]">{s.n}</span>
              <div>
                <h3 className="display-md text-fg">{s.t}</h3>
                <p className="mt-2 max-w-[52ch] text-[0.9062rem] text-fg-muted">{s.d}</p>
              </div>
            </li>
          ))}
        </ol>
      </div>
      </div>
    </section>
  );
}