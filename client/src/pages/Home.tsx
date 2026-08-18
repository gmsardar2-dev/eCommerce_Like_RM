import { ProductCard } from "@/components/ProductCard";
import StorefrontLayout from "@/components/StorefrontLayout";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { trpc } from "@/lib/trpc";
import { ArrowRight, BookOpenText, Gift, PackageCheck, SearchCheck, Sparkles, Truck } from "lucide-react";
import { Link, useLocation } from "wouter";

export default function Home() {
  const [, setLocation] = useLocation();
  const { data: categories = [] } = trpc.catalog.categories.useQuery();
  const featured = trpc.catalog.list.useQuery({ featuredOnly: true, page: 1, pageSize: 4, availability: "all", sort: "newest" });
  const newest = trpc.catalog.list.useQuery({ page: 1, pageSize: 8, availability: "all", sort: "newest" });

  return (
    <StorefrontLayout>
      <section className="overflow-hidden border-b border-[#e5e0d7] bg-[#f3eee4]">
        <div className="container grid min-h-[540px] items-center gap-10 py-12 lg:grid-cols-[1.05fr_0.95fr] lg:py-16">
          <div className="relative z-10 max-w-2xl">
            <p className="mb-5 flex items-center gap-2 text-xs font-bold uppercase tracking-[0.2em] text-[#39715a]"><Sparkles className="h-4 w-4" /> The everyday collection</p>
            <h1 className="max-w-xl text-5xl font-semibold leading-[0.98] tracking-[-0.045em] text-[#203128] sm:text-6xl lg:text-7xl">Things to read, write, and keep close.</h1>
            <p className="mt-6 max-w-lg text-base leading-7 text-stone-600 sm:text-lg">Discover well-made books, paper goods, and small objects that make the ordinary feel a little more intentional.</p>
            <div className="mt-8 flex flex-wrap gap-3"><Button onClick={() => setLocation("/catalog")} size="lg" className="rounded-xl bg-[#125c43] px-6 text-white hover:bg-[#0d4935]">Browse the collection <ArrowRight className="ml-2 h-4 w-4" /></Button><Button onClick={() => setLocation("/catalog?availability=in_stock")} variant="outline" size="lg" className="rounded-xl border-[#cfc5b4] bg-transparent px-6">Ready to ship</Button></div>
            <div className="mt-10 flex flex-wrap gap-x-8 gap-y-3 text-sm text-stone-600"><span className="flex items-center gap-2"><Truck className="h-4 w-4 text-[#39715a]" /> Delivery across Bangladesh</span><span className="flex items-center gap-2"><PackageCheck className="h-4 w-4 text-[#39715a]" /> Cash on delivery</span></div>
          </div>
          <div className="relative mx-auto h-[410px] w-full max-w-[500px] lg:h-[460px]">
            <div className="absolute inset-4 rounded-[2.5rem] bg-[#d7e5d5]" />
            <div className="absolute -right-5 top-10 h-44 w-44 rounded-full bg-[#e9c56b]/70 blur-2xl" />
            <div className="absolute bottom-5 left-3 h-32 w-32 rounded-full bg-[#8cc8ab]/70 blur-2xl" />
            <div className="absolute left-[18%] top-7 h-[340px] w-[200px] rotate-[-8deg] rounded-r-lg rounded-l-sm bg-[#243a31] shadow-[18px_26px_34px_rgba(34,44,32,0.23)]"><div className="absolute inset-y-2 left-2 w-1 rounded bg-[#d6ac58]" /><div className="absolute inset-7 flex flex-col justify-between border border-[#62786d] p-5 text-[#f8f0de]"><BookOpenText className="h-8 w-8" /><div><p className="font-serif text-2xl leading-tight">A slower kind of wonder</p><p className="mt-3 text-[9px] uppercase tracking-[0.18em] text-[#becdbd]">The reading list</p></div></div></div>
            <div className="absolute bottom-3 right-[8%] h-[280px] w-[164px] rotate-[10deg] rounded-r-lg rounded-l-sm bg-[#bb7f5a] shadow-[14px_20px_30px_rgba(67,45,31,0.20)]"><div className="absolute inset-y-2 left-2 w-1 rounded bg-[#f0d6a8]" /><div className="absolute inset-6 flex flex-col justify-between border border-[#dca886] p-4 text-[#fff5e5]"><Gift className="h-7 w-7" /><p className="font-serif text-xl leading-tight">Little beautiful things</p></div></div>
            <div className="absolute right-[18%] top-4 h-24 w-28 rotate-[18deg] rounded-2xl border border-white/70 bg-white/65 p-3 shadow-lg backdrop-blur"><p className="font-serif text-base text-[#234a39]">Make room for delight.</p></div>
          </div>
        </div>
      </section>
      <section className="container py-14 sm:py-20">
        <div className="mb-7 flex items-end justify-between"><div><p className="text-xs font-bold uppercase tracking-[0.18em] text-[#39715a]">Browse by mood</p><h2 className="mt-2 text-3xl font-semibold tracking-[-0.03em] sm:text-4xl">A place for every curiosity.</h2></div><Link href="/catalog" className="hidden items-center gap-1 text-sm font-bold text-[#125c43] hover:underline sm:flex">View all <ArrowRight className="h-4 w-4" /></Link></div>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
          {categories.slice(0, 5).map((category, index) => <Link key={category.id} href={`/catalog?category=${encodeURIComponent(category.slug)}`} className="group relative min-h-40 overflow-hidden rounded-2xl border border-[#e5e0d7] bg-white p-5 transition hover:-translate-y-1 hover:shadow-lg"><div className={`absolute inset-x-0 top-0 h-1.5 ${["bg-[#6ea47e]", "bg-[#dfa35a]", "bg-[#7496b8]", "bg-[#b77d7b]", "bg-[#9c8a66]"][index % 5]}`} /><span className="absolute bottom-4 right-4 flex h-9 w-9 items-center justify-center rounded-full bg-[#f0eee7] text-[#125c43] transition group-hover:bg-[#125c43] group-hover:text-white"><ArrowRight className="h-4 w-4" /></span><h3 className="max-w-[9rem] font-serif text-xl font-semibold leading-tight">{category.name}</h3><p className="mt-2 line-clamp-2 text-xs leading-5 text-stone-500">{category.description || "A thoughtful selection to explore."}</p></Link>)}
          {categories.length === 0 ? Array.from({ length: 5 }).map((_, index) => <Skeleton key={index} className="h-40 rounded-2xl bg-[#eee9df]" />) : null}
        </div>
      </section>
      <section className="border-y border-[#e5e0d7] bg-[#fffdfa]"><div className="container py-14 sm:py-20"><div className="mb-8 flex items-end justify-between"><div><p className="text-xs font-bold uppercase tracking-[0.18em] text-[#39715a]">Editor’s shelf</p><h2 className="mt-2 text-3xl font-semibold tracking-[-0.03em] sm:text-4xl">Featured for a reason.</h2></div><Link href="/catalog" className="text-sm font-bold text-[#125c43] hover:underline">Explore all</Link></div><div className="grid grid-cols-2 gap-4 md:grid-cols-4">{featured.isLoading ? Array.from({ length: 4 }).map((_, index) => <Skeleton key={index} className="h-96 rounded-2xl bg-[#eee9df]" />) : featured.data?.items.map(product => <ProductCard key={product.id} product={product} />)}</div>{!featured.isLoading && featured.data?.items.length === 0 ? <div className="rounded-2xl border border-dashed border-[#d8d0c1] px-6 py-12 text-center text-sm text-stone-500">Featured products will appear here as the catalog is curated.</div> : null}</div></section>
      <section className="container py-14 sm:py-20"><div className="grid gap-5 lg:grid-cols-[1.25fr_0.75fr]"><div className="rounded-3xl bg-[#1a4e3c] p-8 text-[#f8f4e9] sm:p-11"><p className="flex items-center gap-2 text-xs font-bold uppercase tracking-[0.18em] text-[#b7d7c4]"><SearchCheck className="h-4 w-4" /> Find your next favourite</p><h2 className="mt-4 max-w-xl text-4xl font-semibold leading-[1.04] tracking-[-0.04em] sm:text-5xl">Not sure where to start?</h2><p className="mt-5 max-w-lg text-sm leading-6 text-[#d4e3d8] sm:text-base">Browse a broad selection, filter by price and availability, and bring home the things you will genuinely use.</p><Button onClick={() => setLocation("/catalog")} className="mt-8 rounded-xl bg-[#f2c761] text-[#1b3d2e] hover:bg-[#f7d984]">Search the catalogue <ArrowRight className="ml-2 h-4 w-4" /></Button></div><div className="rounded-3xl bg-[#ede5d5] p-8 sm:p-11"><p className="text-xs font-bold uppercase tracking-[0.18em] text-[#896d40]">Made simple</p><div className="mt-7 grid gap-6"><div className="flex gap-4"><span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white text-[#125c43]"><BookOpenText className="h-4 w-4" /></span><div><h3 className="font-semibold">Discover</h3><p className="mt-1 text-sm text-stone-600">Find items by category, keyword, price, and availability.</p></div></div><div className="flex gap-4"><span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white text-[#125c43]"><Truck className="h-4 w-4" /></span><div><h3 className="font-semibold">Order</h3><p className="mt-1 text-sm text-stone-600">Checkout with your address and preferred delivery speed.</p></div></div><div className="flex gap-4"><span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white text-[#125c43]"><PackageCheck className="h-4 w-4" /></span><div><h3 className="font-semibold">Receive</h3><p className="mt-1 text-sm text-stone-600">Pay with cash on delivery when your order arrives.</p></div></div></div></div></div></section>
      <section className="container pb-16"><div className="mb-8 flex items-end justify-between"><div><p className="text-xs font-bold uppercase tracking-[0.18em] text-[#39715a]">Just arrived</p><h2 className="mt-2 text-3xl font-semibold tracking-[-0.03em] sm:text-4xl">New on the shelves.</h2></div><Link href="/catalog?sort=newest" className="text-sm font-bold text-[#125c43] hover:underline">See more</Link></div><div className="grid grid-cols-2 gap-4 md:grid-cols-4 lg:grid-cols-4">{newest.data?.items.slice(0, 4).map(product => <ProductCard key={product.id} product={product} />)}</div></section>
    </StorefrontLayout>
  );
}
