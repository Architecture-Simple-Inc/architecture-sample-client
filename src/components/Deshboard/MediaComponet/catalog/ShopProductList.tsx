import { useState } from "react";
import {
  EyeOff,
  Globe,
  ImageIcon,
  MoreVertical,
  Pencil,
  Star,
  Tag,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";
import { errorMessage } from "@/lib/errorMessage";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useCanEdit } from "@/hooks/useDashboardAccess";
import {
  useGetAdminProductsQuery,
  useRemoveProductMutation,
  useUpdateProductMutation,
} from "@/redux/api/catalogApi";
import {
  ITEM_TYPE_LABELS,
  PRODUCT_STATUS_LABELS,
  type AdminProduct,
  type ProductStatus,
} from "@/types/catalog";
import { formatUsd } from "@/lib/catalogUpload";
import ShopProductForm from "./ShopProductForm";
import DiscountCodesDialog from "./DiscountCodesDialog";

const STATUS_STYLE: Record<ProductStatus, string> = {
  ACTIVE: "bg-green-100 text-green-800",
  DRAFT: "bg-yellow-100 text-yellow-800",
  INACTIVE: "bg-gray-200 text-gray-700",
};

/** Every Shop item (drafts and inactive included) with its stock and status. */
export default function ShopProductList() {
  const canEdit = useCanEdit();
  const { data, isLoading } = useGetAdminProductsQuery({ sort: "newest" });
  const [updateProduct] = useUpdateProductMutation();
  const [removeProduct] = useRemoveProductMutation();
  const [editingId, setEditingId] = useState<string | null>(null);
  const [codesOpen, setCodesOpen] = useState(false);

  const products = data?.data ?? [];
  const editing = products.find((p) => p.id === editingId) ?? null;

  const setStatus = async (p: AdminProduct, status: ProductStatus) => {
    try {
      await updateProduct({ id: p.id, data: { status } }).unwrap();
      toast.success(
        status === "ACTIVE"
          ? "Item is live in the Shop."
          : status === "INACTIVE"
            ? "Item deactivated — hidden from the Shop."
            : "Item moved to drafts.",
      );
    } catch (e) {
      toast.error(errorMessage(e, "Could not update the item."));
    }
  };

  const toggleFeatured = async (p: AdminProduct) => {
    try {
      await updateProduct({ id: p.id, data: { isFeatured: !p.isFeatured } }).unwrap();
      toast.success(p.isFeatured ? "Removed from the home page." : "Featured on the home page.");
    } catch (e) {
      toast.error(errorMessage(e, "Could not update the item."));
    }
  };

  const remove = async (p: AdminProduct) => {
    const note =
      p.orderCount > 0
        ? " Its past orders, receipts and reports are kept."
        : "";
    if (!confirm(`Remove "${p.title}" from the Shop?${note}`)) return;
    try {
      await removeProduct(p.id).unwrap();
      toast.success("Item removed.");
    } catch (e) {
      toast.error(errorMessage(e, "Could not remove the item."));
    }
  };

  const toolbar = (
    <div className="flex justify-end">
      <Button
        variant="outline"
        size="sm"
        onClick={() => setCodesOpen(true)}
        className="h-7 text-[11px] border-gray-300 cursor-pointer"
      >
        <Tag className="mr-1 h-3.5 w-3.5" /> Discount codes
      </Button>
      <DiscountCodesDialog open={codesOpen} onOpenChange={setCodesOpen} />
    </div>
  );

  if (isLoading) {
    return <p className="text-center text-sm text-gray-500 py-4">Loading items…</p>;
  }
  if (products.length === 0) {
    return (
      <div className="space-y-3">
        {toolbar}
        <p className="text-center text-sm text-gray-500 py-4">
          No shop items yet. Add one from Create New Media → Shop.
        </p>
      </div>
    );
  }

  return (
    <>
      {toolbar}
      <div className="space-y-3 mt-3">
        {products.map((p) => (
          <div
            key={p.id}
            className="flex items-center gap-3 pb-3 border-b border-gray-100 last:border-b-0"
          >
            <div className="h-12 w-12 shrink-0 rounded bg-gray-100 overflow-hidden flex items-center justify-center">
              {p.images[0] ? (
                <img src={p.images[0].url} alt="" className="h-full w-full object-cover" />
              ) : (
                <ImageIcon className="h-4 w-4 text-gray-400" />
              )}
            </div>
            <div className="flex-1 min-w-0">
              <h3 className="font-semibold text-gray-600 text-sm line-clamp-1 flex items-center gap-1">
                {p.isFeatured && (
                  <Star className="h-3.5 w-3.5 text-amber-500 fill-amber-400 shrink-0" />
                )}
                {p.title}
              </h3>
              <p className="text-xs text-gray-600">
                {ITEM_TYPE_LABELS[p.itemType]} • {formatUsd(p.price)}
                {p.fulfillment === "PHYSICAL"
                  ? ` • ${p.totalInventory} in stock`
                  : ` • ${p.files.length} file${p.files.length === 1 ? "" : "s"}`}
                {p.orderCount > 0 ? ` • ${p.orderCount} sold` : ""}
              </p>
              <div className="flex gap-1 mt-1">
                <Badge className={`text-[10px] ${STATUS_STYLE[p.status]}`}>
                  {PRODUCT_STATUS_LABELS[p.status]}
                </Badge>
                {p.fulfillment === "PHYSICAL" && p.totalInventory === 0 && (
                  <Badge className="text-[10px] bg-red-100 text-red-700">Out of stock</Badge>
                )}
              </div>
            </div>
            {canEdit && (
              <DropdownMenu modal={false}>
                <DropdownMenuTrigger asChild>
                  <Button variant="ghost" size="sm" className="h-8 w-8 p-0 cursor-pointer">
                    <MoreVertical className="h-4 w-4" />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="bg-white">
                  <DropdownMenuItem onClick={() => setEditingId(p.id)} className="cursor-pointer">
                    <Pencil className="mr-2 h-4 w-4 text-blue-600" /> Edit
                  </DropdownMenuItem>
                  {p.status !== "ACTIVE" ? (
                    <DropdownMenuItem onClick={() => setStatus(p, "ACTIVE")} className="cursor-pointer">
                      <Globe className="mr-2 h-4 w-4 text-green-600" /> Publish
                    </DropdownMenuItem>
                  ) : (
                    <DropdownMenuItem onClick={() => setStatus(p, "INACTIVE")} className="cursor-pointer">
                      <EyeOff className="mr-2 h-4 w-4 text-orange-600" /> Deactivate
                    </DropdownMenuItem>
                  )}
                  <DropdownMenuItem onClick={() => toggleFeatured(p)} className="cursor-pointer">
                    <Star className="mr-2 h-4 w-4 text-amber-500" />
                    {p.isFeatured ? "Unfeature" : "Feature on home page"}
                  </DropdownMenuItem>
                  <DropdownMenuItem onClick={() => remove(p)} className="text-red-600 cursor-pointer">
                    <Trash2 className="mr-2 h-4 w-4" /> Remove
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            )}
          </div>
        ))}
      </div>

      <Dialog open={Boolean(editing)} onOpenChange={(o) => !o && setEditingId(null)}>
        <DialogContent className="max-w-2xl max-h-[90vh] flex flex-col bg-white p-0 overflow-y-auto scrollbar-hide">
          <DialogHeader className="p-6 border-b border-gray-200">
            <DialogTitle>Edit Item: {editing?.title}</DialogTitle>
          </DialogHeader>
          <div className="p-6">
            {editing && (
              <ShopProductForm
                key={editing.id}
                product={editing}
                onDone={() => setEditingId(null)}
              />
            )}
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
