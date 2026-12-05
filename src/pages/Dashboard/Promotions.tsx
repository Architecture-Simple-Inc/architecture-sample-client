import { useEffect, useState } from "react";
import { HERO_BAND } from "@/components/homeComponent/HeroFeatureItem";
import { useConfirm } from "@/components/ui/useConfirm";
import { Link, useNavigate } from "react-router-dom";
import { toast } from "sonner";
import {
  ArrowLeft,
  Eye,
  Loader2,
  MoreHorizontal,
  Plus,
  Star,
} from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  useArchivePromotionMutation,
  useDeletePromotionMutation,
  useDuplicatePromotionMutation,
  useGetBusinessTimezoneQuery,
  useGetPromotionsQuery,
  useSetFeaturedPromotionMutation,
  useUnarchivePromotionMutation,
} from "@/redux/api/promotionApi";
import { useDashboardAccess } from "@/hooks/useDashboardAccess";
import type { Promotion } from "@/types/promotion";
import PromotionCard from "@/components/promotions/PromotionCard";
import {
  limitLabel,
  progressLabel,
  statusClass,
  statusLabel,
  toPublicPreview,
  TYPE_LABEL,
} from "@/components/promotions/promotionLabels";
import { errorMessage } from "@/lib/errorMessage";

const WRITERS = ["SUPER_ADMIN", "ADMIN"];
const LIVE = ["SCHEDULED", "ACTIVE"];

/**
 * Run a menu action once the "..." menu has finished closing. Opening a window
 * (the preview, a confirmation) while the menu is still closing left the page
 * locked against clicks after that window closed, until a refresh: the two
 * overlays handed the page's click lock back and forth and it was never
 * released.
 */
const afterMenuCloses = (fn: () => void) => setTimeout(fn, 0);

/**
 * Belt and braces for the same lock: once every window is closed, make sure
 * the page takes clicks again.
 */
const releasePageLock = () =>
  setTimeout(() => {
    if (!document.querySelector('[role="dialog"], [role="alertdialog"]')) {
      document.body.style.pointerEvents = "";
    }
  }, 300);

/**
 * Media → Homepage → Promotions: every promotion, which one holds the
 * homepage space, and how each is doing.
 */
