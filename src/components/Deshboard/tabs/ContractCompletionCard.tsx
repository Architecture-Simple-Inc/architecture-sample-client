import { useState } from "react";
import { toast } from "sonner";
import {
  CheckCircle2,
  Eye,
  Loader2,
  Mail,
  MailWarning,
  Send,
  Star,
} from "lucide-react";
import type { ProjectRequest } from "@/redux/api/adminDashboard/proposalApi";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useUpdateProjectRequestStatusMutation } from "@/redux/api/adminDashboard/proposalApi";
import {
  useGetReviewRequestQuery,
  useLazyGetReviewRequestPreviewQuery,
  useSendReviewRequestMutation,
} from "@/redux/api/adminDashboard/reviewRequestApi";
import { errorMessage } from "@/lib/errorMessage";

/** Statuses the backend allows a move to COMPLETED from. */
const COMPLETABLE = ["SCHEDULED", "ACTIVE"];

const formatDateTime = (value?: string | null) =>
  value
    ? new Date(value).toLocaleString("en-US", {
        month: "short",
        day: "numeric",
        year: "numeric",
        hour: "numeric",
        minute: "2-digit",
      })
    : "—";

/**
 * Closing out a contract, and the Google review invitation that follows it.
 *
 * Marking the contract complete is the only trigger for the automatic review
 * email (never estimated dates), so the two live together. Shown to the roles
 * that may change a project's status.
 */
