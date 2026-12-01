import { useEffect, useState } from "react";
import { toast } from "sonner";
import { IconLogout, IconSparkles } from "@tabler/icons-react";
import { api } from "@/lib/api";

type User = { id: string; email: string; name: string; plan: string; email_verified?: boolean };
type Gen = { job_id: string; product: string; image: string; created_at: string };

export function AccountPage() {
  const [user, setUser] = useState<User | null>(null);
  const [items, setItems] = useState<Gen[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api.me().then(async (u) => {
      if (!u) { window.location.href = "/login"; return; }
      setUser(u);
      const g = await api.generations();
      setItems(g.items);
    }).catch(() => { window.location.href = "/login"; }).finally(() => setLoading(false));
  }, []);

  const logout = async () => { await api.logout(); window.location.href = "/"; };

  const resend = async () => {
    try {
      const r = await api.resendVerification();
      if (r.already) { setUser((u) => (u ? { ...u, email_verified: true } : u)); return; }
      toast.success("Письмо отправлено — проверьте почту и папку «Спам»");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Не удалось отправить письмо");
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-bg text-fg">
        <header className="border-b-2 border-edge">
          <div className="container-x flex h-16 items-center">
            <span className="font-display text-[1.125rem]">morzex</span>
          </div>
        </header>
        <main className="container-x py-10" aria-busy="true">
          <span className="sr-only">Загружаем кабинет…</span>
          <div className="skeleton h-7 w-28" />
          <div className="skeleton mt-4 h-9 w-64" />
          <div className="skeleton mt-3 h-4 w-52" />
          <div className="mt-6 grid gap-4 lg:grid-cols-[1.4fr_1fr]">
            <div className="skeleton h-64 rounded-md" />
            <div className="skeleton h-48 rounded-md" />
          </div>
        </main>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-bg text-fg">
      <header className="border-b-2 border-edge">
        <div className="container-x flex h-16 items-center justify-between">
          <a href="/" className="font-display text-[1.125rem]">morzex</a>
          <button onClick={logout} className="btn btn-ghost btn-sm"><IconLogout size={15} /> Выйти</button>
        </div>
      </header>

      <main className="container-x py-10">
        <span className="sticker">кабинет</span>
        <h1 className="display-md mt-3">{user?.name || user?.email}</h1>
        <p className="mt-1 text-[0.875rem] text-fg-muted">{user?.email} · тариф: <b className="text-fg">{user?.plan === "free" ? "Бесплатный" : user?.plan}</b></p>

        {user && !user.email_verified && (
          <div className="mt-4 flex flex-wrap items-center gap-3 rounded-md border-2 border-edge bg-accent-2/15 p-4">
            <p className="text-[0.875rem] text-fg">
              Почта не подтверждена — подтвердите, чтобы оплачивать и получать письма.
            </p>
            <button onClick={resend} className="btn btn-primary btn-sm">Отправить письмо ещё раз</button>
          </div>
        )}

        <div className="mt-6 grid gap-4 lg:grid-cols-[1.4fr_1fr]">
          <section className="rounded-md border-2 border-edge bg-surface p-5 shadow-md">
            <h2 className="font-display text-[1.125rem] font-bold">Мои карточки</h2>
            {items.length === 0 ? (
              <p className="mt-3 text-[0.875rem] text-fg-muted">Пока пусто. Соберите первую карточку в демо — она появится здесь.</p>
            ) : (
              <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3">
                {items.map((g) => (
                  <a key={g.job_id} href={g.image} target="_blank" rel="noreferrer" className="group overflow-hidden rounded-sm border-2 border-edge">
                    <img src={g.image} alt={g.product} className="aspect-[3/4.5] w-full object-cover transition-transform group-hover:scale-[1.03]" />
                    <span className="block truncate border-t-2 border-edge bg-surface px-2 py-1 text-[0.75rem]">{g.product}</span>
                  </a>
                ))}
              </div>
            )}
          </section>

          <aside className="rounded-md border-2 border-edge bg-surface p-5 shadow-md">
            <h2 className="font-display text-[1.125rem] font-bold">Тариф</h2>
            <p className="mt-2 text-[0.875rem] text-fg-muted">Бесплатно: 3 карточки в день. Подписка и покупка комплектов — через ЮKassa (подключаем).</p>
            <button disabled className="btn btn-primary btn-sm mt-4 w-full"><IconSparkles size={15} /> Оформить подписку</button>
            <a href="/#pricing" className="btn btn-ghost btn-sm mt-2 w-full">Посмотреть тарифы</a>
          </aside>
        </div>
      </main>
    </div>
  );
}
