import { useEffect, useState } from "react";
import { IconArrowRight, IconX, IconBrandTelegram } from "@tabler/icons-react";
import { api } from "@/lib/api";
import { notifyAuthChanged, type AuthMode } from "@/lib/authBus";
import { toast } from "sonner";

export function AuthModal({ open, mode, onClose, onModeChange }: {
  open: boolean; mode: AuthMode; onClose: () => void; onModeChange: (m: AuthMode) => void;
}) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => { window.removeEventListener("keydown", onKey); document.body.style.overflow = ""; };
  }, [open, onClose]);

  useEffect(() => { setErr(""); }, [mode, open]);

  if (!open) return null;

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true); setErr("");
    try {
      if (mode === "register") await api.register(email.trim(), password, name.trim());
      else await api.login(email.trim(), password);
      toast.success(mode === "register" ? "Аккаунт создан" : "С возвращением");
      notifyAuthChanged();
      onClose();
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Ошибка");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[90] grid place-items-center bg-ink/70 p-4 backdrop-blur-sm"
      role="dialog" aria-modal="true" aria-labelledby="auth-title"
      onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}
    >
      <div className="max-h-[calc(100dvh-2rem)] w-[min(27rem,100%)] overflow-y-auto rounded-lg border-2 border-edge bg-surface p-6 shadow-lg">
        <div className="flex items-start justify-between gap-3">
          <div>
            <span className="sticker">аккаунт</span>
            <h3 id="auth-title" className="mt-3 font-display text-[1.5rem] font-bold text-fg">
              {mode === "register" ? "Создайте аккаунт" : "Вход в кабинет"}
            </h3>
            <p className="mt-1 text-[0.875rem] text-fg-muted">
              {mode === "register"
                ? "История карточек, тариф и оплата. Демо-лимит аккаунта — 3 карточки в день."
                : "Продолжите с того места, где остановились."}
            </p>
          </div>
          <button onClick={onClose} aria-label="Закрыть" className="grid size-11 shrink-0 place-items-center rounded-sm border-2 border-edge bg-surface text-fg-muted shadow-xs transition-colors hover:text-fg">
            <IconX size={16} />
          </button>
        </div>

        <form onSubmit={submit} className="mt-5 space-y-3">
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

          {err && <p className="rounded-sm border-2 border-edge bg-danger/15 px-3 py-2 text-[0.875rem] text-danger">{err}</p>}

          <button type="submit" disabled={busy} className="btn btn-primary w-full disabled:opacity-60">
            {busy ? "Подождите…" : mode === "register" ? "Создать аккаунт" : "Войти"} <IconArrowRight size={16} />
          </button>

          <button type="button" disabled title="Включим после настройки бота" className="btn btn-ghost w-full">
            <IconBrandTelegram size={17} /> Войти через Telegram (скоро)
          </button>
        </form>

        <p className="mt-4 text-center text-[0.875rem] text-fg-muted">
          {mode === "register" ? (
            <>Уже есть аккаунт? <button onClick={() => onModeChange("login")} className="underline decoration-accent-2 decoration-2 underline-offset-2">Войти</button></>
          ) : (
            <>Нет аккаунта? <button onClick={() => onModeChange("register")} className="underline decoration-accent-2 decoration-2 underline-offset-2">Создать</button></>
          )}
        </p>
      </div>
    </div>
  );
}
