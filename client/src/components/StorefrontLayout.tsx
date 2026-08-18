import { useAuth } from "@/_core/hooks/useAuth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { trpc } from "@/lib/trpc";
import { BookOpen, ChevronRight, Heart, Menu, Search, ShoppingBag, UserRound, X } from "lucide-react";
import { FormEvent, ReactNode, useState } from "react";
import { Link, useLocation } from "wouter";

export default function StorefrontLayout({ children }: { children: ReactNode }) {
  const { user, isAuthenticated, loading, logout } = useAuth();
  const [location, setLocation] = useLocation();
  const [query, setQuery] = useState("");
  const [mobileOpen, setMobileOpen] = useState(false);
  const { data: categories = [] } = trpc.catalog.categories.useQuery();
  const { data: cart } = trpc.cart.get.useQuery(undefined, { enabled: isAuthenticated });

  const search = (event: FormEvent) => {
    event.preventDefault();
    const normalized = query.trim();
    setLocation(normalized ? `/catalog?q=${encodeURIComponent(normalized)}` : "/catalog");
    setMobileOpen(false);
  };

  const nav = (
    <nav className="flex items-center gap-1" aria-label="Main navigation">
      <Link href="/catalog" className={`rounded-lg px-3 py-2 text-sm font-medium transition hover:bg-[#f0eee7] hover:text-[#125c43] ${location === "/catalog" ? "text-[#125c43]" : "text-stone-700"}`}>Shop all</Link>
      {categories.slice(0, 5).map(category => (
        <Link key={category.id} href={`/catalog?category=${encodeURIComponent(category.slug)}`} className="rounded-lg px-3 py-2 text-sm font-medium text-stone-700 transition hover:bg-[#f0eee7] hover:text-[#125c43]">{category.name}</Link>
      ))}
    </nav>
  );

  return (
    <div className="min-h-screen bg-[#fcfaf6] text-[#24221f]">
      <div className="border-b border-[#e5e0d7] bg-[#184f3d] text-white">
        <div className="container flex min-h-9 items-center justify-center gap-2 text-center text-[11px] font-medium tracking-[0.08em] sm:justify-between">
          <span>FREE STANDARD DELIVERY ON ORDERS OVER ৳1,500</span>
          <span className="hidden items-center gap-1 text-emerald-100 sm:flex">Cash on delivery available <ChevronRight className="h-3.5 w-3.5" /></span>
        </div>
      </div>
      <header className="sticky top-0 z-30 border-b border-[#e5e0d7] bg-[#fcfaf6]/95 backdrop-blur">
        <div className="container flex h-18 items-center gap-4 py-3 lg:h-20">
          <button aria-label="Open navigation" onClick={() => setMobileOpen(true)} className="rounded-lg p-2 text-stone-700 lg:hidden"><Menu className="h-5 w-5" /></button>
          <Link href="/" className="flex shrink-0 items-center gap-2.5 text-[#184f3d]">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#184f3d] text-white shadow-sm"><BookOpen className="h-5 w-5" /></span>
            <span className="font-serif text-xl font-bold tracking-tight sm:text-2xl">Page & Pine</span>
          </Link>
          <div className="hidden flex-1 lg:block">{nav}</div>
          <form onSubmit={search} className="hidden max-w-md flex-1 xl:block">
            <label className="sr-only" htmlFor="global-search">Search the catalogue</label>
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-stone-400" />
              <Input id="global-search" value={query} onChange={event => setQuery(event.target.value)} className="h-10 rounded-xl border-[#ddd7cd] bg-white pl-9 text-sm shadow-none focus-visible:ring-[#125c43]" placeholder="Search books, stationery, gifts…" />
            </div>
          </form>
          <div className="ml-auto flex items-center gap-1 sm:gap-2">
            <button onClick={() => setLocation("/catalog")} aria-label="Search catalogue" className="rounded-lg p-2 text-stone-700 hover:bg-[#f0eee7] xl:hidden"><Search className="h-5 w-5" /></button>
            <Link href="/account" aria-label="Account" className="rounded-lg p-2 text-stone-700 hover:bg-[#f0eee7]"><UserRound className="h-5 w-5" /></Link>
            <Link href="/cart" className="relative rounded-lg p-2 text-stone-700 hover:bg-[#f0eee7]" aria-label="Shopping bag">
              <ShoppingBag className="h-5 w-5" />
              {cart?.itemCount ? <span className="absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-[#e6a32b] px-1 text-[9px] font-bold text-stone-900">{cart.itemCount}</span> : null}
            </Link>
            {!loading && !isAuthenticated ? <Button onClick={() => setLocation("/login")} variant="outline" size="sm" className="hidden rounded-lg border-[#cfc8bb] bg-white sm:inline-flex">Sign in</Button> : null}
            {!loading && isAuthenticated ? <button onClick={() => logout()} className="hidden rounded-lg px-2 py-2 text-xs font-semibold text-stone-500 hover:text-[#125c43] sm:inline-block">Sign out</button> : null}
          </div>
        </div>
      </header>
      <main>{children}</main>
      <footer className="mt-20 border-t border-[#ddd6c9] bg-[#ede8dd]">
        <div className="container grid gap-10 py-12 md:grid-cols-[1.4fr_1fr_1fr_1fr]">
          <div><div className="flex items-center gap-2 text-[#184f3d]"><BookOpen className="h-5 w-5" /><span className="font-serif text-xl font-bold">Page & Pine</span></div><p className="mt-3 max-w-sm text-sm leading-6 text-stone-600">A considered online shop for books, paper, and everyday objects worth keeping.</p></div>
          <div><h2 className="font-semibold">Shop</h2><div className="mt-3 grid gap-2 text-sm text-stone-600"><Link href="/catalog">All products</Link><Link href="/cart">Your bag</Link><Link href="/account/orders">Order history</Link></div></div>
          <div><h2 className="font-semibold">Help</h2><div className="mt-3 grid gap-2 text-sm text-stone-600"><span>Cash on delivery</span><span>Delivery & returns</span><span>Contact support</span></div></div>
          <div><h2 className="font-semibold">Secure shopping</h2><p className="mt-3 text-sm leading-6 text-stone-600">Order securely with cash on delivery. Your account data is protected with server-side validation and secure sessions.</p></div>
        </div>
        <div className="border-t border-[#d9d1c3]"><div className="container flex flex-col gap-2 py-4 text-xs text-stone-500 sm:flex-row sm:justify-between"><span>© {new Date().getFullYear()} Page & Pine</span><span>Built for thoughtful commerce</span></div></div>
      </footer>
      {mobileOpen ? <div className="fixed inset-0 z-50 bg-[#1f251f]/35 backdrop-blur-sm lg:hidden"><div className="h-full w-[min(88vw,360px)] bg-[#fcfaf6] p-5 shadow-2xl"><div className="flex items-center justify-between"><Link href="/" onClick={() => setMobileOpen(false)} className="font-serif text-xl font-bold text-[#184f3d]">Page & Pine</Link><button aria-label="Close navigation" onClick={() => setMobileOpen(false)} className="rounded-lg p-2"><X className="h-5 w-5" /></button></div><form onSubmit={search} className="mt-6"><div className="relative"><Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-stone-400" /><Input value={query} onChange={event => setQuery(event.target.value)} className="pl-9" placeholder="Search the catalogue" /></div></form><div className="mt-6 flex flex-col gap-1">{nav}</div><div className="mt-8 border-t border-[#e5e0d7] pt-5">{isAuthenticated ? <><Link href="/account" onClick={() => setMobileOpen(false)} className="flex items-center gap-2 rounded-lg p-3 text-sm font-medium"><UserRound className="h-4 w-4" /> My account</Link>{user?.role === "admin" ? <Link href="/admin" onClick={() => setMobileOpen(false)} className="flex items-center gap-2 rounded-lg p-3 text-sm font-medium"><Heart className="h-4 w-4" /> Store administration</Link> : null}</> : <Button onClick={() => { setMobileOpen(false); setLocation("/login"); }} className="w-full bg-[#125c43]">Sign in to shop</Button>}</div></div></div> : null}
    </div>
  );
}