export default function Promotions() {
  const { confirm, dialog: confirmDialog } = useConfirm();
  const navigate = useNavigate();
  const { user } = useDashboardAccess();
  const canWrite = WRITERS.includes(user?.role || "");
  const [showArchived, setShowArchived] = useState(false);
  const [preview, setPreview] = useState<Promotion | null>(null);

  const { data: promotions = [], isLoading } = useGetPromotionsQuery(
    showArchived ? { archived: true } : undefined,
  );
  const { data: timeZone = "America/Los_Angeles" } = useGetBusinessTimezoneQuery();

  const [setFeatured] = useSetFeaturedPromotionMutation();
  const [deletePromotion] = useDeletePromotionMutation();
  const [archive] = useArchivePromotionMutation();
  const [unarchive] = useUnarchivePromotionMutation();
  const [duplicate] = useDuplicatePromotionMutation();

  const featured = promotions.find((p) => p.featured);

  const run = async (fn: () => Promise<unknown>, done: string) => {
    try {
      await fn();
      toast.success(done);
    } catch (err) {
      toast.error(errorMessage(err, "Something went wrong."));
    }
  };

  const handleDelete = async (p: Promotion) => {
    const live = LIVE.includes(p.status);
    const note = !p.publishedAt
      ? "This draft will be removed permanently."
      : [
          live &&
            (p.type === "ARCHITECTURAL"
              ? "It ends now: new submissions stop, and anything already submitted stays in review."
              : "It ends now and the regular price returns immediately."),
          p.featured && "It comes off the homepage.",
          "Projects, proposals and orders that used it keep their record of it.",
        ]
          .filter(Boolean)
          .join(" ");
    const ok = await confirm({
      title: `Delete "${p.name}"?`,
      description: note,
      confirmLabel: "Delete promotion",
      destructive: true,
    });
    releasePageLock();
    if (!ok) return;
    run(() => deletePromotion(p.id).unwrap(), "Promotion deleted.");
  };

  // The preview has closed: make sure nothing is left blocking the page.
  useEffect(() => {
    if (!preview) releasePageLock();
  }, [preview]);

  const handleDuplicate = async (p: Promotion) => {
    try {
      const copy = await duplicate(p.id).unwrap();
      toast.success("Copied as a new draft.");
      navigate(`/dashboard/media/promotions/${copy.id}`);
    } catch (err) {
      toast.error(errorMessage(err, "Could not duplicate the promotion."));
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-10 py-4 space-y-5">
      {confirmDialog}
      <div className="space-y-2">
        <Link
          to="/dashboard/media"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-gray-500 hover:text-black"
        >
          <ArrowLeft className="w-3.5 h-3.5" /> Media Center
        </Link>
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h1 className="text-xl font-semibold text-gray-900">
              Homepage Promotions
            </h1>
            <p className="text-xs text-gray-500">
              One promotion at a time can hold the homepage space. Times are in{" "}
              {timeZone.replace(/_/g, " ")}.
            </p>
          </div>
          {canWrite && (
            <Link
              to="/dashboard/media/promotions/new"
              className="inline-flex items-center gap-1.5 bg-black text-white text-sm px-4 py-2 rounded-md hover:bg-gray-800"
            >
              <Plus className="w-4 h-4" /> New promotion
            </Link>
          )}
        </div>
      </div>

      {/* The homepage space */}
      <div className="border border-gray-200 rounded-xl bg-white p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2 text-sm">
          <Star className="w-4 h-4 text-amber-500" />
          <span className="text-gray-600">Homepage space:</span>
          {featured ? (
            <span className="font-medium text-gray-900">
              {featured.name}
              {featured.status === "SCHEDULED" && (
                <span className="text-gray-500 font-normal">
                  {" "}
                  (shows once it starts)
                </span>
              )}
            </span>
          ) : (
            <span className="text-gray-500">
              No promotion featured — featured Shop items show instead.
            </span>
          )}
        </div>
        {featured && canWrite && (
          <button
            type="button"
            onClick={() =>
              run(() => setFeatured(null).unwrap(), "Removed from the homepage.")
            }
            className="text-xs border border-gray-300 rounded-md px-3 py-1.5 hover:bg-gray-50 cursor-pointer"
          >
            Clear homepage space
          </button>
        )}
      </div>

      <div className="flex gap-1 text-sm">
        {[
          { label: "Current", value: false },
          { label: "Archived", value: true },
        ].map((tab) => (
          <button
            key={tab.label}
            type="button"
            onClick={() => setShowArchived(tab.value)}
            className={`px-3 py-1.5 rounded-md cursor-pointer ${
              showArchived === tab.value
                ? "bg-black text-white"
                : "text-gray-600 hover:bg-gray-100"
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      <div className="border border-gray-200 rounded-xl bg-white overflow-x-auto">
        {isLoading ? (
          <div className="flex justify-center py-12">
            <Loader2 className="w-5 h-5 animate-spin text-gray-400" />
          </div>
        ) : promotions.length === 0 ? (
          <p className="text-sm text-gray-500 text-center py-12">
            {showArchived ? "No archived promotions." : "No promotions yet."}
          </p>
        ) : (
          <table className="w-full text-sm min-w-[980px]">
            <thead>
              <tr className="text-left text-xs text-gray-500 border-b border-gray-100">
                <th className="px-4 py-3 font-medium">Promotion</th>
                <th className="px-4 py-3 font-medium">Status</th>
                <th className="px-4 py-3 font-medium">Homepage</th>
                <th className="px-4 py-3 font-medium">Discount</th>
                <th className="px-4 py-3 font-medium">Limit</th>
                <th className="px-4 py-3 font-medium">Progress</th>
                <th className="px-4 py-3 font-medium">Pending</th>
                <th className="px-4 py-3 font-medium">Results</th>
                <th className="px-4 py-3" />
              </tr>
            </thead>
            <tbody>
              {promotions.map((p) => {
                const live = LIVE.includes(p.status) && !p.archivedAt;
                return (
                  <tr
                    key={p.id}
                    className="border-b border-gray-50 last:border-0 hover:bg-gray-50/60"
                  >
                    <td className="px-4 py-3">
                      <Link
                        to={`/dashboard/media/promotions/${p.id}`}
                        className="font-medium text-gray-900 hover:underline"
                      >
                        {p.name}
                      </Link>
                      <p className="text-xs text-gray-500">
                        {p.code} · {TYPE_LABEL[p.type]}
                      </p>
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`inline-block text-xs px-2 py-0.5 rounded-full ${statusClass(p)}`}
                      >
                        {statusLabel(p)}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      {p.featured ? (
                        <span className="inline-flex items-center gap-1 text-xs text-amber-700">
                          <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-500" />
                          Featured
                        </span>
                      ) : (
                        <span className="text-xs text-gray-400">Not featured</span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-gray-700">{p.summary}</td>
                    <td className="px-4 py-3 text-gray-700">
                      {limitLabel(p, timeZone)}
                    </td>
                    <td className="px-4 py-3 text-gray-700">{progressLabel(p)}</td>
                    <td className="px-4 py-3 text-gray-500">
                      {p.type === "ARCHITECTURAL" ? (p.pendingCount ?? "—") : "—"}
                    </td>
                    <td className="px-4 py-3 text-gray-500">
                      {p.resultsCount ?? "—"}
                    </td>
                    <td className="px-4 py-3 text-right">
                      {/* Not modal: a modal menu leaves the page blocked when a
                          window (the preview) opens from it, so the "..."
                          stopped responding after the preview was closed. */}
                      <DropdownMenu modal={false}>
                        <DropdownMenuTrigger
                          className="p-1.5 rounded-md hover:bg-gray-100 cursor-pointer"
                          aria-label={`Actions for ${p.name}`}
                        >
                          <MoreHorizontal className="w-4 h-4" />
                        </DropdownMenuTrigger>
                        <DropdownMenuContent
                          align="end"
                          className="bg-white min-w-44 [&_[role=menuitem]]:cursor-pointer"
                        >
                          <DropdownMenuItem
                            onClick={() =>
                              navigate(`/dashboard/media/promotions/${p.id}`)
                            }
                          >
                            {canWrite ? "Edit" : "Open"}
                          </DropdownMenuItem>
                          <DropdownMenuItem
                            onClick={() => afterMenuCloses(() => setPreview(p))}
                            className="justify-between"
                          >
                            Preview <Eye className="w-3.5 h-3.5" />
                          </DropdownMenuItem>
                          {canWrite && (
                            <>
                              <DropdownMenuSeparator />
                              {live &&
                                (p.featured ? (
                                  <DropdownMenuItem
                                    onClick={() =>
                                      run(
                                        () => setFeatured(null).unwrap(),
                                        "Removed from the homepage.",
                                      )
                                    }
                                  >
                                    Remove from homepage
                                  </DropdownMenuItem>
                                ) : (
                                  <DropdownMenuItem
                                    onClick={() =>
                                      run(
                                        () => setFeatured(p.id).unwrap(),
                                        "Now featured on the homepage.",
                                      )
                                    }
                                  >
                                    Feature on homepage
                                  </DropdownMenuItem>
                                ))}
                              <DropdownMenuItem onClick={() => handleDuplicate(p)}>
                                Duplicate
                              </DropdownMenuItem>
                              {!live &&
                                (p.archivedAt ? (
                                  <DropdownMenuItem
                                    onClick={() =>
                                      run(
                                        () => unarchive(p.id).unwrap(),
                                        "Restored.",
                                      )
                                    }
                                  >
                                    Unarchive
                                  </DropdownMenuItem>
                                ) : (
                                  <DropdownMenuItem
                                    onClick={() =>
                                      run(() => archive(p.id).unwrap(), "Archived.")
                                    }
                                  >
                                    Archive
                                  </DropdownMenuItem>
                                ))}
                              <DropdownMenuSeparator />
                              <DropdownMenuItem
                                onClick={() => afterMenuCloses(() => handleDelete(p))}
                                className="text-red-600 focus:text-red-700"
                              >
                                Delete promotion
                              </DropdownMenuItem>
                            </>
                          )}
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>

      <Dialog open={!!preview} onOpenChange={(open) => !open && setPreview(null)}>
        <DialogContent
          className="sm:max-w-2xl bg-white rounded-xl"
          // The menu item that opened it is gone; don't try to focus it.
          onCloseAutoFocus={(e) => e.preventDefault()}
        >
          <DialogHeader>
            <DialogTitle>Homepage preview — {preview?.name}</DialogTitle>
          </DialogHeader>
          {preview && (
            <div className="space-y-5">
              {(["desktop", "mobile"] as const).map((layout) => (
                <div key={layout}>
                  <p className="text-xs font-medium text-gray-500 mb-1.5 capitalize">{layout}</p>
                  {/* As on the homepage: the band over the top of a photo. */}
                  <div
                    className={`rounded-md overflow-hidden bg-gray-500 ${
                      layout === "mobile" ? "w-[22rem] max-w-full" : ""
                    }`}
                  >
                    <div className={`${HERO_BAND} p-3 pb-8`}>
                      <PromotionCard
                        promotion={toPublicPreview(preview)}
                        layout={layout}
                        interactive={false}
                      />
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
