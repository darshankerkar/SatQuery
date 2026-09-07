"use client";

import { useState, Suspense } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import {
  Eye,
  EyeOff,
  ArrowRight,
  AlertCircle,
  CheckCircle2,
  Workflow,
  Layers,
  ScanLine,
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

  // Quick preset login helper for testing & evaluation
  const handleQuickLogin = (demoType: "admin" | "analyst") => {
    setError(null);
    setSuccessMsg(null);
    if (demoType === "admin") {
      setIdentifier("admin@satquery.ai");
      setPassword("Admin@SatQuery2026!");
    } else {
      setIdentifier("analyst@satquery.ai");
      setPassword("Analyst@SatQuery2026!");
    }
  };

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
      
      // Determine destination: admin -> /admin, analyst/user -> /analysis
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
    <div className="min-h-screen bg-[#101214] text-[#D7D9D9] flex flex-col font-sans selection:bg-[#A8B8A5]/30">
      {/* Main Split-Screen Authentication Landing Layout */}
      <div className="flex-1 grid grid-cols-1 lg:grid-cols-12 min-h-screen overflow-hidden">
        
        {/* ─────────────────────────────────────────────────────────────
            LEFT SIDE: Interactive 3D Earth Globe + Platform Presentation
            ───────────────────────────────────────────────────────────── */}
        <div className="lg:col-span-7 xl:col-span-7 flex flex-col justify-between bg-[#121417] border-b lg:border-b-0 lg:border-r border-[#303438] relative overflow-hidden p-6 sm:p-8 lg:p-10">
          
          {/* Top Branding & Mission Header */}
          <div className="space-y-2 z-10 relative max-w-xl">
            <SatQueryLogo variant="full" height={36} priority />
            <p className="text-xs sm:text-sm text-[#92979A] leading-relaxed">
              AI-powered analysis for multimodal satellite imagery and Earth observation.
            </p>
          </div>

          {/* Center Interactive 3D Earth Globe Viewport */}
          <div className="my-auto py-3 relative flex-1 min-h-[260px] sm:min-h-[300px] lg:min-h-[380px] flex items-center justify-center">
            <InteractiveEarthGlobe showHUD={false} showHint={false} interactive={true} className="w-full h-full" />
          </div>

          {/* Bottom Capabilities Section & Platform Descriptor */}
          <div className="space-y-3 z-10 relative pt-3 border-t border-[#303438]/80">
            <div className="flex items-center gap-2">
              <span className="text-[10px] font-mono tracking-widest uppercase text-[#A8B8A5] font-semibold">
                INTELLIGENT SATELLITE ANALYSIS
              </span>
            </div>

            {/* 3 Compact Capability Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              <div className="p-2.5 rounded-[2px] bg-[#17191C]/75 border border-[#303438] space-y-1">
                <div className="flex items-center gap-1.5 text-xs font-semibold text-[#D7D9D9]">
                  <Workflow size={13} className="text-[#A8B8A5] shrink-0" />
                  <span>Auto-Routing</span>
                </div>
                <p className="text-[11px] text-[#92979A] leading-normal">
                  AI selects the right analysis pipeline from your image and query.
                </p>
              </div>

              <div className="p-2.5 rounded-[2px] bg-[#17191C]/75 border border-[#303438] space-y-1">
                <div className="flex items-center gap-1.5 text-xs font-semibold text-[#D7D9D9]">
                  <Layers size={13} className="text-[#A8B8A5] shrink-0" />
                  <span>Multi-Sensor</span>
                </div>
                <p className="text-[11px] text-[#92979A] leading-normal">
                  Analyze Optical, SAR and multispectral imagery.
                </p>
              </div>

              <div className="p-2.5 rounded-[2px] bg-[#17191C]/75 border border-[#303438] space-y-1">
                <div className="flex items-center gap-1.5 text-xs font-semibold text-[#D7D9D9]">
                  <ScanLine size={13} className="text-[#A8B8A5] shrink-0" />
                  <span>Change Detection</span>
                </div>
                <p className="text-[11px] text-[#92979A] leading-normal">
                  Identify and compare meaningful changes across imagery.
                </p>
              </div>
            </div>

            {/* Subtle Platform Indicator */}
            <div className="pt-0.5 text-[10px] font-mono text-[#696E71]">
              Multimodal Remote Sensing • AI-Assisted Earth Observation
            </div>
          </div>
        </div>

        {/* ─────────────────────────────────────────────────────────────
            RIGHT SIDE: Direct Workspace Access / Login Entrypoint
            ───────────────────────────────────────────────────────────── */}
        <div className="lg:col-span-5 xl:col-span-5 flex flex-col justify-center items-center bg-[#17191C] p-6 sm:p-8 lg:p-10 overflow-y-auto">
          <div className="w-full max-w-md space-y-6">

            {/* Brand Icon & Welcome Heading */}
            <div className="space-y-2.5 text-center">
              <div className="inline-flex items-center justify-center mx-auto">
                <SatQueryLogo variant="mark" size={44} priority />
              </div>
              <div className="space-y-1">
                <h1 className="text-xl sm:text-2xl font-bold text-[#D7D9D9] tracking-tight">
                  Workspace Access
                </h1>
                <p className="text-xs text-[#92979A] max-w-xs mx-auto leading-relaxed">
                  Sign in to access your satellite intelligence workstation
                </p>
              </div>
            </div>

            {/* If already authenticated */}
            {isAuthenticated && user ? (
              <div className="space-y-4 p-5 rounded-[2px] bg-[#1D2023] border border-[#303438]">
                <div className="space-y-2 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="text-[#92979A]">Logged in as:</span>
                    <span className="font-semibold text-[#D7D9D9]">{user.full_name || user.username}</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-[#92979A]">Email:</span>
                    <span className="font-mono text-[#D7D9D9]">{user.email}</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-[#92979A]">Clearance:</span>
                    <span className={cn(
                      "font-mono px-2 py-0.5 rounded-[2px] text-[10px] uppercase font-bold",
                      user.role === "admin"
                        ? "bg-[#7E9A72]/20 text-[#7E9A72] border border-[#7E9A72]/40"
                        : "bg-[#A8B8A5]/20 text-[#A8B8A5] border border-[#A8B8A5]/40"
                    )}>
                      {user.role}
                    </span>
                  </div>
                </div>

                <div className="flex gap-2 pt-3 border-t border-[#303438]">
                  <button
                    onClick={() => router.push(user.role === "admin" ? "/admin" : "/analysis")}
                    className="flex-1 py-2.5 px-3 rounded-[2px] bg-[#A8B8A5] text-[#101214] font-semibold text-xs hover:bg-[#7F927C] transition-colors cursor-pointer"
                  >
                    Continue to {user.role === "admin" ? "Admin Console" : "Analysis Console"} →
                  </button>
                  <button
                    onClick={async () => {
                      await logout();
                      setSuccessMsg("Logged out successfully.");
                    }}
                    className="py-2.5 px-3 rounded-[2px] bg-[#101214] border border-[#A66B6B]/50 text-[#A66B6B] hover:bg-[#A66B6B]/10 text-xs transition-colors cursor-pointer"
                  >
                    Sign Out
                  </button>
                </div>
              </div>
            ) : (
              <>
                {/* Quick Presets for Demo / Testing */}
                <div className="space-y-1.5">
                  <span className="text-[10px] font-semibold text-[#696E71] uppercase tracking-wider font-mono block">
                    Quick Sign-In Presets:
                  </span>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => handleQuickLogin("analyst")}
                      className="flex items-center justify-between p-2 rounded-[2px] bg-[#1D2023] border border-[#303438] hover:border-[#A8B8A5] text-left transition-colors cursor-pointer group"
                    >
                      <div className="min-w-0">
                        <div className="text-xs font-semibold text-[#D7D9D9] group-hover:text-[#A8B8A5] transition-colors">
                          Analyst Role
                        </div>
                        <div className="text-[10px] font-mono text-[#696E71] truncate">
                          analyst@satquery.ai
                        </div>
                      </div>
                      <span className="text-[9px] font-mono px-1.5 py-0.5 rounded-[2px] bg-[#101214] text-[#A8B8A5] border border-[#303438]">
                        USER
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() => handleQuickLogin("admin")}
                      className="flex items-center justify-between p-2 rounded-[2px] bg-[#1D2023] border border-[#303438] hover:border-[#7E9A72] text-left transition-colors cursor-pointer group"
                    >
                      <div className="min-w-0">
                        <div className="text-xs font-semibold text-[#D7D9D9] group-hover:text-[#7E9A72] transition-colors">
                          Admin Role
                        </div>
                        <div className="text-[10px] font-mono text-[#696E71] truncate">
                          admin@satquery.ai
                        </div>
                      </div>
                      <span className="text-[9px] font-mono px-1.5 py-0.5 rounded-[2px] bg-[#101214] text-[#7E9A72] border border-[#7E9A72]/30">
                        ADMIN
                      </span>
                    </button>
                  </div>
                </div>

                {/* Status Messages */}
                {error && (
                  <div className="flex items-start gap-2 p-3 rounded-[2px] bg-[#2A1A1A] border border-[#A66B6B]/40 text-xs text-[#C96D5D]">
                    <AlertCircle size={15} className="shrink-0 mt-0.5" />
                    <span>{error}</span>
                  </div>
                )}
                {successMsg && (
                  <div className="flex items-start gap-2 p-3 rounded-[2px] bg-[#1A261A] border border-[#7E9A72]/40 text-xs text-[#7E9A72]">
                    <CheckCircle2 size={15} className="shrink-0 mt-0.5" />
                    <span>{successMsg}</span>
                  </div>
                )}

                {/* Login Form */}
                <form onSubmit={handleLoginSubmit} className="space-y-4">
                  <div className="space-y-1.5">
                    <label className="text-xs font-semibold text-[#D7D9D9] block">
                      Email or Username
                    </label>
                    <input
                      type="text"
                      value={identifier}
                      onChange={(e) => setIdentifier(e.target.value)}
                      placeholder="analyst@satquery.ai"
                      required
                      className="w-full h-10 px-3 text-xs sm:text-sm bg-[#101214] border border-[#303438] rounded-[2px] outline-none focus:border-[#A8B8A5] text-[#D7D9D9] placeholder:text-[#696E71] transition-colors"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-xs font-semibold text-[#D7D9D9] block">
                      Password
                    </label>
                    <div className="relative">
                      <input
                        type={showPassword ? "text" : "password"}
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="••••••••••••"
                        required
                        className="w-full h-10 pl-3 pr-10 text-xs sm:text-sm bg-[#101214] border border-[#303438] rounded-[2px] outline-none focus:border-[#A8B8A5] text-[#D7D9D9] placeholder:text-[#696E71] transition-colors font-mono"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword(!showPassword)}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-[#696E71] hover:text-[#D7D9D9] transition-colors cursor-pointer"
                        aria-label={showPassword ? "Hide password" : "Show password"}
                      >
                        {showPassword ? <EyeOff size={15} /> : <Eye size={15} />}
                      </button>
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={isSubmitting}
                    className="flex items-center justify-center gap-2 w-full h-10 rounded-[2px] bg-[#A8B8A5] text-[#101214] font-semibold text-xs sm:text-sm transition-colors hover:bg-[#7F927C] cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed shadow-md mt-3"
                  >
                    {isSubmitting ? (
                      <span>Authenticating…</span>
                    ) : (
                      <>
                        <span>Sign In to Workspace</span>
                        <ArrowRight size={14} />
                      </>
                    )}
                  </button>
                </form>
              </>
            )}

          </div>
        </div>

      </div>
    </div>
  );
}

export default function LandingPage() {
  return (
    <Suspense fallback={
      <div className="min-h-screen bg-[#101214] flex items-center justify-center text-xs text-[#92979A]">
        Loading SatQuery Authentication…
      </div>
    }>
      <LandingLoginInner />
    </Suspense>
  );
}
