import * as React from "react";
import { Link, useNavigate } from "react-router-dom";
import { AlertCircle, ArrowLeft, ArrowRight, Eye, EyeOff, Lock, Shield } from "lucide-react";
import { useAuth } from "@/app/providers/authState";
import { ApiClientError } from "@/services/api";
import { AuthOrbitalCanvas } from "@/components/auth/AuthOrbitalCanvas";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export default function LoginPage() {
  const { login, isAuthenticated } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = React.useState("");
  const [password, setPassword] = React.useState("");
  const [showPassword, setShowPassword] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [submitting, setSubmitting] = React.useState(false);

  React.useEffect(() => {
    if (isAuthenticated) {
      navigate("/watch/overview", { replace: true });
    }
  }, [isAuthenticated, navigate]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!email.trim() || !password) {
      setError("Email and password are required.");
      return;
    }
    setSubmitting(true);
    try {
      await login(email.trim(), password);
      navigate("/watch/overview", { replace: true });
    } catch (err) {
      if (err instanceof ApiClientError) {
        if (err.status === 503) {
          setError("PostgreSQL database is not configured on the backend (DATABASE_URL). Continue in Demo Mode or configure PostgreSQL.");
        } else {
          setError(err.message);
        }
      } else {
        setError("Unable to complete sign-in. Ensure the backend API is reachable.");
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#06101E] text-foreground flex flex-col lg:flex-row relative overflow-hidden">
      {/* Subtle radial glow backdrop */}
      <div
        className="pointer-events-none fixed inset-0 bg-[radial-gradient(circle_at_25%_45%,rgba(78,121,255,0.14),transparent_48%),radial-gradient(circle_at_80%_20%,rgba(85,198,161,0.06),transparent_40%)]"
        aria-hidden="true"
      />

      {/* Left Brand + Orbital Canvas */}
      <section className="relative z-10 hidden lg:flex lg:w-1/2 flex-col justify-between p-10 xl:p-14">
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl border border-[#4E79FF]/50 bg-[#0B1728] text-cs-electric shadow-[0_0_24px_rgba(78,121,255,0.2)]">
            <Shield className="h-6 w-6" aria-hidden="true" />
          </div>
          <div>
            <p className="text-lg font-bold tracking-tight text-foreground leading-none">CYBERSHIELD AI 2.0</p>
            <p className="font-mono text-[10px] uppercase tracking-[0.22em] text-cs-electric mt-1">
              Next-Generation Cyber Defense
            </p>
          </div>
        </div>

        <div className="flex-1 flex items-center justify-center py-6">
          <AuthOrbitalCanvas />
        </div>

        <p className="font-mono text-[11px] text-muted-foreground/80">
          PostgreSQL-backed · Argon2id · HttpOnly Session · Audit Logged
        </p>
      </section>

      {/* Right Sign-In Card */}
      <main className="relative z-10 flex-1 flex items-center justify-center p-6 sm:p-10">
        <div className="w-full max-w-md rounded-2xl border border-[#1E3B68] border-t-2 border-t-[#4E79FF] bg-[#0B1728]/90 backdrop-blur-sm p-7 sm:p-9 shadow-[0_24px_80px_rgba(0,0,0,0.45)] space-y-6">
          {/* Mobile Brand Header */}
          <div className="flex items-center gap-3 lg:hidden">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg border border-[#4E79FF]/50 bg-[#081321] text-cs-electric">
              <Shield className="h-5 w-5" aria-hidden="true" />
            </div>
            <div>
              <p className="text-base font-bold tracking-tight text-foreground leading-none">CYBERSHIELD AI 2.0</p>
              <p className="font-mono text-[10px] uppercase tracking-wider text-cs-electric mt-1">Cyber Defense</p>
            </div>
          </div>

          <div className="space-y-1.5 border-b border-[#1C314D] pb-4">
            <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-cs-mint">
              Secure Access Portal
            </p>
            <h1 className="text-2xl font-bold tracking-tight text-foreground">Welcome back</h1>
            <p className="text-xs text-muted-foreground">
              Access your cyber defense operations workspace. No default credentials are embedded.
            </p>
          </div>

          {error && (
            <div role="alert" className="rounded-lg border border-cs-red/40 bg-cs-red/10 px-3.5 py-2.5 text-xs text-cs-red flex items-start gap-2">
              <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" aria-hidden="true" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-1.5">
              <label htmlFor="login-email" className="font-mono text-[10px] uppercase tracking-wider text-cs-electric">
                Email Address
              </label>
              <Input
                id="login-email"
                type="email"
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="operator@example.org"
                className="h-10 text-xs bg-[#081321] border-[#1C314D] focus-visible:ring-[#4E79FF]"
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="login-password" className="font-mono text-[10px] uppercase tracking-wider text-cs-electric">
                Password
              </label>
              <div className="relative">
                <Input
                  id="login-password"
                  type={showPassword ? "text" : "password"}
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••••••"
                  className="h-10 pr-10 text-xs bg-[#081321] border-[#1C314D] focus-visible:ring-[#4E79FF]"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  aria-label={showPassword ? "Hide input value" : "Reveal input value"}
                  title={showPassword ? "Hide password" : "Show password"}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground transition-colors"
                >
                  {showPassword ? <EyeOff className="h-4 w-4" aria-hidden="true" /> : <Eye className="h-4 w-4" aria-hidden="true" />}
                </button>
              </div>
            </div>

            <Button type="submit" className="w-full h-10 text-xs font-semibold bg-[#2E6BE6] hover:bg-[#3A7BFF] text-white" disabled={submitting}>
              <Lock className="h-3.5 w-3.5 mr-1.5" aria-hidden="true" />
              {submitting ? "Signing in..." : "Sign In"}
              {!submitting && <ArrowRight className="h-3.5 w-3.5 ml-1.5" aria-hidden="true" />}
            </Button>
          </form>

          <div className="border-t border-[#1C314D] pt-4 flex flex-wrap items-center justify-between gap-2 text-xs">
            <Link to="/watch/overview" className="inline-flex items-center gap-1 text-cs-electric hover:underline">
              <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
              Continue in Demo Mode
            </Link>
            <span className="font-mono text-[10px] text-muted-foreground">Protected session · RBAC · Audit logged</span>
          </div>
        </div>
      </main>
    </div>
  );
}
