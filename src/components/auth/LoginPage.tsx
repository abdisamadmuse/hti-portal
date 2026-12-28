import { useEffect, useState, type FormEvent } from "react";
import { useNavigate } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import {
  ArrowRight,
  MapPin,
  Eye,
  EyeOff,
  GraduationCap,
  Loader2,
  LockKeyhole,
  UserRound,
} from "lucide-react";
import { toast } from "sonner";

import { getStoredUser, login } from "@/lib/auth";
import { homeForRole } from "@/lib/rbac";
import { Button } from "@/components/ui/button";

import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export function LoginPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setIsSubmitting(true);
    try {
      const result = await login({ identifier, password });
      // Do not reuse a previous account's permitted rosters, scopes or reports.
      queryClient.clear();
      toast.success(result.message || "Login successful");
      await navigate({ to: homeForRole(result.user.role), replace: true });
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Unable to log in");
    } finally {
      setIsSubmitting(false);
    }
  }

  useEffect(() => {
    const user = getStoredUser();
    if (user) void navigate({ to: homeForRole(user.role), replace: true });
  }, [navigate]);

  return (
    <main
      className="relative isolate grid min-h-svh overflow-hidden bg-[#001d2c] text-white lg:grid-cols-[56%_44%]"
      style={{
        backgroundImage:
          "radial-gradient(ellipse at 82% 22%, #008b7c 0%, transparent 32%), radial-gradient(ellipse at 67% 60%, #00545a, transparent 62%)",
      }}
    >
      <img
        src="/campus-blueprint.png"
        alt=""
        className="pointer-events-none absolute bottom-0 -left-[5%] -z-10 w-[145%] max-w-none mix-blend-screen opacity-70 lg:w-[88%] lg:max-h-[59%] lg:opacity-90"
      />
      <section className="flex flex-col items-center pt-8 lg:items-start lg:py-[4vh] lg:pl-[4.5vw]">
        <div className="flex items-center gap-3">
          <GraduationCap strokeWidth={1.4} className="size-11 lg:size-14" />
          <div className="border-l border-white/40 pl-3">
            <p className="text-xl font-bold tracking-tight lg:text-2xl">HTI Connect</p>
            <p className="text-sm text-slate-200">Hargeisa Technical Institute</p>
          </div>
        </div>
        <div className="hidden lg:mt-[8vh] lg:block">
          <p className="text-[min(4.1vw,8vh)] font-bold leading-[1.1] tracking-tight">
            Great education starts <span className="block text-teal-300">with connection.</span>
          </p>
          <p className="mt-4 text-[1.38vw] text-slate-200">
            Manage students, attendance and academics in one place.
          </p>
        </div>
        <p className="mt-auto hidden items-center gap-2 pt-64 text-sm lg:flex">
          <MapPin size={18} />
          Hargeisa, Somaliland
        </p>
      </section>
      <section className="flex items-center justify-center px-4 pt-8 pb-[32vw] sm:pb-32 lg:py-10 lg:pr-[4vw]">
        <div className="w-full max-w-[540px] rounded-3xl border border-teal-100/45 bg-linear-to-br from-[#104754]/70 to-[#001e2d]/90 p-6 shadow-2xl shadow-black/30 backdrop-blur-xl sm:p-10 xl:p-12">
          <h1 className="text-3xl font-bold tracking-tight sm:text-4xl xl:text-[42px]">
            Welcome back
          </h1>
          <p className="mt-2 mb-8 text-slate-200 sm:text-lg">Sign in to your HTI workspace.</p>
          <form onSubmit={handleSubmit} className="space-y-6">
            <div className="space-y-2">
              <Label htmlFor="login-identifier">Email or phone</Label>
              <div className="relative">
                <UserRound className="absolute left-4 top-1/2 size-5 -translate-y-1/2 text-teal-50" />
                <Input
                  id="login-identifier"
                  type="text"
                  autoComplete="username"
                  required
                  autoFocus
                  value={identifier}
                  onChange={(event) => setIdentifier(event.target.value)}
                  className="h-13 rounded-xl border-teal-300/40 bg-[#001c29]/75 text-white placeholder:text-slate-300 focus-visible:ring-teal-300 md:text-base pl-11"
                  placeholder="Enter your email or phone"
                />
              </div>
            </div>
            <div className="space-y-2">
              <Label htmlFor="login-password">Password</Label>
              <div className="relative">
                <LockKeyhole className="absolute left-4 top-1/2 size-5 -translate-y-1/2 text-teal-50" />
                <Input
                  id="login-password"
                  type={showPassword ? "text" : "password"}
                  autoComplete="current-password"
                  required
                  minLength={6}
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  className="h-13 rounded-xl border-teal-300/40 bg-[#001c29]/75 text-white placeholder:text-slate-300 focus-visible:ring-teal-300 md:text-base pl-11 pr-12"
                />
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="absolute right-1 top-1/2 size-11 -translate-y-1/2 hover:bg-white/10 hover:text-white"
                  onClick={() => setShowPassword((visible) => !visible)}
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  <span className="sr-only">{showPassword ? "Hide" : "Show"} password</span>
                </Button>
              </div>
            </div>
            <Button
              type="submit"
              className="h-14 w-full rounded-xl bg-teal-300 text-lg font-bold text-[#002432] hover:bg-teal-200 disabled:opacity-90"
              disabled={isSubmitting || !identifier.trim() || password.length < 6}
            >
              {isSubmitting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              {isSubmitting ? (
                "Signing in..."
              ) : (
                <>
                  Sign in <ArrowRight />
                </>
              )}
            </Button>
          </form>
        </div>
      </section>
    </main>
  );
}
