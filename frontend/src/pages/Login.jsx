import { Link } from "react-router-dom";
import { Sparkles } from "lucide-react";

export default function Login() {
  const handleGoogle = () => {
    // REMINDER: DO NOT HARDCODE THE URL, OR ADD ANY FALLBACKS OR REDIRECT URLS, THIS BREAKS THE AUTH
    const redirectUrl = window.location.origin + "/";
    window.location.href = `https://auth.emergentagent.com/?redirect=${encodeURIComponent(redirectUrl)}`;
  };

  return (
    <div className="phone-shell flex flex-col items-center justify-center px-6" style={{ minHeight: "100dvh" }}>
      <div className="max-w-sm w-full text-center">
        <div className="w-20 h-20 mx-auto rounded-3xl flex items-center justify-center mb-6" style={{ background: "linear-gradient(135deg, #007AFF, #AF52DE)" }}>
          <Sparkles size={36} color="#fff" />
        </div>
        <h1 className="font-display text-4xl font-extrabold mb-2">Gridline</h1>
        <p className="text-base mb-8" style={{ color: "var(--grid-text-2)" }}>
          NFL stats, live scores, and an AI sidekick that talks football.
        </p>
        <button
          data-testid="google-signin"
          onClick={handleGoogle}
          className="tap w-full font-semibold rounded-full py-3.5 text-sm mb-3"
          style={{ background: "#0B0B10", color: "#fff" }}
        >
          Continue with Google
        </button>
        <Link
          to="/"
          data-testid="guest-continue"
          className="block text-sm font-semibold py-3"
          style={{ color: "var(--grid-text-2)" }}
        >
          Continue as guest
        </Link>
      </div>
    </div>
  );
}
