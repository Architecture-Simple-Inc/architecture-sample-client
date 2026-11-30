import { useMemo, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { Paperclip, Plus, X } from "lucide-react";
import {
  useGetFinancialOverviewQuery,
  useGetOverheadExpensesQuery,
  useCreateOverheadExpenseMutation,
  useUpdateOverheadExpenseMutation,
  useDeleteOverheadExpenseMutation,
  useUploadOverheadReceiptMutation,
  useRemoveOverheadReceiptMutation,
  useLazyGetOverheadReceiptLinkQuery,
  type ExpenseEntryType,
  type OverheadExpense,
} from "@/redux/api/financialApi";
import {
  useCreateShopExpenseMutation,
  useDeleteShopExpenseMutation,
  useGetShopExpensesQuery,
} from "@/redux/api/shopApi";
import { SHOP_EXPENSE_CATEGORIES, type ShopExpenseCategory } from "@/types/catalog";
import { toast } from "sonner";
import { Loader } from "@/components/ui/loader";

interface OverheadExpensesModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

const expenseCategories = [
  { id: "1", name: "Rent & Facilities", description: "Office space, utilities, maintenance" },
  { id: "2", name: "Software & Technology", description: "Licenses, subscriptions, IT equipment" },
  { id: "3", name: "Insurance", description: "Professional liability, property insurance" },
  { id: "4", name: "Professional Development", description: "Training, conferences, certifications" },
  { id: "5", name: "Marketing & Business Development", description: "Advertising, website, client acquisition" },
  { id: "6", name: "Office Expenses", description: "Supplies, equipment, miscellaneous" },
];

/** Sentinel for the free-text category option. Never stored — the typed name is. */
const OTHER_CATEGORY = "__OTHER__";

const CATEGORY_NAMES = expenseCategories.map((c) => c.name);

/** Colours cycled through the Category Breakdown bars. */
const BAR_COLORS = [
  "bg-blue-600",
  "bg-emerald-600",
  "bg-amber-500",
  "bg-purple-600",
  "bg-rose-500",
  "bg-cyan-600",
  "bg-lime-600",
];

/**
 * What an entry is recorded as. A Shop expense lives with the Shop's own
 * books (so it lands in Shop Cost); owner contributions, loans and transfers
 * are kept for the accountant but are never expenses.
 */
type RecordAs = ExpenseEntryType | "SHOP";

const RECORD_AS: { value: RecordAs; label: string; hint: string }[] = [
  { value: "EXPENSE", label: "Business expense", hint: "Counts as overhead in the Financial Summary." },
  { value: "SHOP", label: "Shop expense", hint: "Counts toward Shop Cost in the Financial Summary." },
  { value: "OWNER_CONTRIBUTION", label: "Owner contribution", hint: "Kept for the books. Not an expense, and not counted in overhead." },
  { value: "LOAN", label: "Loan", hint: "Kept for the books. Not an expense, and not counted in overhead." },
  { value: "TRANSFER", label: "Transfer", hint: "Kept for the books. Not an expense, and not counted in overhead." },
];
const ENTRY_LABEL: Record<ExpenseEntryType, string> = {
  EXPENSE: "Business expense",
  OWNER_CONTRIBUTION: "Owner contribution",
  LOAN: "Loan",
  TRANSFER: "Transfer",
};
const PAYMENT_METHODS = ["Card", "Bank transfer / ACH", "Check", "Cash", "Other"];
const NO_METHOD = "__NONE__";
const RECEIPT_TYPES = "image/jpeg,image/png,image/webp,application/pdf";
const MAX_RECEIPT_BYTES = 10 * 1024 * 1024;

/** How much of a single expense lands in one month. */
const monthlyValue = (expense: Pick<OverheadExpense, "amount" | "frequency">) => {
  const amount = Number(expense.amount) || 0;
  switch (expense.frequency) {
    case "monthly":
      return amount;
    // Legacy rows only - semi-annually is no longer offered when adding.
    case "semi-annually":
      return amount / 6;
    case "yearly":
    case "one-time":
      return amount / 12;
    default:
      return 0;
  }
};

const sumBy = (expenses: OverheadExpense[], frequencies: string[]) =>
  expenses
    .filter((e) => frequencies.includes(e.frequency))
    .reduce((sum, e) => sum + (Number(e.amount) || 0), 0);

const usd = (n: number) =>
  n.toLocaleString("en-US", { style: "currency", currency: "USD" });

const today = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};

const showDate = (iso: string | null | undefined) =>
  iso ? new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" }) : "";

type Frequency = OverheadExpense["frequency"];

/** The message an API error carries, if any. */
const apiMessage = (err: unknown) =>
  (err as { data?: { message?: string } } | undefined)?.data?.message;

