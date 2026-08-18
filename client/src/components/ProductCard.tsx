import { useAuth } from "@/_core/hooks/useAuth";
import { trpc } from "@/lib/trpc";
import { formatMoney } from "@/lib/commerce";
import { Button } from "@/components/ui/button";
import { ShoppingBag, Star } from "lucide-react";
import { Link, useLocation } from "wouter";
import { toast } from "sonner";

export type ProductCardData = {
  id: number;
  slug: string;
  name: string;
  brand: string | null;
  shortDescription: string | null;
  priceCents: number;
  compareAtPriceCents: number | null;
  stockQuantity: number;
  averageRating: string | number;
  reviewCount: number;
  primaryImageUrl: string | null;
  category?: { name: string; slug: string };
};

export function ProductCard({ product }: { product: ProductCardData }) {
  const { isAuthenticated } = useAuth();
  const [, setLocation] = useLocation();
  const utils = trpc.useUtils();
  const addToCart = trpc.cart.add.useMutation({
    onSuccess: async () => {
      await utils.cart.get.invalidate();
      toast.success(`${product.name} was added to your bag`);
    },
    onError: error => toast.error(error.message),
  });
  const discount = product.compareAtPriceCents && product.compareAtPriceCents > product.priceCents
    ? Math.round((1 - product.priceCents / product.compareAtPriceCents) * 100)
    : null;

  const addItem = () => {
    if (!isAuthenticated) {
      setLocation(`/login?returnTo=${encodeURIComponent(`/products/${product.slug}`)}`);
      return;
    }
    addToCart.mutate({ productId: product.id, quantity: 1 });
  };

  return (
    <article className="group flex h-full flex-col rounded-2xl border border-[#e5e0d7] bg-white p-3 shadow-[0_1px_0_rgba(61,51,34,0.04)] transition duration-200 hover:-translate-y-1 hover:shadow-[0_18px_38px_rgba(46,38,25,0.10)]">
      <Link href={`/products/${product.slug}`} className="relative block overflow-hidden rounded-xl bg-[#f2eee6]">
        <div className="aspect-[4/5]">
          {product.primaryImageUrl ? (
            <img src={product.primaryImageUrl} alt={product.name} className="h-full w-full object-cover transition duration-300 group-hover:scale-105" />
          ) : (
            <div className="flex h-full w-full items-center justify-center bg-[radial-gradient(circle_at_70%_15%,#d8e8d7_0,transparent_30%),linear-gradient(145deg,#ebe1ca,#f7f4ee)] p-6 text-center font-serif text-xl text-[#365545]">
              {product.name}
            </div>
          )}
        </div>
        {discount ? <span className="absolute left-2 top-2 rounded-full bg-[#125c43] px-2.5 py-1 text-[10px] font-bold tracking-wide text-white">{discount}% OFF</span> : null}
        {product.stockQuantity <= 0 ? <span className="absolute bottom-2 left-2 rounded-full bg-stone-900 px-2.5 py-1 text-[10px] font-bold tracking-wide text-white">OUT OF STOCK</span> : null}
      </Link>
      <div className="flex flex-1 flex-col px-1 pt-4">
        <p className="mb-1 text-[10px] font-semibold uppercase tracking-[0.15em] text-[#668174]">{product.category?.name ?? product.brand ?? "Curated pick"}</p>
        <Link href={`/products/${product.slug}`} className="line-clamp-2 min-h-11 font-serif text-lg leading-[1.2] text-[#24221f] transition hover:text-[#125c43]">{product.name}</Link>
        <p className="mt-1 line-clamp-1 text-xs text-stone-500">{product.brand ?? product.shortDescription ?? ""}</p>
        <div className="mt-3 flex items-center gap-1 text-xs text-stone-500">
          <Star className="h-3.5 w-3.5 fill-[#e6a32b] text-[#e6a32b]" />
          <span className="font-medium text-stone-700">{Number(product.averageRating).toFixed(1)}</span>
          <span>({product.reviewCount})</span>
        </div>
        <div className="mt-2 flex items-baseline gap-2">
          <span className="font-bold text-[#125c43]">{formatMoney(product.priceCents)}</span>
          {product.compareAtPriceCents ? <span className="text-xs text-stone-400 line-through">{formatMoney(product.compareAtPriceCents)}</span> : null}
        </div>
        <Button onClick={addItem} disabled={product.stockQuantity <= 0 || addToCart.isPending} size="sm" className="mt-4 w-full rounded-xl bg-[#125c43] text-white hover:bg-[#0d4935]">
          <ShoppingBag className="mr-2 h-4 w-4" />
          {product.stockQuantity > 0 ? "Add to bag" : "Unavailable"}
        </Button>
      </div>
    </article>
  );
}
