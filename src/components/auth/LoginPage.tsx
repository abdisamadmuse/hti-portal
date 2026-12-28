import { useEffect, useState, type FormEvent } from "react";
import { Link, useNavigate } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { Eye, EyeOff, GraduationCap, Loader2, LockKeyhole, UserRound } from "lucide-react";
import { toast } from "sonner";

import { getStoredUser, login } from "@/lib/auth";
import { homeForRole } from "@/lib/rbac";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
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
    <main className="grid min-h-screen bg-background lg:grid-cols-2">
      <section className="dashboard-hero relative isolate flex flex-col justify-between overflow-hidden p-8 text-white lg:p-14">
        <div className="flex items-center gap-3">
          <div className="rounded-2xl border border-white/20 bg-white/10 p-3">
            <GraduationCap className="h-7 w-7" />
          </div>
          <div>
            <p className="text-lg font-semibold tracking-tight">HTI Connect</p>
            <p className="text-xs text-white/60">Hargeisa Technical Institute</p>
          </div>
        </div>
        <div className="hidden py-12 lg:block lg:py-24">
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-teal-200">
            One workspace. Every learner.
          </p>
          <h1 className="mt-5 max-w-lg text-4xl font-semibold leading-tight tracking-tight lg:text-5xl">
            Great education starts with connection.
          </h1>
          <p className="mt-6 max-w-md text-base leading-8 text-white/70">
            Bring your students, teachers, and academic operations together. More clarity for your
            team. More possibilities for every student.
          </p>
          <div className="mt-8 flex flex-wrap gap-2">
            {["Student profiles", "Attendance", "Academics"].map((label) => (
              <span
                key={label}
                className="rounded-full border border-white/15 bg-white/5 px-4 py-2 text-xs text-white/80"
              >
                {label}
              </span>
            ))}
          </div>
        </div>
        <p className="hidden text-xs text-white/50 lg:block">
          Hargeisa, Somaliland · Institute management portal
        </p>
      </section>
      <div className="flex items-center justify-center p-6 py-12 sm:p-12">
        <Card className="w-full max-w-md border-0 bg-transparent shadow-none">
          <CardHeader className="items-center text-center">
            <div className="mb-2 rounded-2xl bg-primary p-3 text-primary-foreground">
              <GraduationCap className="h-8 w-8" />
            </div>
            <CardTitle className="text-3xl">Welcome to your workspace</CardTitle>
            <CardDescription className="mt-2 leading-6">
              Sign in with your registered email or phone number to continue.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit} className="space-y-5">
              <div className="space-y-2">
                <Label htmlFor="login-identifier">Email or phone</Label>
                <div className="relative">
                  <UserRound className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                  <Input
                    id="login-identifier"
                    type="text"
                    autoComplete="username"
                    required
                    autoFocus
                    value={identifier}
                    onChange={(event) => setIdentifier(event.target.value)}
                    className="pl-9"
                    placeholder="admin@hti.com or 0630000000"
                  />
                </div>
              </div>
              <div className="space-y-2">
                <Label htmlFor="login-password">Password</Label>
                <div className="relative">
                  <LockKeyhole className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                  <Input
                    id="login-password"
                    type={showPassword ? "text" : "password"}
                    autoComplete="current-password"
                    required
                    minLength={6}
                    value={password}
                    onChange={(event) => setPassword(event.target.value)}
                    className="px-9"
                  />
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    className="absolute right-0 top-0"
                    onClick={() => setShowPassword((visible) => !visible)}
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    <span className="sr-only">{showPassword ? "Hide" : "Show"} password</span>
                  </Button>
                </div>
              </div>
              <Button
                type="submit"
                className="w-full"
                disabled={isSubmitting || !identifier.trim() || password.length < 6}
              >
                {isSubmitting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                {isSubmitting ? "Signing in..." : "Sign in"}
              </Button>
            </form>
            <Button asChild variant="outline" className="mt-4 w-full text-primary">
              <Link to="/student-results">
                <GraduationCap />
                View Student Results
              </Link>
            </Button>
          </CardContent>
        </Card>
      </div>
    </main>
  );
}
