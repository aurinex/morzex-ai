import { useState } from "react";
import { IconArrowRight, IconBrandTelegram } from "@tabler/icons-react";
import { api } from "@/lib/api";
import { toast } from "sonner";

export function AuthPage({ mode }: { mode: "login" | "register" }) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true); setErr("");
    try {
      if (mode === "register") await api.register(email.trim(), password, name.trim());
      else await api.login(email.trim(), password);
      toast.success(mode === "register" ? "Аккаунт создан" : "С возвращением");
      window.location.href = "/account";
    } catch (e) {
      const msg = e instanceof Error ? e.message : "Ошибка";
      setErr(msg);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-screen bg-bg text-fg">
      <header className="border-b-2 border-ink">
        <div className="container-x flex h-14 items-center justify-between">
          <a href="/" className="font-display text-[17px]">morzex</a>
          <a href="/" className="btn btn-ghost btn-sm">← На главную</a>
        </div>
      </header>
      <main className="container-x flex min-h-[calc(100vh-3.5rem)] items-center justify-center py-10">
        <div className="w-[min(26rem,100%)]">
          <span className="sticker">аккаунт</span>
          <h1 className="display-md mt-3">{mode === "register" ? "Создайте аккаунт" : "Вход в кабинет"}</h1>
          <p className="mt-2 text-[0.875rem] text-fg-muted">
            {mode === "register"
              ? "Личный кабинет: история карточек, тариф и оплата. Демо-лимит для аккаунта — 3 карточки."
              : "История генераций, тариф и оплата — всё в кабинете."}
          </p>

          <form onSubmit={submit} className="mt-6 space-y-3 rounded-md border-2 border-ink bg-surface p-5 shadow-[5px_5px_0_var(--ink)]">
            {mode === "register" && (
              <label className="block">
                <span className="field-label">Имя</span>
                <input className="field" value={name} onChange={(e) => setName(e.target.value)} placeholder="Как к вам обращаться" autoComplete="name" />
              </label>
            )}
            <label className="block">
              <span className="field-label">Email</span>
              <input className="field" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" autoComplete="email" />
            </label>
            <label className="block">
              <span className="field-label">Пароль</span>
              <input className="field" type="password" required minLength={8} value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Минимум 8 символов" autoComplete={mode === "register" ? "new-password" : "current-password"} />
            </label>

            {err && <p className="rounded-sm border-2 border-ink bg-danger/15 px-3 py-2 text-[0.8125rem] text-danger">{err}</p>}

            <button type="submit" disabled={busy} className="btn btn-primary w-full disabled:opacity-60">
              {busy ? "Подождите…" : mode === "register" ? "Создать аккаунт" : "Войти"} <IconArrowRight size={16} />
            </button>

            <button type="button" disabled title="Включим после настройки бота в BotFather" className="btn btn-ghost w-full opacity-60">
              <IconBrandTelegram size={17} /> Войти через Telegram (скоро)
            </button>
          </form>

          <p className="mt-4 text-center text-[0.8125rem] text-fg-muted">
            {mode === "register" ? (
              <>Уже есть аккаунт? <a href="/login" className="underline decoration-accent-2 decoration-2 underline-offset-2">Войти</a></>
            ) : (
              <>Нет аккаунта? <a href="/register" className="underline decoration-accent-2 decoration-2 underline-offset-2">Создать</a></>
            )}
          </p>
        </div>
      </main>
    </div>
  );
}
