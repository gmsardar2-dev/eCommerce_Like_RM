import { useAuth } from "@/_core/hooks/useAuth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { trpc } from "@/lib/trpc";
import { BookOpen, Eye, EyeOff, LockKeyhole, Mail, UserRound } from "lucide-react";
import { FormEvent, useEffect, useState } from "react";
import { Link, useLocation } from "wouter";
import { toast } from "sonner";

function returnPath(location: string) {
  const value = new URLSearchParams(location.split("?")[1] ?? "").get("returnTo");
  return value?.startsWith("/") ? value : "/";
}

export default function Auth({ mode }: { mode: "login" | "register" }) {
  const [location, setLocation] = useLocation();
  const { isAuthenticated, refresh } = useAuth();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const target = returnPath(location);
  const login = trpc.auth.login.useMutation({
    onSuccess: async () => {
      await refresh();
      toast.success("Welcome back");
      setLocation(target);
    },
    onError: error => toast.error(error.message),
  });
  const register = trpc.auth.register.useMutation({
    onSuccess: async () => {
      await refresh();
      toast.success("Your account is ready");
      setLocation(target);
    },
    onError: error => toast.error(error.message),
  });

  useEffect(() => {
    if (isAuthenticated) setLocation(target);
  }, [isAuthenticated, setLocation, target]);

  if (isAuthenticated) return null;

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (mode === "login") login.mutate({ email, password });
    else register.mutate({ name, email, password });
  };
  const busy = login.isPending || register.isPending;

  return (
    <div className="grid min-h-screen bg-[#fcfaf6] lg:grid-cols-[0.9fr_1.1fr]">
      <aside className="relative hidden overflow-hidden bg-[#184f3d] p-10 text-[#f8f4e9] lg:flex lg:flex-col">
        <div className="relative z-10 flex items-center gap-2 font-serif text-2xl font-bold">
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#f1c663] text-[#184f3d]"><BookOpen className="h-5 w-5" /></span>
          Book World
        </div>
        <div className="relative z-10 my-auto">
          <p className="text-xs font-bold uppercase tracking-[0.2em] text-[#b7d7c4]">The considered shop</p>
          <h1 className="mt-4 max-w-md text-5xl font-semibold leading-[1.02] tracking-[-0.05em]">Bring more meaning to the everyday.</h1>
          <p className="mt-6 max-w-sm text-base leading-7 text-[#d5e5db]">Save your bag, keep delivery addresses in one place, and follow every order from checkout to arrival.</p>
        </div>
        <p className="relative z-10 text-sm text-[#b7d7c4]">Cash on delivery. Thoughtful choices. Clear tracking.</p>
        <div className="absolute -bottom-24 -right-24 h-72 w-72 rounded-full bg-[#f1c663]/25 blur-3xl" />
      </aside>
      <main className="flex items-center justify-center p-5 sm:p-10">
        <div className="w-full max-w-md">
          <Link href="/" className="flex items-center gap-2 font-serif text-xl font-bold text-[#184f3d] lg:hidden"><BookOpen className="h-5 w-5" /> Book World</Link>
          <p className="mt-10 text-xs font-bold uppercase tracking-[0.18em] text-[#39715a]">{mode === "login" ? "Welcome back" : "Create an account"}</p>
          <h1 className="mt-3 text-4xl font-semibold tracking-[-0.04em]">{mode === "login" ? "Sign in to continue." : "Start your account."}</h1>
          <p className="mt-3 text-sm leading-6 text-stone-600">{mode === "login" ? "Access your saved bag, addresses, and order history." : "Create an account to save items and check out with cash on delivery."}</p>
          <form onSubmit={submit} className="mt-8 grid gap-5">
            {mode === "register" ? <div><Label htmlFor="name">Full name</Label><div className="relative mt-2"><UserRound className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-stone-400" /><Input id="name" required value={name} onChange={event => setName(event.target.value)} className="h-11 pl-9" autoComplete="name" /></div></div> : null}
            <div><Label htmlFor="email">Email address</Label><div className="relative mt-2"><Mail className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-stone-400" /><Input id="email" required type="email" value={email} onChange={event => setEmail(event.target.value)} className="h-11 pl-9" autoComplete="email" /></div></div>
            <div><Label htmlFor="password">Password</Label><div className="relative mt-2"><LockKeyhole className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-stone-400" /><Input id="password" required type={showPassword ? "text" : "password"} minLength={8} value={password} onChange={event => setPassword(event.target.value)} className="h-11 px-9" autoComplete={mode === "login" ? "current-password" : "new-password"} /><button type="button" onClick={() => setShowPassword(value => !value)} className="absolute right-3 top-1/2 -translate-y-1/2 text-stone-400">{showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}</button></div>{mode === "register" ? <p className="mt-2 text-xs text-stone-500">Use at least 8 characters.</p> : null}</div>
            <Button disabled={busy} className="mt-1 h-11 rounded-xl bg-[#125c43] text-white hover:bg-[#0d4935]">{busy ? "Please wait…" : mode === "login" ? "Sign in" : "Create account"}</Button>
          </form>
          <p className="mt-6 text-center text-sm text-stone-600">{mode === "login" ? <>New here? <Link href={`/register?returnTo=${encodeURIComponent(target)}`} className="font-bold text-[#125c43] hover:underline">Create an account</Link></> : <>Already have an account? <Link href={`/login?returnTo=${encodeURIComponent(target)}`} className="font-bold text-[#125c43] hover:underline">Sign in</Link></>}</p>
          <Link href="/" className="mt-8 block text-center text-sm font-semibold text-stone-500 hover:text-[#125c43]">Return to shop</Link>
        </div>
      </main>
    </div>
  );
}
