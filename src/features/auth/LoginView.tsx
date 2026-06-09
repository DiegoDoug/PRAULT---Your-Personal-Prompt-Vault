import { useState, type FormEvent } from "react";
import { useAuth } from "./AuthProvider";
import { ApiError } from "../../shared/lib/api";
import { Logo } from "../../shared/ui/Logo";
import styles from "./LoginView.module.css";

type Mode = "signin" | "signup";

export function LoginView() {
  const { signIn, signUp } = useAuth();
  const [mode, setMode] = useState<Mode>("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (!email.trim() || !password) return;
    setBusy(true);
    setError("");
    try {
      if (mode === "signin") await signIn(email.trim(), password);
      else await signUp(email.trim(), password);
      // On success, AuthProvider sets the user and the router redirects.
    } catch (err) {
      setError(
        err instanceof ApiError ? err.message : "Something went wrong. Please try again.",
      );
    } finally {
      setBusy(false);
    }
  }

  const isSignup = mode === "signup";

  return (
    <div className={styles.wrap}>
      <div className={styles.watermark} aria-hidden>
        <Logo size={420} bare />
      </div>
      <div className={styles.card}>
        <div className={styles.brand}>
          <Logo size={30} />
          <span className={styles.name}>Prault</span>
        </div>
        <p className={styles.tagline}>Your prompts, found in three seconds.</p>

        <div className={styles.tabs} role="tablist" aria-label="Authentication mode">
          <button
            role="tab"
            aria-selected={!isSignup}
            className={`${styles.tab} ${!isSignup ? styles.tabActive : ""}`}
            onClick={() => {
              setMode("signin");
              setError("");
            }}
          >
            Sign in
          </button>
          <button
            role="tab"
            aria-selected={isSignup}
            className={`${styles.tab} ${isSignup ? styles.tabActive : ""}`}
            onClick={() => {
              setMode("signup");
              setError("");
            }}
          >
            Create account
          </button>
        </div>

        <form className={styles.form} onSubmit={onSubmit}>
          <label className={styles.label} htmlFor="email">
            Email
          </label>
          <input
            id="email"
            className={styles.input}
            type="email"
            autoComplete="email"
            autoFocus
            placeholder="you@work.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            disabled={busy}
          />

          <label className={styles.label} htmlFor="password">
            Password
          </label>
          <input
            id="password"
            className={styles.input}
            type="password"
            autoComplete={isSignup ? "new-password" : "current-password"}
            placeholder={isSignup ? "At least 8 characters" : "Your password"}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            disabled={busy}
            minLength={isSignup ? 8 : undefined}
          />

          {error && (
            <p className={styles.error} role="alert">
              {error}
            </p>
          )}

          <button className={styles.submit} type="submit" disabled={busy}>
            {busy
              ? isSignup
                ? "Creating account…"
                : "Signing in…"
              : isSignup
                ? "Create account"
                : "Sign in"}
          </button>
          <p className={styles.hint}>
            {isSignup
              ? "Your vault is private to this account. No email confirmation needed."
              : "Self-hosted and private. Your prompts never leave your server."}
          </p>
        </form>
      </div>
    </div>
  );
}
