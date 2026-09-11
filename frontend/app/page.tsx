"use client";

import { useState, Suspense } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import {
  Eye,
  EyeOff,
  AlertCircle,
  CheckCircle2,
} from "lucide-react";

import { SatQueryLogo } from "@/components/ui/SatQueryLogo";
import { useAuth } from "@/lib/auth-context";
import { cn } from "@/lib/utils";
import { InteractiveEarthGlobe } from "@/components/earth/InteractiveEarthGlobe";

function LandingLoginInner() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const redirectTarget = searchParams.get("redirect");

  const { login, isAuthenticated, user, logout } = useAuth();

  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccessMsg(null);

    if (!identifier.trim() || !password.trim()) {
      setError("Please enter your email or username and password.");
      return;
    }

    setIsSubmitting(true);
    try {
      const loggedUser = await login(identifier.trim(), password);
      setSuccessMsg(`Welcome back, ${loggedUser.full_name || loggedUser.username}!`);
      
      const destination = redirectTarget || (loggedUser.role === "admin" ? "/admin" : "/analysis");
      
      setTimeout(() => {
        router.push(destination);
      }, 400);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Invalid email/username or password.";
      setError(msg);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#0D0F11] text-[#D7D9D9] flex flex-col font-sans selection:bg-[#A8B8A5]/30">
      {/* Main Split-Screen Layout */}
      <div className="flex-1 grid grid-cols-1 lg:grid-cols-12 min-h-screen overflow-hidden">
        
        {/* ─────────────────────────────────────────────────────────────
            LEFT SIDE: Interactive 3D Earth Globe (full bleed)
            ───────────────────────────────────────────────────────────── */}
        <div className="lg:col-span-7 xl:col-span-7 relative overflow-hidden bg-[#0A0C0E] hidden lg:block">
          {/* Full-bleed Earth Globe */}
          <div className="absolute inset-0">
            <InteractiveEarthGlobe showHUD={false} showHint={false} interactive={true} className="w-full h-full" />
          </div>

          {/* Top-left brand emblem overlay on globe */}
          <div className="absolute top-8 left-8 z-10 select-none">
            <SatQueryLogo variant="full" height={40} priority />
          </div>

          {/* Bottom-left gradient fade for text legibility */}
          <div className="absolute inset-0 bg-linear-to-t from-[#0A0C0E]/90 via-transparent to-transparent pointer-events-none" />
          <div className="absolute inset-0 bg-linear-to-r from-[#0A0C0E]/40 via-transparent to-transparent pointer-events-none" />

          {/* Bottom-left tagline */}
          <div className="absolute bottom-10 left-10 z-10 space-y-1">
            <p className="text-3xl font-bold text-white leading-tight tracking-tight drop-shadow-lg">
              Get Satellite Insights
            </p>
            <p
              className="text-3xl font-bold leading-tight tracking-tight drop-shadow-lg"
              style={{ color: "#A8B8A5" }}
            >
              Faster. Smarter. Reliably.
            </p>
          </div>
        </div>

        {/* ─────────────────────────────────────────────────────────────
            RIGHT SIDE: Form Matching Exact Screenshot Layout
            ───────────────────────────────────────────────────────────── */}
        <div className="lg:col-span-5 xl:col-span-5 flex flex-col justify-between items-center bg-[#111315] p-6 sm:p-10 lg:p-12 overflow-y-auto">
          
          {/* Top Bar with Logo on left and Badge on right */}
          <div className="w-full max-w-md flex items-center justify-between pt-2">
            <div>
              <SatQueryLogo variant="full" height={36} priority />
            </div>
            <div className="px-3 py-1 rounded-[4px] bg-[#1A1E22] border border-[#2B3036] text-[10px] font-semibold text-[#8B939B] tracking-wider uppercase font-mono">
              Enterprise Platform
            </div>
          </div>

          {/* Center Content / Form */}
          <div className="w-full max-w-md my-auto py-6 space-y-6">

            {/* Header Titles */}
            <div className="space-y-2 text-left">
              <h1 className="text-2xl sm:text-3xl font-bold text-[#F0F2F5] tracking-tight">
                Sign in to SatQuery AI
              </h1>
              <p className="text-xs sm:text-sm text-[#8B939B] leading-relaxed">
                Enter your credentials to access system control & workflows.
              </p>
            </div>

            {/* If already authenticated */}
            {isAuthenticated && user ? (
              <div className="space-y-4 p-5 rounded-[4px] bg-[#16191D] border border-[#262B30]">
                <div className="space-y-2 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="text-[#8B939B]">Logged in as:</span>
                    <span className="font-semibold text-[#E6E9EB]">{user.full_name || user.username}</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-[#8B939B]">Email:</span>
                    <span className="font-mono text-[#E6E9EB]">{user.email}</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-[#8B939B]">Clearance:</span>
                    <span className={cn(
                      "font-mono px-2 py-0.5 rounded-[3px] text-[10px] uppercase font-bold",
                      user.role === "admin"
                        ? "bg-[#7E9A72]/20 text-[#7E9A72] border border-[#7E9A72]/40"
                        : "bg-[#A8B8A5]/20 text-[#A8B8A5] border border-[#A8B8A5]/40"
                    )}>
                      {user.role}
                    </span>
                  </div>
                </div>

                <div className="flex gap-2 pt-3 border-t border-[#262B30]">
                  <button
                    onClick={() => router.push(user.role === "admin" ? "/admin" : "/analysis")}
                    className="flex-1 py-2.5 px-3 rounded-[4px] bg-white text-[#111315] font-semibold text-xs hover:bg-[#E0E2E5] transition-colors cursor-pointer"
                  >
                    Continue to {user.role === "admin" ? "Admin Console" : "Analysis Console"} →
                  </button>
                  <button
                    onClick={async () => {
                      await logout();
                      setSuccessMsg("Logged out successfully.");
                    }}
                    className="py-2.5 px-3 rounded-[4px] bg-[#16191D] border border-[#A66B6B]/40 text-[#E06C75] hover:bg-[#A66B6B]/10 text-xs transition-colors cursor-pointer"
                  >
                    Sign Out
                  </button>
                </div>
              </div>
            ) : (
              <>
                {/* Status Messages */}
                {error && (
                  <div className="flex items-center gap-2 p-3 rounded-[4px] bg-[#221516] border border-[#522426] text-xs text-[#E06C75]">
                    <AlertCircle size={15} className="shrink-0" />
                    <span>{error}</span>
                  </div>
                )}
                {successMsg && (
                  <div className="flex items-center gap-2 p-3 rounded-[4px] bg-[#152317] border border-[#244E28] text-xs text-[#7E9A72]">
                    <CheckCircle2 size={15} className="shrink-0" />
                    <span>{successMsg}</span>
                  </div>
                )}

                {/* Login Form */}
                <form onSubmit={handleLoginSubmit} className="space-y-4">
                  <div className="space-y-1.5">
                    <label className="text-[11px] font-bold uppercase tracking-wider text-[#7E8790] block font-mono">
                      Email Address
                    </label>
                    <input
                      type="text"
                      value={identifier}
                      onChange={(e) => setIdentifier(e.target.value)}
                      placeholder="admin@satquery.ai"
                      required
                      className="w-full h-11 px-3.5 text-xs sm:text-sm bg-[#16191D] border border-[#2B3036] rounded-[4px] outline-none focus:border-[#4E5661] text-[#F0F2F5] placeholder:text-[#525A64] transition-colors"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-[11px] font-bold uppercase tracking-wider text-[#7E8790] block font-mono">
                      Password
                    </label>
                    <div className="relative">
                      <input
                        type={showPassword ? "text" : "password"}
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="••••••••••••"
                        required
                        className="w-full h-11 pl-3.5 pr-10 text-xs sm:text-sm bg-[#16191D] border border-[#2B3036] rounded-[4px] outline-none focus:border-[#4E5661] text-[#F0F2F5] placeholder:text-[#525A64] transition-colors font-mono"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword(!showPassword)}
                        className="absolute right-3.5 top-1/2 -translate-y-1/2 text-[#525A64] hover:text-[#D7D9D9] transition-colors cursor-pointer"
                        aria-label={showPassword ? "Hide password" : "Show password"}
                      >
                        {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                      </button>
                    </div>
                  </div>

                  {/* White full-width Sign In button */}
                  <button
                    type="submit"
                    disabled={isSubmitting}
                    className="w-full h-11 rounded-[4px] bg-white text-[#111315] font-semibold text-xs sm:text-sm transition-all hover:bg-[#E5E7EB] active:scale-[0.99] cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed shadow-md mt-2"
                  >
                    {isSubmitting ? "Signing In…" : "Sign In"}
                  </button>

                  {/* Links below button */}
                  <div className="flex items-center justify-between text-xs text-[#707882] pt-1">
                    <button
                      type="button"
                      onClick={() => setError("Password reset is managed by platform administrator.")}
                      className="hover:text-[#A8B8A5] transition-colors cursor-pointer"
                    >
                      Forgot password?
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setIdentifier("admin@satquery.ai");
                        setPassword("Admin@SatQuery2026!");
                      }}
                      className="hover:text-[#A8B8A5] transition-colors cursor-pointer"
                    >
                      Request access
                    </button>
                  </div>
                </form>
              </>
            )}

          </div>

          {/* Footer Bar */}
          <div className="w-full max-w-md pt-6 border-t border-[#1C2024] flex items-center justify-between text-[10px] font-mono text-[#525A64] uppercase tracking-wider">
            <span>Unauthorized access is strictly prohibited</span>
            <span>© 2026 SATQUERY AI</span>
          </div>

        </div>

      </div>
    </div>
  );
}

export default function LandingPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[#101214] flex items-center justify-center text-xs text-[#92979A]">
          Loading SatQuery Authentication…
        </div>
      }
    >
      <LandingLoginInner />
    </Suspense>
  );
}
