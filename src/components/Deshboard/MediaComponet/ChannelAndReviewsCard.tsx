import { useState } from "react";
import { ExternalLink, Loader2, Pencil } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  useGetYoutubeChannelQuery,
  useUpdateYoutubeChannelMutation,
} from "@/redux/api/adminDashboard/siteSettingsApi";
import { toExternalUrl } from "@/utils/externalUrl";
import GoogleReviewSettings from "./GoogleReviewSettings";

/**
 * The studio's outside channels in one box: the YouTube channel link, then
 * the Google review settings for the accounts that manage them.
 */
export default function ChannelAndReviewsCard({ showReviews }: { showReviews: boolean }) {
  const { data: channelData } = useGetYoutubeChannelQuery();
  const [updateYoutubeChannel, { isLoading: isSavingChannel }] =
    useUpdateYoutubeChannelMutation();
  const savedChannelUrl = channelData?.data?.url || "";
  const [isEditingChannel, setIsEditingChannel] = useState(false);
  const [channelInput, setChannelInput] = useState("");

  /** Passing "" clears the saved channel and puts the Connect button back. */
  const handleSaveChannel = async (override?: string) => {
    const url = (override ?? channelInput).trim();
    try {
      await updateYoutubeChannel({ url }).unwrap();
      toast.success(url ? "Channel link saved" : "Channel link removed");
      setIsEditingChannel(false);
    } catch (error) {
      toast.error(
        (error as { data?: { message?: string } })?.data?.message ||
          "Could not save the channel link",
      );
    }
  };

  return (
    <div className="bg-white border border-gray-200 rounded-xl shadow-lg">
      {/* YouTube Channel. Save a link and the Connect button becomes a
          "Go to Channel" button that opens it. */}
      <div className="p-5">
        <div className="flex items-center justify-between mb-4">
          <h3 className="font-semibold text-gray-600 text-sm">YouTube Channel</h3>
          {savedChannelUrl && !isEditingChannel ? (
            <div className="flex items-center gap-2">
              <a
                href={toExternalUrl(savedChannelUrl) ?? undefined}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 text-xs font-medium px-3 py-1.5 rounded-md border border-gray-300 text-gray-700 hover:bg-gray-50 transition-colors"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                Go to Channel
              </a>
              <button
                type="button"
                onClick={() => {
                  setChannelInput(savedChannelUrl);
                  setIsEditingChannel(true);
                }}
                title="Change channel link"
                className="p-1.5 rounded-md border border-gray-200 text-gray-500 hover:bg-gray-50 hover:text-gray-700 transition-colors cursor-pointer"
              >
                <Pencil className="w-3.5 h-3.5" />
              </button>
            </div>
          ) : (
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                setChannelInput(savedChannelUrl);
                setIsEditingChannel(true);
              }}
              className="text-xs border-gray-300 text-gray-700 bg-transparent cursor-pointer"
            >
              Connect
            </Button>
          )}
        </div>

        {isEditingChannel ? (
          <div className="space-y-2">
            <div className="flex items-center gap-2">
              <Input
                value={channelInput}
                onChange={(e) => setChannelInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    handleSaveChannel();
                  }
                }}
                placeholder="https://youtube.com/@yourchannel"
                className="flex-1 text-xs"
              />
              <Button
                size="sm"
                onClick={() => handleSaveChannel()}
                disabled={isSavingChannel}
                className="text-xs bg-gray-900 text-white hover:bg-black cursor-pointer"
              >
                {isSavingChannel ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : "Save"}
              </Button>
              <button
                type="button"
                onClick={() => setIsEditingChannel(false)}
                className="text-xs text-gray-500 hover:text-gray-700 px-2 cursor-pointer"
              >
                Cancel
              </button>
            </div>
            {savedChannelUrl && (
              <button
                type="button"
                onClick={() => handleSaveChannel("")}
                disabled={isSavingChannel}
                className="text-xs text-red-500 hover:text-red-700 cursor-pointer"
              >
                Remove saved channel
              </button>
            )}
          </div>
        ) : (
          <div className="bg-gray-50 rounded-lg p-4 text-center">
            <p className="text-xs text-gray-500 break-all">
              {savedChannelUrl || "No channel linked yet."}
            </p>
          </div>
        )}
      </div>

      {showReviews && (
        <div className="border-t border-gray-200">
          <GoogleReviewSettings embedded />
        </div>
      )}
    </div>
  );
}
