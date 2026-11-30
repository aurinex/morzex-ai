const ITEMS = [
  "6 слайдов из одного фото",
  "стили под каждую категорию",
  "без дизайнера",
  "3 бесплатные генерации",
  "формат 3:4 для WB и Ozon",
  "40 секунд на комплект",
];

export function Ticker() {
  const row = [...ITEMS, ...ITEMS];
  return (
    <div className="ticker py-2.5" aria-hidden="true">
      <div className="ticker-track">
        {row.map((t, i) => (
          <span key={i} className="flex items-center gap-4 px-5 font-mono text-[12px] font-bold uppercase tracking-[0.12em]">
            {t} <span className="text-[14px]">✦</span>
          </span>
        ))}
      </div>
    </div>
  );
}
