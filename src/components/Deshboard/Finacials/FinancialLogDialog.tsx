import { useEffect, useRef, useState } from "react";
import Cookies from "js-cookie";
import { toast } from "sonner";
import { AlertCircle, FileSpreadsheet, Loader2, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useAppSelector } from "@/hooks/useRedux";
import type { RootState } from "@/redux/store";

const TABS = [
  ["Project Financials", "payments, consultation fees, invoices and refunds"],
  ["Shop Financials", "orders, refunds, sales tax, cost of goods and Shop expenses"],
  ["Employee Timecards", "approved hours by day, rates and labor cost"],
  ["General Business Expenses", "operating expenses with receipts, plus owner contributions, loans and transfers"],
] as const;

const XLSX_TYPE = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";
/** A year's log is built in seconds; anything past this has gone wrong. */
const TIMEOUT_MS = 120_000;

/** A failure with a message the accountant can act on. */
class LogError extends Error {}

/** What went wrong, in words, from the server's reply. */
async function describeFailure(res: Response, year: number): Promise<string> {
  const body = await res.json().catch(() => null);
  const serverMessage = typeof body?.message === "string" ? body.message : null;
  if (res.status === 401) return "Your session has expired. Please sign in again, then download the log.";
  if (res.status === 403) return "Only the finance team can download the Financial Log.";
  if (res.status === 400) return serverMessage || `${year} can't be downloaded.`;
  if (res.status >= 500)
    return serverMessage || `The server couldn't build the ${year} Financial Log. Please try again in a minute.`;
  return serverMessage || `The Financial Log could not be downloaded (error ${res.status}).`;
}

interface FinancialLogDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** First year the firm has books for; the picker starts there. */
  firstYear?: number;
  defaultYear?: number;
}

/**
 * Downloads one calendar year's books as an Excel workbook for the
 * accountant. Every tab ends with a check of its totals against the Financial
 * Summary for that year.
 */
export function FinancialLogDialog({
  open,
  onOpenChange,
  firstYear,
  defaultYear,
}: FinancialLogDialogProps) {
  const currentYear = new Date().getFullYear();
  const start = Math.min(firstYear || currentYear, currentYear);
  const years = Array.from({ length: currentYear - start + 1 }, (_, i) => currentYear - i);
  const [year, setYear] = useState(
    defaultYear && defaultYear >= start && defaultYear <= currentYear ? defaultYear : currentYear,
  );
  const [downloading, setDownloading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const inFlight = useRef<AbortController | null>(null);
  const token = useAppSelector((s: RootState) => s.auth.accessToken) || Cookies.get("accessToken");

  // Closing the dialog abandons a download still in progress.
  useEffect(() => {
    if (!open) {
      inFlight.current?.abort();
      setError(null);
    }
  }, [open]);

  const download = async () => {
    setDownloading(true);
    setError(null);
    const controller = new AbortController();
    inFlight.current = controller;
    let timedOut = false;
    const timer = setTimeout(() => {
      timedOut = true;
      controller.abort();
    }, TIMEOUT_MS);

    try {
      let res: Response;
      try {
        res = await fetch(
          `${import.meta.env.VITE_API_BASE_URL}/financial/financial-log?year=${year}`,
          {
            credentials: "include",
            headers: token ? { Authorization: `Bearer ${token}` } : {},
            signal: controller.signal,
          },
        );
      } catch (err) {
        if (controller.signal.aborted && !timedOut) return; // closed by the user
        throw new LogError(
          timedOut
            ? "The server is taking too long to build the log. Please try again in a minute."
            : (err as Error)?.name === "TypeError"
              ? "Couldn't reach the server. Check your internet connection and try again."
              : "The download was interrupted. Please try again.",
        );
      }
      if (!res.ok) throw new LogError(await describeFailure(res, year));

      // A proxy or login page can answer 200 with HTML; that is not a workbook.
      const type = res.headers.get("Content-Type") || "";
      if (!type.includes(XLSX_TYPE)) {
        throw new LogError("The server sent back something other than the workbook. Please try again.");
      }
      let blob: Blob;
      try {
        blob = await res.blob();
      } catch {
        throw new LogError(
          timedOut
            ? "The server is taking too long to send the log. Please try again in a minute."
            : "The download was interrupted. Please try again.",
        );
      }
      if (blob.size === 0) throw new LogError("The workbook came back empty. Please try again.");
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `architecture-simple-financial-log-${year}.xlsx`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);

      if (res.headers.get("X-Financial-Log-Reconciled") === "false") {
        toast.warning(
          `Financial Log ${year} downloaded, but some totals differ from the Financial Summary. See the reconciliation at the bottom of each tab.`,
          { duration: 10000 },
        );
      } else {
        toast.success(`Financial Log ${year} downloaded. Every total matches the Financial Summary.`);
      }
      onOpenChange(false);
    } catch (err) {
      const message =
        err instanceof LogError
          ? err.message
          : "Something went wrong saving the Financial Log. Please try again.";
      setError(message);
      toast.error(message);
    } finally {
      clearTimeout(timer);
      if (inFlight.current === controller) inFlight.current = null;
      setDownloading(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[480px] bg-white border-0">
        <DialogHeader>
          <DialogTitle>Financial Log</DialogTitle>
          <DialogDescription>
            Download a calendar year&apos;s books as an Excel workbook for your accountant.
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-4 py-2">
          <div className="space-y-2">
            <label htmlFor="financial-log-year" className="text-sm font-medium">
              Year
            </label>
            <Select
              value={String(year)}
              onValueChange={(v) => {
                setYear(Number(v));
                setError(null);
              }}
            >
              <SelectTrigger id="financial-log-year" className="w-56">
                <SelectValue />
              </SelectTrigger>
              <SelectContent className="bg-white border border-gray-200">
                {years.map((y) => (
                  <SelectItem key={y} value={String(y)}>
                    {y}
                    {y === currentYear ? " (year to date)" : ""}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-2">
            <p className="text-sm font-medium">Four tabs</p>
            <ul className="space-y-1.5">
              {TABS.map(([name, detail]) => (
                <li key={name} className="text-sm text-gray-600">
                  <span className="font-medium text-gray-900">{name}</span> — {detail}
                </li>
              ))}
            </ul>
            <p className="text-xs text-gray-500">
              Every transaction is listed with its ID and date, with year-to-date totals, Excel
              formulas, filters and a check against the Financial Summary at the end of each tab.
            </p>
          </div>
          {error && (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2.5 text-sm text-red-700"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}
        </div>
        <DialogFooter>
          <Button variant="outline" className="rounded-full" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button
            onClick={download}
            disabled={downloading}
            className="rounded-full bg-gray-900 text-white hover:bg-black"
          >
            {downloading ? (
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
            ) : error ? (
              <RotateCcw className="mr-2 h-4 w-4" />
            ) : (
              <FileSpreadsheet className="mr-2 h-4 w-4" />
            )}
            {downloading ? "Preparing…" : error ? "Try again" : `Download ${year}`}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
