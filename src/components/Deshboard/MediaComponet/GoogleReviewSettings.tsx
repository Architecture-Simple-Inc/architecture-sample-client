import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Loader2, Star } from "lucide-react";
import { Switch } from "@/components/ui/switch";
import {
  useGetReviewRequestSettingsQuery,
  useUpdateReviewRequestSettingsMutation,
} from "@/redux/api/adminDashboard/reviewRequestApi";
import { errorMessage } from "@/lib/errorMessage";

/**
 * Where the Google review email points, and whether it goes out on its own
 * when a contract is marked complete. Super admins and admins only.
 */
export default function GoogleReviewSettings({
  embedded = false,
}: {
  /** Inside another box: no border of its own. */
  embedded?: boolean;
}) {
  const { data, isLoading } = useGetReviewRequestSettingsQuery();
  const [update, { isLoading: isSaving }] =
    useUpdateReviewRequestSettingsMutation();
  const [url, setUrl] = useState("");

  useEffect(() => {
    if (data) setUrl(data.googleReviewUrl);
  }, [data]);

  const save = async (patch: { googleReviewUrl?: string; autoSend?: boolean }) => {
    try {
      await update(patch).unwrap();
      toast.success("Google review settings saved.");
    } catch (err) {
      toast.error(errorMessage(err, "Could not save the settings."));
    }
  };

  const dirty = data ? url.trim() !== data.googleReviewUrl : false;

  return (
    <div
      className={
        embedded
          ? "p-5 space-y-4"
          : "bg-white border border-gray-200 rounded-xl p-5 space-y-4"
      }
    >
      <div className="flex items-center gap-2">
        <Star className="w-4 h-4 text-amber-500" />
        <h3 className="text-sm font-semibold text-gray-900">Google Reviews</h3>
      </div>

      {isLoading ? (
        <Loader2 className="w-4 h-4 animate-spin text-gray-400" />
      ) : (
        <>
          <div className="space-y-1.5">
            <label
              htmlFor="google-review-url"
              className="text-xs font-medium text-gray-700"
            >
              Google Business Profile review link
            </label>
            <input
              id="google-review-url"
              type="url"
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              placeholder="https://g.page/r/…/review"
              className="w-full border border-gray-300 rounded-md px-3 py-2 text-sm focus:outline-none focus:ring-1 focus:ring-black"
            />
            <p className="text-[11px] text-gray-500">
              In Google Business Profile, choose “Ask for reviews” and copy the
              link. The email’s button opens it directly.
            </p>
            <button
              type="button"
              disabled={!dirty || isSaving}
              onClick={() => save({ googleReviewUrl: url.trim() })}
              className="mt-1 px-3 py-1.5 text-xs font-medium bg-black text-white rounded-md disabled:bg-gray-300 disabled:cursor-not-allowed cursor-pointer"
            >
              {isSaving ? "Saving…" : "Save link"}
            </button>
          </div>

          <div className="flex items-start justify-between gap-3 pt-3 border-t border-gray-100">
            <div>
              <p className="text-xs font-medium text-gray-700">
                Send automatically
              </p>
              <p className="text-[11px] text-gray-500">
                Email the client once when a contract is marked complete. You
                can always send one manually from the project.
              </p>
            </div>
            <Switch
              checked={data?.autoSend ?? true}
              disabled={isSaving}
              onCheckedChange={(checked) => save({ autoSend: checked })}
            />
          </div>
        </>
      )}
    </div>
  );
}
