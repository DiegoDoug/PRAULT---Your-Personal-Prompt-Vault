import { useEffect, useState } from "react";
import { NavLink, Outlet } from "react-router-dom";
import { useAuth } from "../features/auth/AuthProvider";
import { SearchIcon, SettingsIcon, KeyboardIcon } from "../shared/ui/icons";
import { Logo } from "../shared/ui/Logo";
import { ShortcutHelp } from "../shared/ui/ShortcutHelp";
import styles from "./AppShell.module.css";

export function AppShell() {
  const { user } = useAuth();
  const initial = user?.email?.[0]?.toUpperCase() ?? "?";
  const [helpOpen, setHelpOpen] = useState(false);

  // "?" opens the keyboard-shortcut help from anywhere (unless typing).
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA") return;
      if (e.key === "?" || (e.key === "/" && e.shiftKey)) {
        e.preventDefault();
        setHelpOpen(true);
      }
    }
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, []);

  return (
    <div className={styles.shell}>
      <nav className={styles.rail} aria-label="Primary">
        <div className={styles.logo} title="Prault">
          <Logo size={36} />
        </div>
        <NavLink
          to="/"
          end
          className={({ isActive }) => `${styles.navItem} ${isActive ? styles.active : ""}`}
          title="Search (/)"
          aria-label="Search"
        >
          <SearchIcon />
        </NavLink>
        <NavLink
          to="/settings"
          className={({ isActive }) => `${styles.navItem} ${isActive ? styles.active : ""}`}
          title="Settings"
          aria-label="Settings"
        >
          <SettingsIcon />
        </NavLink>
        <div className={styles.spacer} />
        <button
          type="button"
          className={styles.navItem}
          onClick={() => setHelpOpen(true)}
          title="Keyboard shortcuts (?)"
          aria-label="Keyboard shortcuts"
        >
          <KeyboardIcon />
        </button>
        <NavLink to="/settings" className={styles.avatar} title={user?.email ?? "Account"}>
          {initial}
        </NavLink>
      </nav>
      <main className={styles.main}>
        <Outlet />
      </main>
      <ShortcutHelp open={helpOpen} onClose={() => setHelpOpen(false)} />
    </div>
  );
}
