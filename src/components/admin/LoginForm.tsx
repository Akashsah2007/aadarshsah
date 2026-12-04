import { startTransition, useActionState, useEffect, useRef } from "react";
import { LoaderCircle } from "lucide-react";
import { login, type LoginState } from "@/admin/actions";

export function LoginForm({ next }: { next: string }) {
  const [state, action, pending] = useActionState<LoginState, FormData>(login, {});
  const password = useRef<HTMLInputElement>(null);

  // After a failed attempt: keep the username, clear only the password and put the cursor back there.
  useEffect(() => {
    if (!state.error || !password.current) return;
    password.current.value = "";
    password.current.focus();
  }, [state]);

  return (
    <form
      className="a-form"
      onSubmit={(e) => {
        e.preventDefault();
        const fd = new FormData(e.currentTarget);
        startTransition(() => action(fd));
      }}
    >
      <input type="hidden" name="next" value={next} />
      {state.error && (
        <p className="a-alert a-alert--error" role="alert" id="login-error">
          {state.error}
        </p>
      )}
      <label className="a-field">
        <span>Username</span>
        <input name="username" autoComplete="username" required autoFocus autoCapitalize="none" spellCheck={false} />
      </label>
      <label className="a-field">
        <span>Password</span>
        <input
          ref={password}
          name="password"
          type="password"
          autoComplete="current-password"
          required
          aria-invalid={!!state.error}
          aria-describedby={state.error ? "login-error" : undefined}
        />
      </label>
      <button className="a-btn a-btn--primary a-btn--block" disabled={pending}>
        {pending ? <LoaderCircle className="spin" /> : null}
        {pending ? "Signing in…" : "Sign in"}
      </button>
    </form>
  );
}
