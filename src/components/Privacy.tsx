export function Privacy() {
  return (
    <div className="min-h-screen bg-bg text-fg">
      <header className="border-b-2 border-ink">
        <div className="container-x flex h-14 items-center justify-between">
          <a href="/" className="font-display text-[17px]">morzex</a>
          <a href="/" className="btn btn-ghost btn-sm">← На главную</a>
        </div>
      </header>
      <main className="container-x max-w-[70ch] py-10">
        <span className="sticker">документы</span>
        <h1 className="display-md mt-3">Политика обработки персональных данных</h1>
        <p className="mt-4 text-[13px] text-fg/60">Черновик. Перед публикацией проверить у юриста и вписать реквизиты оператора.</p>

        <div className="mt-6 space-y-4 text-[15px] leading-relaxed text-fg/85">
          <p><b>1. Какие данные собираем.</b> Имя и контакт (телефон или Telegram), которые вы указываете в форме заявки. Данные загружаемых изображений товара.</p>
          <p><b>2. Зачем.</b> Чтобы связаться по заявке, выдать доступ к сервису и сгенерировать карточки товара. Не передаём данные третьим лицам, кроме обработки платежей (ЮKassa) и генерации изображений (поставщик модели).</p>
          <p><b>3. Сколько храним.</b> До отзыва согласия или 12 месяцев с последнего обращения.</p>
          <p><b>4. Ваши права.</b> Запросить доступ, исправление или удаление данных — напишите на контакт, указанный в оферте.</p>
          <p><b>5. Cookies.</b> Используем только технические: тема оформления и отметка об использованном демо.</p>
          <p className="text-[13px] text-fg/60">Реквизиты оператора: [ИП / ООО, ИНН, адрес, e-mail] — заполнить перед публикацией.</p>
        </div>
      </main>
    </div>
  );
}
