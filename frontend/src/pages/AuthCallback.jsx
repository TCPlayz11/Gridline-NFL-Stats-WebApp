import { useEffect, useRef } from "react";
import { useNavigate } from "react-router-dom";
import { exchangeSession } from "../lib/api";
import { useApp } from "../context/AppContext";
import { toast } from "sonner";

export default function AuthCallback() {
  const navigate = useNavigate();
  const { setUser } = useApp();
  const processed = useRef(false);

  useEffect(() => {
    if (processed.current) return;
    processed.current = true;
    const hash = window.location.hash || "";
    const match = hash.match(/session_id=([^&]+)/);
    if (!match) {
      navigate("/", { replace: true });
      return;
    }
    const sid = match[1];
    exchangeSession(sid)
      .then((r) => {
        setUser(r.user);
        window.history.replaceState({}, "", "/");
        toast.success(`Welcome, ${r.user.name.split(" ")[0]}!`);
        navigate("/", { replace: true });
      })
      .catch(() => {
        toast.error("Sign in failed");
        navigate("/login", { replace: true });
      });
  }, [navigate, setUser]);

  return (
    <div className="phone-shell flex items-center justify-center" style={{ minHeight: "100dvh" }}>
      <div className="text-sm" style={{ color: "var(--grid-text-2)" }}>Signing you in…</div>
    </div>
  );
}
