import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { Loader2 } from "lucide-react";
import { useLazyGetOverheadReceiptLinkQuery } from "@/redux/api/financialApi";

/**
 * Opens an expense receipt from a link in the Financial Log.
 *
 * Stored receipts are private, so the workbook cannot point at the file
 * itself. It points here instead: the dashboard knows who is signed in, asks
 * for a short-lived download link, and hands over. The workbook's links keep
 * working for as long as the receipt exists, and only finance roles can
 * follow them.
 */
export default function ReceiptOpener() {
  const { id = "" } = useParams();
  const [getLink] = useLazyGetOverheadReceiptLinkQuery();
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  useEffect(() => {
    let cancelled = false;
    getLink(id)
      .unwrap()
      .then(({ url }) => {
        if (cancelled) return;
        window.location.replace(url);
        // A stored receipt downloads rather than navigating, which leaves
        // this page showing; say so instead of spinning on.
        setDone(true);
      })
      .catch((err: { status?: number; data?: { message?: string } }) => {
        if (!cancelled) {
          setError(
            err?.status === 403
              ? "Only the finance team can open receipts."
              : err?.data?.message || "This receipt could not be opened.",
          );
        }
      });
    return () => {
      cancelled = true;
    };
  }, [id, getLink]);

  return (
    <div className="flex min-h-[50vh] flex-col items-center justify-center gap-3 p-6 text-center">
      {error ? (
        <>
          <p className="text-sm text-gray-700">{error}</p>
          <Link
            to="/dashboard/financials"
            className="text-sm font-medium text-gray-900 underline underline-offset-4"
          >
            Back to Financials
          </Link>
        </>
      ) : done ? (
        <>
          <p className="text-sm text-gray-700">Your receipt is downloading. You can close this tab.</p>
          <Link
            to="/dashboard/financials"
            className="text-sm font-medium text-gray-900 underline underline-offset-4"
          >
            Go to Financials
          </Link>
        </>
      ) : (
        <>
          <Loader2 className="h-6 w-6 animate-spin text-gray-500" />
          <p className="text-sm text-gray-600">Opening receipt…</p>
        </>
      )}
    </div>
  );
}