export default function ContractCompletionCard({
  project,
}: {
  project: ProjectRequest;
}) {
  const isCompleted = project.status === "COMPLETED";
  const canComplete = COMPLETABLE.includes(project.status);

  const [confirmOpen, setConfirmOpen] = useState(false);
  const [previewOpen, setPreviewOpen] = useState(false);

  const [updateStatus, { isLoading: isCompleting }] =
    useUpdateProjectRequestStatusMutation();
  const { data: info, isFetching: isLoadingInfo, refetch } =
    useGetReviewRequestQuery(project.id, { skip: !isCompleted });
  const [loadPreview, { data: preview, isFetching: isLoadingPreview }] =
    useLazyGetReviewRequestPreviewQuery();
  const [sendReview, { isLoading: isSending }] = useSendReviewRequestMutation();

  if (!isCompleted && !canComplete) return null;

  const handleComplete = async () => {
    try {
      await updateStatus({ id: project.id, status: "COMPLETED" }).unwrap();
      toast.success("Contract marked complete.");
      setConfirmOpen(false);
      // The review email is sent in the background; give it a moment, then
      // show its outcome.
      setTimeout(() => refetch(), 2500);
    } catch (err) {
      toast.error(errorMessage(err, "Could not mark the contract complete."));
    }
  };

  const handleSend = async () => {
    try {
      await sendReview(project.id).unwrap();
      toast.success("Review request sent.");
    } catch (err) {
      toast.error(errorMessage(err, "Could not send the review request."));
    }
  };

  const handlePreview = () => {
    setPreviewOpen(true);
    loadPreview(project.id);
  };

  const review = info?.reviewRequest;

  return (
    <div className="border border-gray-200 rounded-xl p-6 bg-white shadow-sm space-y-4">
      <div className="flex items-center gap-2">
        <CheckCircle2 className="w-5 h-5 text-green-600" />
        <h3 className="text-lg font-semibold text-gray-900">
          Contract Completion
        </h3>
      </div>

      {!isCompleted && (
        <>
          <p className="text-sm text-gray-600">
            When all work under the contract is finished, mark it complete. The
            client is then emailed an invitation to review Architecture Simple
            on Google.
          </p>
          <button
            type="button"
            onClick={() => setConfirmOpen(true)}
            className="w-full bg-black text-white text-sm font-medium py-2.5 rounded-md hover:bg-gray-800 transition-colors cursor-pointer"
          >
            Mark Contract Complete
          </button>
        </>
      )}

      {isCompleted && (
        <div className="space-y-3">
          <div className="flex items-center gap-2 text-sm text-gray-700">
            <Star className="w-4 h-4 text-amber-500" />
            <span className="font-medium">Google review request</span>
          </div>

          {isLoadingInfo && !info ? (
            <Loader2 className="w-4 h-4 animate-spin text-gray-400" />
          ) : review?.status === "SENT" ? (
            <div className="rounded-lg bg-green-50 border border-green-100 p-3 text-sm text-green-800 space-y-0.5">
              <p className="flex items-center gap-1.5 font-medium">
                <Mail className="w-4 h-4" /> Sent to {review.recipientEmail}
              </p>
              <p className="text-xs text-green-700">
                First sent {formatDateTime(review.firstSentAt)}
                {review.resendCount > 0 &&
                  ` · resent ${review.resendCount}× (last ${formatDateTime(review.lastSentAt)})`}
              </p>
            </div>
          ) : review?.status === "FAILED" ? (
            <div className="rounded-lg bg-red-50 border border-red-100 p-3 text-sm text-red-800 space-y-0.5">
              <p className="flex items-center gap-1.5 font-medium">
                <MailWarning className="w-4 h-4" /> Not delivered
              </p>
              <p className="text-xs text-red-700">{review.error}</p>
            </div>
          ) : review?.status === "SENDING" ? (
            <p className="text-sm text-gray-500">Sending…</p>
          ) : (
            <p className="text-sm text-gray-500">
              {info?.autoSend === false
                ? "Automatic review emails are turned off. You can send one manually."
                : "No review request has been sent for this project."}
            </p>
          )}

          {info && !info.linkConfigured && (
            <p className="text-xs text-amber-700 bg-amber-50 border border-amber-100 rounded-md p-2">
              No Google review link is set yet. Add it under Media Center →
              Google Reviews before sending.
            </p>
          )}

          <div className="flex gap-2">
            <button
              type="button"
              onClick={handlePreview}
              className="flex-1 inline-flex items-center justify-center gap-1.5 border border-gray-300 text-sm font-medium py-2 rounded-md hover:bg-gray-50 cursor-pointer"
            >
              <Eye className="w-4 h-4" /> Preview
            </button>
            <button
              type="button"
              onClick={handleSend}
              disabled={isSending || !info?.linkConfigured}
              className="flex-1 inline-flex items-center justify-center gap-1.5 bg-black text-white text-sm font-medium py-2 rounded-md hover:bg-gray-800 disabled:bg-gray-300 disabled:cursor-not-allowed cursor-pointer"
            >
              {isSending ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Send className="w-4 h-4" />
              )}
              {review?.status === "SENT" ? "Resend" : "Send"}
            </button>
          </div>
        </div>
      )}

      {/* Confirm completion */}
      <Dialog open={confirmOpen} onOpenChange={setConfirmOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Mark contract complete?</DialogTitle>
            <DialogDescription>
              This closes the contract for “{project.projectName}”. It cannot be
              reopened. The client ({project.email}) will be emailed a Google
              review invitation, unless automatic review emails are turned off.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <button
              type="button"
              onClick={() => setConfirmOpen(false)}
              className="px-4 py-2 text-sm border border-gray-300 rounded-md hover:bg-gray-50 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleComplete}
              disabled={isCompleting}
              className="px-4 py-2 text-sm bg-black text-white rounded-md hover:bg-gray-800 disabled:bg-gray-400 inline-flex items-center gap-1.5 cursor-pointer"
            >
              {isCompleting && <Loader2 className="w-4 h-4 animate-spin" />}
              Mark Complete
            </button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Email preview */}
      <Dialog open={previewOpen} onOpenChange={setPreviewOpen}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>Review request preview</DialogTitle>
            {preview && (
              <DialogDescription>
                To: {preview.to} · Subject: {preview.subject}
              </DialogDescription>
            )}
          </DialogHeader>
          {isLoadingPreview || !preview ? (
            <div className="flex justify-center py-10">
              <Loader2 className="w-5 h-5 animate-spin text-gray-400" />
            </div>
          ) : (
            <>
              {!preview.linkConfigured && (
                <p className="text-xs text-amber-700">
                  Showing a placeholder link — no Google review link is set yet.
                </p>
              )}
              {/* Sandboxed: the email HTML is ours, but it has no business
                  running scripts or navigating the dashboard. */}
              <iframe
                title="Review email preview"
                sandbox=""
                srcDoc={preview.html}
                className="w-full h-[460px] border border-gray-200 rounded-md"
              />
            </>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