interface FormState {
  recordAs: RecordAs;
  name: string;
  vendor: string;
  amount: string;
  frequency: Frequency;
  category: string;
  expenseDate: string;
  paymentMethod: string;
  paymentStatus: "PAID" | "UNPAID";
  paidPersonally: boolean;
  receiptLink: string;
  notes: string;
  shopCategory: ShopExpenseCategory;
}

const emptyForm = (): FormState => ({
  recordAs: "EXPENSE",
  name: "",
  vendor: "",
  amount: "",
  frequency: "monthly",
  category: "Rent & Facilities",
  expenseDate: today(),
  paymentMethod: "",
  paymentStatus: "PAID",
  paidPersonally: false,
  receiptLink: "",
  notes: "",
  shopCategory: "MERCHANDISE",
});

export function OverheadExpensesModal({ open, onOpenChange }: OverheadExpensesModalProps) {
  const year = new Date().getFullYear();
  const { data: allEntries = [], isLoading } = useGetOverheadExpensesQuery(undefined, { skip: !open });
  const { data: shopExpensesRes, isLoading: shopLoading } = useGetShopExpensesQuery({ year }, { skip: !open });
  // This year's overhead exactly as the Financial Summary counts it, so the
  // two never disagree.
  const { data: overview } = useGetFinancialOverviewQuery({ scope: "year", year }, { skip: !open });
  const countedThisYear: number = overview?.overhead?.expenses ?? 0;
  const categoryThisYear = useMemo<Record<string, number>>(
    () => overview?.overhead?.categoryBreakdown ?? {},
    [overview],
  );
  const [createExpense, { isLoading: isCreating }] = useCreateOverheadExpenseMutation();
  const [updateExpense, { isLoading: isUpdating }] = useUpdateOverheadExpenseMutation();
  const [deleteExpense] = useDeleteOverheadExpenseMutation();
  const [uploadReceipt, { isLoading: isUploading }] = useUploadOverheadReceiptMutation();
  const [removeReceipt] = useRemoveOverheadReceiptMutation();
  const [getReceiptLink] = useLazyGetOverheadReceiptLinkQuery();
  const [createShopExpense, { isLoading: isCreatingShop }] = useCreateShopExpenseMutation();
  const [deleteShopExpense] = useDeleteShopExpenseMutation();

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<OverheadExpense | null>(null);
  const [customCategory, setCustomCategory] = useState("");
  const [form, setForm] = useState<FormState>(emptyForm);
  const [receiptFile, setReceiptFile] = useState<File | null>(null);
  const fileInput = useRef<HTMLInputElement>(null);

  // Only operating expenses are overhead; the rest is kept for the books.
  const overheadExpenses = allEntries.filter((e) => (e.entryType ?? "EXPENSE") === "EXPENSE");
  const otherEntries = allEntries.filter((e) => (e.entryType ?? "EXPENSE") !== "EXPENSE");
  const shopExpenses = shopExpensesRes?.data ?? [];
  // Stock bought for a product reaches Shop Cost as the items sell, so only
  // the rest counts here.
  const shopExpenseTotal = shopExpenses
    .filter((e) => !e.isStock)
    .reduce((sum, e) => sum + Number(e.amount || 0), 0);

  // What the recurring costs come to each month. One-time costs are not part
  // of it: they are charged once, in their own month.
  const recurring = overheadExpenses.filter((e) => e.frequency !== "one-time");
  const monthlyEquivalent = recurring.reduce((sum, e) => sum + monthlyValue(e), 0);

  const monthlyExpenses = sumBy(overheadExpenses, ["monthly"]);
  const semiAnnualExpenses = sumBy(overheadExpenses, ["semi-annually"]);
  const yearlyExpenses = sumBy(overheadExpenses, ["yearly"]);
  const oneTimeExpenses = sumBy(overheadExpenses, ["one-time"]);

  // What each category was charged this year, as the Financial Summary counts
  // it. Custom "Other" categories appear too.
  const categoryBreakdown = useMemo(
    () =>
      Object.entries(categoryThisYear)
        .map(([name, total]) => ({
          name: name || "Uncategorised",
          total,
          percentage: countedThisYear > 0 ? (total / countedThisYear) * 100 : 0,
        }))
        .sort((a, b) => b.total - a.total),
    [categoryThisYear, countedThisYear],
  );

  const set = <K extends keyof FormState>(key: K, value: FormState[K]) =>
    setForm((f) => ({ ...f, [key]: value }));

  const isOtherCategory = form.category === OTHER_CATEGORY;
  const isShop = form.recordAs === "SHOP";
  const isBusiness = form.recordAs === "EXPENSE";
  const hasStoredReceipt = !!editing?.receiptPublicId;
  const saving = isCreating || isUpdating || isUploading || isCreatingShop;

  const closeForm = () => {
    setFormOpen(false);
    setEditing(null);
    setForm(emptyForm());
    setCustomCategory("");
    setReceiptFile(null);
  };

  const openNew = () => {
    setEditing(null);
    setForm(emptyForm());
    setCustomCategory("");
    setReceiptFile(null);
    setFormOpen(true);
  };

  const openEdit = (expense: OverheadExpense) => {
    const entryType = expense.entryType ?? "EXPENSE";
    // A category outside the preset list was typed in via "Other".
    const isCustom = entryType === "EXPENSE" && !CATEGORY_NAMES.includes(expense.category);
    setEditing(expense);
    setForm({
      recordAs: entryType,
      name: expense.name,
      vendor: expense.vendor ?? "",
      amount: String(Number(expense.amount)),
      frequency: expense.frequency,
      category: entryType !== "EXPENSE" ? "Rent & Facilities" : isCustom ? OTHER_CATEGORY : expense.category,
      expenseDate: (expense.expenseDate ?? expense.createdAt).slice(0, 10),
      paymentMethod: expense.paymentMethod ?? "",
      paymentStatus: expense.paymentStatus ?? "PAID",
      paidPersonally: !!expense.paidPersonally,
      // A stored file is shown on its own; the link box holds typed links only.
      receiptLink: expense.receiptPublicId ? "" : (expense.receiptUrl ?? ""),
      notes: expense.notes ?? "",
      shopCategory: "MERCHANDISE",
    });
    setCustomCategory(isCustom ? expense.category : "");
    setReceiptFile(null);
    setFormOpen(true);
  };

  const pickReceipt = (file: File | undefined) => {
    if (!file) return;
    if (!RECEIPT_TYPES.split(",").includes(file.type)) {
      toast.error("Receipts must be a JPEG, PNG, WebP or PDF file.");
      return;
    }
    if (file.size > MAX_RECEIPT_BYTES) {
      toast.error("Receipts can be up to 10 MB.");
      return;
    }
    setReceiptFile(file);
  };

  const openReceipt = async (expense: OverheadExpense) => {
    if (!expense.receiptPublicId) {
      if (expense.receiptUrl) window.open(expense.receiptUrl, "_blank", "noopener,noreferrer");
      return;
    }
    try {
      const { url } = await getReceiptLink(expense.id).unwrap();
      // A signed download: the browser saves the file and stays on this page.
      window.location.assign(url);
    } catch (err) {
      toast.error(apiMessage(err) || "The receipt could not be opened.");
    }
  };

  const handleSave = async () => {
    const amount = Math.round(Number.parseFloat(form.amount) * 100) / 100;
    const name = form.name.trim();
    if (!name) {
      toast.error(isShop ? "Describe the Shop expense." : "Name the expense.");
      return;
    }
    if (!Number.isFinite(amount) || amount < 0 || (isShop && amount <= 0)) {
      toast.error("Enter an amount.");
      return;
    }

    // Shop expenses are booked with the Shop's own costs.
    if (isShop) {
      if (!form.expenseDate) {
        toast.error("Choose the date of the Shop expense.");
        return;
      }
      try {
        await createShopExpense({
          date: form.expenseDate,
          category: form.shopCategory,
          description: name,
          amount,
        }).unwrap();
        toast.success("Shop expense added — it now counts toward Shop Cost.");
        closeForm();
      } catch (err) {
        toast.error(apiMessage(err) || "Failed to save the Shop expense");
      }
      return;
    }

    const category = isBusiness
      ? isOtherCategory
        ? customCategory.trim()
        : form.category
      : ENTRY_LABEL[form.recordAs as ExpenseEntryType];
    if (isBusiness && isOtherCategory && !category) {
      toast.error("Please name the category");
      return;
    }
    const link = form.receiptLink.trim();
    if (link && !/^https?:\/\//i.test(link)) {
      toast.error("A receipt link must start with http:// or https://");
      return;
    }
    const originalLink = editing && !editing.receiptPublicId ? (editing.receiptUrl ?? "") : "";

    const payload = {
      name,
      amount,
      // Money between the owner and the company happens once.
      frequency: isBusiness ? form.frequency : ("one-time" as const),
      category,
      entryType: form.recordAs as ExpenseEntryType,
      expenseDate: form.expenseDate || null,
      vendor: form.vendor.trim() || null,
      paymentMethod: form.paymentMethod || null,
      paymentStatus: isBusiness ? form.paymentStatus : ("PAID" as const),
      paidPersonally: isBusiness && form.paidPersonally,
      notes: form.notes.trim() || null,
      // Only a link that was actually typed or changed; an uploaded file
      // stays unless replaced.
      ...(!receiptFile && link !== originalLink ? { receiptUrl: link || null } : {}),
    };

    try {
      const saved: OverheadExpense = editing
        ? (await updateExpense({ id: editing.id, ...payload }).unwrap()).data
        : (await createExpense(payload).unwrap()).data;
      if (receiptFile && saved?.id) {
        try {
          await uploadReceipt({ id: saved.id, file: receiptFile }).unwrap();
        } catch (err) {
          toast.error(apiMessage(err) || "Saved, but the receipt could not be uploaded.");
          closeForm();
          return;
        }
      }
      toast.success(editing ? "Entry updated" : isBusiness ? "Expense added" : `${ENTRY_LABEL[form.recordAs as ExpenseEntryType]} recorded`);
      closeForm();
    } catch (err) {
      toast.error(apiMessage(err) || "Failed to save expense");
    }
  };

  const handleDelete = async (expense: OverheadExpense) => {
    if (!confirm(`Delete "${expense.name}"?${expense.receiptUrl ? " Its receipt is deleted too." : ""}`)) return;
    try {
      await deleteExpense(expense.id).unwrap();
      toast.success("Deleted");
    } catch {
      toast.error("Failed to delete expense");
    }
  };

  const handleRemoveReceipt = async () => {
    if (!editing) return;
    try {
      const updated = await removeReceipt(editing.id).unwrap();
      setEditing(updated);
      toast.success("Receipt removed");
    } catch (err) {
      toast.error(apiMessage(err) || "Failed to remove the receipt");
    }
  };

  const handleDeleteShopExpense = async (id: string, description: string) => {
    if (!confirm(`Delete the Shop expense "${description}"?`)) return;
    try {
      await deleteShopExpense(id).unwrap();
      toast.success("Shop expense deleted");
    } catch {
      toast.error("Failed to delete the Shop expense");
    }
  };

  const editIcon = (
    <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M17 3a2.85 2.83 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5Z" /><path d="m15 5 4 4" /></svg>
  );
  const deleteIcon = (
    <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M3 6h18" /><path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6" /><path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2" /><line x1="10" x2="10" y1="11" y2="17" /><line x1="14" x2="14" y1="11" y2="17" /></svg>
  );

  /** The name cell: description with vendor, date and flags beneath. */
  const describe = (expense: OverheadExpense) => (
    <div className="space-y-1">
      <div className="font-medium">{expense.name}</div>
      <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted-foreground font-normal">
        {expense.vendor && <span>{expense.vendor}</span>}
        <span>{showDate(expense.expenseDate ?? expense.createdAt)}</span>
        {expense.paymentStatus === "UNPAID" && (
          <Badge variant="outline" className="border-amber-300 text-amber-700 text-[10px] py-0">Unpaid</Badge>
        )}
        {expense.paidPersonally && (
          <Badge variant="outline" className="text-[10px] py-0">Paid personally</Badge>
        )}
        {expense.receiptUrl && (
          <button
            type="button"
            onClick={() => openReceipt(expense)}
            className="inline-flex items-center gap-0.5 text-blue-700 hover:underline"
            title={expense.receiptFileName || "Receipt"}
          >
            <Paperclip className="h-3 w-3" /> Receipt
          </button>
        )}
      </div>
    </div>
  );

  return (
    <>
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent className="sm:max-w-[1100px] max-h-[80vh] overflow-y-auto bg-white border-0">
          <DialogHeader>
            <DialogTitle>Overhead Expenses Management</DialogTitle>
            <DialogDescription>
              Track and manage all expenses needed to run your architecture firm.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-6 py-4">
            <div className="flex justify-between items-center gap-3">
              <div className="space-y-1">
                <h3 className="text-lg font-medium">Expense List</h3>
                <p className="text-sm text-muted-foreground">
                  {overheadExpenses.length} expenses totaling $
                  {monthlyEquivalent.toLocaleString(undefined, { maximumFractionDigits: 0 })}/month
                </p>
              </div>
              <Button onClick={openNew} className="bg-gray-800 text-white">
                <Plus className="mr-2 h-4 w-4" />
                Add New Expense
              </Button>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              <div className="lg:col-span-2 space-y-6">
                <div className="border border-gray-300 rounded-md overflow-hidden">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead className="w-[40%]">Expense</TableHead>
                        <TableHead className="w-[15%]">Amount</TableHead>
                        <TableHead className="w-[15%]">Frequency</TableHead>
                        <TableHead className="w-[15%]">Category</TableHead>
                        <TableHead className="w-[15%]">Actions</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {isLoading ? (
                        <TableRow>
                          <TableCell colSpan={5}>
                            <Loader fullScreen={false} size={8} />
                          </TableCell>
                        </TableRow>
                      ) : overheadExpenses.length === 0 ? (
                        <TableRow>
                          <TableCell colSpan={5} className="text-center py-6 text-muted-foreground">
                            No expenses added yet. Click "Add New Expense" to get started.
                          </TableCell>
                        </TableRow>
                      ) : (
                        overheadExpenses.map((expense) => (
                          <TableRow key={expense.id}>
                            <TableCell>{describe(expense)}</TableCell>
                            <TableCell>${Number(expense.amount).toLocaleString()}</TableCell>
                            <TableCell>{expense.frequency}</TableCell>
                            <TableCell>
                              <Badge variant="outline" className="font-normal text-nowrap text-center">
                                {expense.category}
                              </Badge>
                            </TableCell>
                            <TableCell>
                              <div className="flex space-x-1">
                                <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => openEdit(expense)}>
                                  {editIcon}
                                </Button>
                                <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => handleDelete(expense)}>
                                  {deleteIcon}
                                </Button>
                              </div>
                            </TableCell>
                          </TableRow>
                        ))
                      )}
                    </TableBody>
                  </Table>
                </div>

                {/* Shop expenses: booked with the Shop, counted in Shop Cost. */}
                <div className="space-y-2">
                  <div className="flex items-baseline justify-between gap-3">
                    <h4 className="text-sm font-semibold">Shop expenses · {year}</h4>
                    <span className="text-xs text-muted-foreground">
                      {usd(shopExpenseTotal)} · counted in Shop Cost
                    </span>
                  </div>
                  <div className="border border-gray-300 rounded-md overflow-hidden">
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead className="w-[18%]">Date</TableHead>
                          <TableHead className="w-[37%]">Description</TableHead>
                          <TableHead className="w-[22%]">Category</TableHead>
                          <TableHead className="w-[15%]">Amount</TableHead>
                          <TableHead className="w-[8%]" />
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {shopLoading ? (
                          <TableRow>
                            <TableCell colSpan={5}>
                              <Loader fullScreen={false} size={8} />
                            </TableCell>
                          </TableRow>
                        ) : shopExpenses.length === 0 ? (
                          <TableRow>
                            <TableCell colSpan={5} className="text-center py-4 text-sm text-muted-foreground">
                              No Shop expenses this year. Add one with "Add New Expense" → Shop expense.
                            </TableCell>
                          </TableRow>
                        ) : (
                          shopExpenses.map((e) => (
                            <TableRow key={e.id}>
                              <TableCell className="text-sm">{showDate(e.date)}</TableCell>
                              <TableCell className="text-sm font-medium">
                                {e.description}
                                {e.isStock && (
                                  <span
                                    title="Counted in Shop Cost as the items sell, not as an expense"
                                    className="block text-[11px] font-normal text-teal-700"
                                  >
                                    Stock for {e.products?.map((p) => p.title).join(", ")}
                                  </span>
                                )}
                              </TableCell>
                              <TableCell className="text-sm">{SHOP_EXPENSE_CATEGORIES[e.category] ?? e.category}</TableCell>
                              <TableCell className="text-sm">{usd(Number(e.amount))}</TableCell>
                              <TableCell>
                                <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => handleDeleteShopExpense(e.id, e.description)}>
                                  {deleteIcon}
                                </Button>
                              </TableCell>
                            </TableRow>
                          ))
                        )}
                      </TableBody>
                    </Table>
                  </div>
                </div>

                {/* Owner contributions, loans and transfers: recorded, never expenses. */}
                {otherEntries.length > 0 && (
                  <div className="space-y-2">
                    <div className="flex items-baseline justify-between gap-3">
                      <h4 className="text-sm font-semibold">Owner contributions, loans &amp; transfers</h4>
                      <span className="text-xs text-muted-foreground">not counted as expenses</span>
                    </div>
                    <div className="border border-gray-300 rounded-md overflow-hidden">
                      <Table>
                        <TableBody>
                          {otherEntries.map((entry) => (
                            <TableRow key={entry.id}>
                              <TableCell className="w-[52%]">{describe(entry)}</TableCell>
                              <TableCell className="w-[18%]">
                                <Badge variant="outline" className="font-normal text-nowrap">
                                  {ENTRY_LABEL[entry.entryType]}
                                </Badge>
                              </TableCell>
                              <TableCell className="w-[15%]">{usd(Number(entry.amount))}</TableCell>
                              <TableCell className="w-[15%]">
                                <div className="flex space-x-1">
                                  <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => openEdit(entry)}>
                                    {editIcon}
                                  </Button>
                                  <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => handleDelete(entry)}>
                                    {deleteIcon}
                                  </Button>
                                </div>
                              </TableCell>
                            </TableRow>
                          ))}
                        </TableBody>
                      </Table>
                    </div>
                  </div>
                )}
              </div>

              <div className="space-y-6">
                <Card className="border-gray-300">
                  <CardHeader className="pb-2">
                    <CardTitle className="text-base">Financial Summary</CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    <div className="space-y-2">
                      <div className="flex justify-between text-sm">
                        <span className="text-muted-foreground">Monthly Expenses:</span>
                        <span className="font-medium">${monthlyExpenses.toLocaleString()}</span>
                      </div>
                      {/* Legacy rows only - the frequency is no longer offered */}
                      {semiAnnualExpenses > 0 && (
                        <div className="flex justify-between text-sm">
                          <span className="text-muted-foreground">Semi-Annual Expenses:</span>
                          <span className="font-medium">${semiAnnualExpenses.toLocaleString()}</span>
                        </div>
                      )}
                      <div className="flex justify-between text-sm">
                        <span className="text-muted-foreground">Yearly Expenses:</span>
                        <span className="font-medium">${yearlyExpenses.toLocaleString()}</span>
                      </div>
                      <div className="flex justify-between text-sm">
                        <span className="text-muted-foreground">One-Time Expenses:</span>
                        <span className="font-medium">${oneTimeExpenses.toLocaleString()}</span>
                      </div>
                      <Separator className="my-2" />
                      <div className="flex justify-between text-sm font-medium">
                        <span>Recurring per Month:</span>
                        <span className="text-blue-600">${monthlyEquivalent.toLocaleString(undefined, { maximumFractionDigits: 0 })}</span>
                      </div>
                      <div className="flex justify-between text-sm font-medium">
                        <span>Counted in {year} so far:</span>
                        <span className="text-blue-600">{overview ? usd(countedThisYear) : "…"}</span>
                      </div>
                      <p className="text-xs text-muted-foreground">
                        Each expense counts in the month it is due: one-time once, yearly once a year,
                        monthly every month from its date.
                      </p>
                      <Separator className="my-2" />
                      <div className="flex justify-between text-sm">
                        <span className="text-muted-foreground">Shop Expenses ({year}):</span>
                        <span className="font-medium">{usd(shopExpenseTotal)}</span>
                      </div>
                    </div>
                  </CardContent>
                </Card>

                <Card className="border-gray-300">
                  <CardHeader className="pb-2">
                    <CardTitle className="text-base">Category Breakdown · {year}</CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    {!overview ? (
                      <p className="text-sm text-muted-foreground italic">Loading…</p>
                    ) : categoryBreakdown.length === 0 ? (
                      <p className="text-sm text-muted-foreground italic">No expenses counted in {year} yet.</p>
                    ) : (
                      categoryBreakdown.map((category, i) => (
                        <div key={category.name} className="space-y-1">
                          <div className="flex justify-between items-center gap-2">
                            <span className="text-sm">{category.name}</span>
                            <span className="text-sm font-medium whitespace-nowrap">
                              {usd(category.total)}
                            </span>
                          </div>
                          <div className="w-full bg-gray-200 rounded-full h-1.5 overflow-hidden">
                            <div
                              className={`${BAR_COLORS[i % BAR_COLORS.length]} h-1.5 rounded-full transition-all`}
                              style={{ width: `${Math.min(100, category.percentage)}%` }}
                            />
                          </div>
                          <p className="text-xs text-muted-foreground">
                            {category.percentage.toFixed(1)}% of {year} expenses
                          </p>
                        </div>
                      ))
                    )}
                  </CardContent>
                </Card>
              </div>
            </div>
          </div>
          <DialogFooter className="mt-2">
            <Button variant="outline" onClick={() => onOpenChange(false)}>Close</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Add/Edit Expense Dialog */}
      <Dialog open={formOpen} onOpenChange={(o) => (o ? setFormOpen(true) : closeForm())}>
        <DialogContent className="sm:max-w-[560px] max-h-[88vh] overflow-y-auto bg-white border-0">
          <DialogHeader>
            <DialogTitle>{editing ? "Edit Entry" : "Add New Expense"}</DialogTitle>
            <DialogDescription>
              {editing ? "Update the details below." : "Enter the details of the expense."}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div className="space-y-2">
              <Label htmlFor="expense-record-as">Record as</Label>
              <Select value={form.recordAs} onValueChange={(v) => set("recordAs", v as RecordAs)}>
                <SelectTrigger id="expense-record-as" className="w-full"><SelectValue /></SelectTrigger>
                <SelectContent className="bg-white border border-gray-200">
                  {/* A Shop expense lives in the Shop's books, so an existing
                      entry cannot be moved there. */}
                  {RECORD_AS.filter((o) => !(editing && o.value === "SHOP")).map((o) => (
                    <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <p className="text-xs text-muted-foreground">
                {RECORD_AS.find((o) => o.value === form.recordAs)?.hint}
              </p>
            </div>

            <div className="space-y-2">
              <Label htmlFor="expense-name">{isShop ? "Description" : isBusiness ? "Expense Name" : "Description"}</Label>
              <Input
                id="expense-name"
                placeholder={isShop ? "e.g. Mailers for T-shirt orders" : isBusiness ? "Enter expense name" : "e.g. Owner capital injection"}
                value={form.name}
                onChange={(e) => set("name", e.target.value)}
              />
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="expense-amount">Amount ($)</Label>
                <Input
                  id="expense-amount"
                  type="number"
                  inputMode="decimal"
                  min="0"
                  step="0.01"
                  placeholder="0.00"
                  value={form.amount}
                  onChange={(e) => set("amount", e.target.value)}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="expense-date">Date</Label>
                <Input
                  id="expense-date"
                  type="date"
                  value={form.expenseDate}
                  onChange={(e) => set("expenseDate", e.target.value)}
                />
              </div>
            </div>

            {isShop ? (
              <div className="space-y-2">
                <Label htmlFor="shop-category">Shop category</Label>
                <Select value={form.shopCategory} onValueChange={(v) => set("shopCategory", v as ShopExpenseCategory)}>
                  <SelectTrigger id="shop-category" className="w-full"><SelectValue /></SelectTrigger>
                  <SelectContent className="bg-white border border-gray-200">
                    {Object.entries(SHOP_EXPENSE_CATEGORIES).map(([value, label]) => (
                      <SelectItem key={value} value={value}>{label}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <p className="text-xs text-muted-foreground">
                  For costs no order carries, such as a production run or packaging. Cost of goods and
                  card fees on orders are already counted automatically.
                </p>
              </div>
            ) : (
              <>
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="expense-vendor">{isBusiness ? "Vendor" : "Counterparty"}</Label>
                    <Input
                      id="expense-vendor"
                      placeholder={isBusiness ? "e.g. Adobe" : "e.g. Owner, bank"}
                      value={form.vendor}
                      onChange={(e) => set("vendor", e.target.value)}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="expense-method">Payment method</Label>
                    <Select
                      value={form.paymentMethod || NO_METHOD}
                      onValueChange={(v) => set("paymentMethod", v === NO_METHOD ? "" : v)}
                    >
                      <SelectTrigger id="expense-method" className="w-full"><SelectValue /></SelectTrigger>
                      <SelectContent className="bg-white border border-gray-200">
                        <SelectItem value={NO_METHOD}>Not set</SelectItem>
                        {PAYMENT_METHODS.map((m) => (
                          <SelectItem key={m} value={m}>{m}</SelectItem>
                        ))}
                        {form.paymentMethod && !PAYMENT_METHODS.includes(form.paymentMethod) && (
                          <SelectItem value={form.paymentMethod}>{form.paymentMethod}</SelectItem>
                        )}
                      </SelectContent>
                    </Select>
                  </div>
                </div>

                {isBusiness && (
                  <>
                    <div className="grid grid-cols-2 gap-4">
                      <div className="space-y-2">
                        <Label htmlFor="expense-frequency">Frequency</Label>
                        <Select value={form.frequency} onValueChange={(v) => set("frequency", v as Frequency)}>
                          <SelectTrigger id="expense-frequency" className="w-full"><SelectValue placeholder="Select frequency" /></SelectTrigger>
                          <SelectContent className="bg-white border border-gray-200">
                            <SelectItem value="monthly">Monthly</SelectItem>
                            <SelectItem value="yearly">Yearly</SelectItem>
                            <SelectItem value="one-time">One-Time</SelectItem>
                            {/* Semi-annually is retired — kept selectable only while
                                editing a legacy row that already uses it. */}
                            {form.frequency === "semi-annually" && (
                              <SelectItem value="semi-annually">Semi-Annually (legacy)</SelectItem>
                            )}
                          </SelectContent>
                        </Select>
                      </div>
                      <div className="space-y-2">
                        <Label htmlFor="expense-status">Status</Label>
                        <Select value={form.paymentStatus} onValueChange={(v) => set("paymentStatus", v as "PAID" | "UNPAID")}>
                          <SelectTrigger id="expense-status" className="w-full"><SelectValue /></SelectTrigger>
                          <SelectContent className="bg-white border border-gray-200">
                            <SelectItem value="PAID">Paid</SelectItem>
                            <SelectItem value="UNPAID">Unpaid (still owed)</SelectItem>
                          </SelectContent>
                        </Select>
                      </div>
                    </div>

                    <div className="space-y-2">
                      <Label htmlFor="expense-category">Category</Label>
                      <Select value={form.category} onValueChange={(v) => set("category", v)}>
                        <SelectTrigger id="expense-category" className="w-full"><SelectValue placeholder="Select category" /></SelectTrigger>
                        <SelectContent className="bg-white border border-gray-300">
                          {expenseCategories.map((category) => (
                            <SelectItem key={category.id} value={category.name}>{category.name}</SelectItem>
                          ))}
                          <SelectItem value={OTHER_CATEGORY}>Other</SelectItem>
                        </SelectContent>
                      </Select>
                      {isOtherCategory ? (
                        <Input
                          autoFocus
                          placeholder="Type the expense category"
                          value={customCategory}
                          onChange={(e) => setCustomCategory(e.target.value)}
                          className="mt-2"
                        />
                      ) : (
                        <p className="text-xs text-muted-foreground mt-1">
                          {expenseCategories.find((cat) => cat.name === form.category)?.description}
                        </p>
                      )}
                    </div>

                    <label className="flex items-start gap-2 text-sm cursor-pointer">
                      <Checkbox
                        checked={form.paidPersonally}
                        onCheckedChange={(v) => set("paidPersonally", v === true)}
                        className="mt-0.5"
                      />
                      <span>
                        Paid personally
                        <span className="block text-xs text-muted-foreground">
                          Paid from the owner's own money — owed back to them.
                        </span>
                      </span>
                    </label>
                  </>
                )}

                <div className="space-y-2">
                  <Label>Receipt</Label>
                  {hasStoredReceipt && !receiptFile && editing && (
                    <div className="flex items-center justify-between gap-2 rounded-md border border-gray-200 px-3 py-2 text-sm">
                      <button
                        type="button"
                        onClick={() => openReceipt(editing)}
                        className="inline-flex min-w-0 items-center gap-1.5 text-blue-700 hover:underline"
                      >
                        <Paperclip className="h-4 w-4 shrink-0" />
                        <span className="truncate">{editing.receiptFileName || "Receipt"}</span>
                      </button>
                      <Button type="button" variant="ghost" size="sm" onClick={handleRemoveReceipt}>
                        Remove
                      </Button>
                    </div>
                  )}
                  {receiptFile ? (
                    <div className="flex items-center justify-between gap-2 rounded-md border border-gray-200 px-3 py-2 text-sm">
                      <span className="inline-flex min-w-0 items-center gap-1.5">
                        <Paperclip className="h-4 w-4 shrink-0" />
                        <span className="truncate">{receiptFile.name}</span>
                      </span>
                      <button type="button" onClick={() => setReceiptFile(null)} aria-label="Remove file">
                        <X className="h-4 w-4 text-gray-500" />
                      </button>
                    </div>
                  ) : (
                    <Button type="button" variant="outline" size="sm" onClick={() => fileInput.current?.click()}>
                      <Paperclip className="mr-1.5 h-4 w-4" />
                      {hasStoredReceipt ? "Replace file" : "Upload file"}
                    </Button>
                  )}
                  <input
                    ref={fileInput}
                    type="file"
                    accept={RECEIPT_TYPES}
                    className="hidden"
                    onChange={(e) => {
                      pickReceipt(e.target.files?.[0]);
                      e.target.value = "";
                    }}
                  />
                  {!receiptFile && !hasStoredReceipt && (
                    <Input
                      placeholder="…or paste a link to the receipt"
                      value={form.receiptLink}
                      onChange={(e) => set("receiptLink", e.target.value)}
                    />
                  )}
                  <p className="text-xs text-muted-foreground">
                    JPEG, PNG, WebP or PDF up to 10 MB. Stored privately and linked from the Financial Log.
                  </p>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="expense-notes">Notes</Label>
                  <Textarea
                    id="expense-notes"
                    rows={2}
                    placeholder="Anything your accountant should know"
                    value={form.notes}
                    onChange={(e) => set("notes", e.target.value)}
                  />
                </div>
              </>
            )}
          </div>
          <DialogFooter className="mt-4">
            <Button variant="outline" onClick={closeForm}>Cancel</Button>
            <Button onClick={handleSave} className="bg-gray-800 text-white cursor-pointer" disabled={saving}>
              {saving ? "Saving…" : editing ? "Update" : isShop ? "Add Shop Expense" : isBusiness ? "Add Expense" : "Record"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
