import { FinancialChart } from "@/components/Deshboard/Finacials/FinancialChart";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  BarChart,
  ChevronRight,
  DollarSign,
  FileSpreadsheet,
  ShoppingBag,
  TrendingUp,
  Users, //Archive, Loader2
  //
} from "lucide-react";
import type { ReactNode } from "react";
import {
  useGetFinancialOverviewQuery,
  // useArchiveCompletedProjectsMutation,
  // useGetArchivedSummaryQuery
} from "@/redux/api/financialApi";
import { useState } from "react";
// import { toast } from "sonner";
import { Loader } from "@/components/ui/loader";
import ScopeSelect from "@/components/Deshboard/Finacials/ScopeSelect";
import { FinancialLogDialog } from "@/components/Deshboard/Finacials/FinancialLogDialog";
import { useCanDownloadFinancialLog } from "@/components/Deshboard/Finacials/financialLogAccess";
import {
  formatCount,
  formatCurrency,
  formatPercent,
  formatSignedCurrency,
} from "@/utils/money";

const CURRENT_YEAR = new Date().getFullYear();

export default function FinancialOverviewTab() {
  // "All Time" is the running total for the whole firm; a year shows only the
  // projects that belong to it (completed that year, or still running since).
  const [scope, setScope] = useState<"all" | "year">("year");
  const [scopeYear, setScopeYear] = useState(CURRENT_YEAR);

  const { data: overview, isLoading } = useGetFinancialOverviewQuery({
    scope,
    year: scopeYear,
  });
  const canDownloadLog = useCanDownloadFinancialLog();
  const [logOpen, setLogOpen] = useState(false);
  // const [archiveCompleted, { isLoading: isArchiving }] = useArchiveCompletedProjectsMutation();
  // const { data: archivedSummary } = useGetArchivedSummaryQuery();
  // const [archiveYear, setArchiveYear] = useState(new Date().getFullYear());

  if (isLoading) return <Loader />;

  const labor = overview?.labor || {
    total: 0,
    totalSalaries: 0,
    totalTaxes: 0,
    totalNetPay: 0,
    employeeCount: 0,
    employees: [],
    utilization: 0,
  };
  const overhead = overview?.overhead || {
    total: 0,
    expenses: 0,
    monthsCounted: 0,
    monthlyAverage: 0,
    monthlyRecurring: 0,
    laborOverhead: 0,
    categoryBreakdown: {},
    expenseCount: 0,
  };
  // A year still in progress counts expenses up to this month only.
  const overheadToDate = (overhead.monthsCounted ?? 12) < 12 && scope === "year";
  const revenue = overview?.revenue || {
    total: 0,
    activeProjectCount: 0,
    completedProjectCount: 0,
  };
  const projectFinancials = overview?.projectFinancials || {
    totalBurned: 0,
    totalProjectOverhead: 0,
    totalStudioOverhead: 0,
    firmBillingRate: 0,
  };
  const profit = overview?.profit || { total: 0, margin: 0 };
  const reimbursable = overview?.reimbursable || {
    total: 0,
    billed: 0,
    clientPaid: 0,
  };

  // The Shop's figures, booked from its orders and expenses. Its revenue is
  // already inside revenue.total; its cost joins the costs below.
  const shop = overview?.shop || {
    orderCount: 0,
    revenue: 0,
    shippingRevenue: 0,
    salesTaxCollected: 0,
    refunds: 0,
    cost: { goods: 0, processingFees: 0, expenses: 0, total: 0 },
    stockPurchases: 0,
    profit: 0,
  };
  const shopCost = shop.cost?.total || 0;
  const hasShop = shop.orderCount > 0 || shopCost > 0;
  // Shop Cost on the panel is what the Shop spent: cost of goods plus its own
  // expenses. Card processing fees are a cost line of their own, so a $1 item
  // reads as $1 rather than $1.33 — the two together are still shop.cost.total,
  // so Total Costs and profit are unchanged.
  const shopGoodsAndExpenses =
    (shop.cost?.goods || 0) + (shop.cost?.expenses || 0);
  const shopProcessing = shop.cost?.processingFees || 0;
  const shopShipping = revenue.shopShipping ?? shop.shippingRevenue ?? 0;
  const shopIncome = (revenue.shopRevenue ?? shop.revenue ?? 0) + shopShipping;

  // Reimbursables are a third cost beside labour and overhead: money laid out
  // on a client's behalf and not yet repaid. It falls back to zero on its own
  // once they settle, which is why the repayment is not counted as revenue.
  const totalCosts =
    labor.total + overhead.total + reimbursable.total + shopCost;

  return (
    <div className="px-3 sm:px-6">
      <FinancialLogDialog
        open={logOpen}
        onOpenChange={setLogOpen}
        firstYear={overview?.scope?.firmStartYear}
        defaultYear={scope === "year" ? scopeYear : undefined}
      />
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <Card className="col-span-1 md:col-span-3 border-gray-50">
          <CardHeader className="pb-2">
            <div className="flex justify-between items-center">
              <div>
                <CardTitle>Financial Summary</CardTitle>
                <CardDescription>
                  Live data from employees, expenses &amp; projects
                </CardDescription>
              </div>
              <div className="flex flex-wrap items-center justify-end gap-2">
                {canDownloadLog && (
                  <button
                    type="button"
                    onClick={() => setLogOpen(true)}
                    className="flex items-center gap-2 bg-gray-50 border border-gray-200 px-3 py-2 rounded-xl text-sm font-bold text-gray-700 hover:bg-gray-900 hover:text-white hover:border-gray-900 transition-colors cursor-pointer"
                  >
                    <FileSpreadsheet size={14} />
                    Financial Log
                  </button>
                )}
                <ScopeSelect
                  scope={scope}
                  year={scopeYear}
                  startYear={overview?.scope?.firmStartYear}
                  onChange={(nextScope, nextYear) => {
                    setScope(nextScope);
                    setScopeYear(nextYear);
                  }}
                />
              </div>
            </div>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-8">
              {/* ─── Profit Section ─── */}
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-semibold flex items-center">
                    <DollarSign className="h-5 w-5 mr-2 text-green-600" />
                    Profit
                  </h3>
                  <span
                    className={`text-sm font-bold ${profit.total >= 0 ? "text-green-600" : "text-red-600"}`}
                  >
                    {formatSignedCurrency(profit.total)}
                  </span>
                </div>
                <div className="space-y-2">
                  {/* Gross Revenue is money received, not money contracted.
                      Every line beneath it is a part of that sum, so the panel
                      adds up on its face — and it matches the monthly chart,
                      which counts the same payments. */}
                  <div className="flex justify-between text-sm">
                    <span>Gross Revenue</span>
                    <span className="font-medium">
                      {formatCurrency(revenue.grossRevenue || revenue.total)}
                    </span>
                  </div>

                  {/* Original contract: what was signed, and what has been
                      paid against it. Consultation fees sit inside the paid
                      figure and can be broken out below. */}
                  <div className="flex justify-between text-sm text-gray-500 pl-3 border-l-2 border-gray-200">
                    <span>Original Contracts</span>
                    <span className="font-medium">
                      {formatCurrency(revenue.contractedOriginal)}
                    </span>
                  </div>
                  <details className="pl-3 border-l-2 border-gray-200 group">
                    <summary className="flex justify-between text-sm cursor-pointer list-none marker:hidden">
                      <span className="flex items-center gap-1">
                        <ChevronRight className="h-3 w-3 transition-transform group-open:rotate-90" />
                        Client Paid
                      </span>
                      <span className="font-medium">
                        {formatCurrency(revenue.originalClientPaid)}
                      </span>
                    </summary>
                    <div className="mt-1 space-y-1 pl-4">
                      <div className="flex justify-between text-xs text-gray-500">
                        <span>Contract Payments</span>
                        <span>
                          {formatCurrency(
                            (revenue.originalClientPaid || 0) -
                              (revenue.consultationFees || 0),
                          )}
                        </span>
                      </div>
                      <div className="flex justify-between text-xs text-gray-500">
                        {/* The net count, not the number collected: fees since
                            refunded are not in the figure beside it, and a
                            count that disagrees with the money invites the
                            division that does not come out. */}
                        <span
                          title={`${revenue.consultationsPaid || 0} collected${
                            revenue.consultationsRefunded
                              ? `, ${revenue.consultationsRefunded} refunded`
                              : ""
                          } × ${formatCurrency(revenue.consultationFeeUsd)}`}
                        >
                          Consultation Fees ({revenue.consultationsNet ?? 0})
                        </span>
                        <span>{formatCurrency(revenue.consultationFees)}</span>
                      </div>
                    </div>
                  </details>

                  {/* Amendments */}
                  <div className="flex justify-between text-sm text-amber-600 pl-3 border-l-2 border-amber-200">
                    <span>Amendments ({revenue.amendmentCount || 0})</span>
                    <span className="font-medium">
                      {formatCurrency(revenue.contractedAmendments)}
                    </span>
                  </div>
                  <div className="flex justify-between text-sm text-amber-600 pl-7">
                    <span>Client Paid</span>
                    <span className="font-medium">
                      {formatCurrency(revenue.amendmentClientPaid)}
                    </span>
                  </div>

                  {/* Invoices — bills outside the contract. Billed raises the
                      amount owed; only what has been paid reaches revenue. */}
                  <div className="flex justify-between text-sm text-sky-700 pl-3 border-l-2 border-sky-200">
                    <span>Invoice Total</span>
                    <span className="font-medium">
                      {formatCurrency(revenue.invoiceBilled)}
                    </span>
                  </div>
                  {/* Broken apart, because only half of it is revenue.
                      Additional services are income and are in the Gross
                      Revenue above; a reimbursement is the firm's own outlay
                      coming back, so it is money received that is not income —
                      it clears the reimbursable line under Cost instead.

                      Shown as one figure, this line claimed more had reached
                      revenue than had, and the lines beneath Gross Revenue
                      stopped summing to it — the same way the consultation
                      fees did before they were split out above. */}
                  <details className="pl-3 border-l-2 border-sky-200 group">
                    <summary className="flex justify-between text-sm text-sky-700 cursor-pointer list-none marker:hidden">
                      <span className="flex items-center gap-1">
                        <ChevronRight className="h-3 w-3 transition-transform group-open:rotate-90" />
                        Client Paid
                      </span>
                      <span className="font-medium">
                        {formatCurrency(revenue.invoiceClientPaid)}
                      </span>
                    </summary>
                    <div className="mt-1 space-y-1 pl-4">
                      <div className="flex justify-between text-xs text-sky-700">
                        <span title="Counts as income, and is included in Gross Revenue above">
                          Additional Services
                        </span>
                        <span>
                          {formatCurrency(
                            revenue.invoiceByType?.additionalService
                              ?.clientPaid ?? revenue.invoiceRevenue,
                          )}
                        </span>
                      </div>
                      <div className="flex justify-between text-xs text-gray-500">
                        <span title="The firm's own outlay being repaid — received, but not income. It clears the reimbursable line under Cost rather than adding to revenue.">
                          Reimbursements Repaid
                        </span>
                        <span>
                          {formatCurrency(
                            revenue.invoiceByType?.reimbursable?.clientPaid ??
                              0,
                          )}
                        </span>
                      </div>
                    </div>
                  </details>
                  <div className="flex justify-between text-sm text-red-600">
                    <span>Approved Refunds</span>
                    <span className="font-medium">
                      -{formatCurrency(revenue.totalRefunds)}
                    </span>
                  </div>
                  {/* The Shop's income, already net of its discounts and
                      refunds and never including sales tax. Added after the
                      project refunds above, so Net Revenue below still adds
                      up on its face. */}
                  {hasShop && (
                    <>
                      <div className="flex justify-between text-sm text-gray-500 pl-3 border-l-2 border-gray-200">
                        <span>Shop Revenue</span>
                        <span className="font-medium">
                          {formatCurrency(revenue.shopRevenue ?? shop.revenue)}
                        </span>
                      </div>
                      {/* Shipping is free now; older orders may still carry it. */}
                      {shopShipping > 0 && (
                        <div className="flex justify-between text-sm text-gray-500 pl-3 border-l-2 border-gray-200">
                          <span>Shop Shipping</span>
                          <span className="font-medium">
                            {formatCurrency(shopShipping)}
                          </span>
                        </div>
                      )}
                    </>
                  )}
                  <div className="flex justify-between text-sm font-bold pt-1 border-t border-gray-100">
                    <span>Net Revenue</span>
                    <span className="font-bold">
                      {formatCurrency(revenue.total)}
                    </span>
                  </div>
                  <div className="flex justify-between text-sm pt-1">
                    <span>Profit Margin</span>
                    <span className="font-medium">
                      {formatPercent(profit.margin)}
                    </span>
                  </div>
                  <div className="flex justify-between text-sm">
                    <span>Active Projects</span>
                    <span className="font-medium">
                      {formatCount(revenue.activeProjectCount)}
                    </span>
                  </div>
                  <div className="flex justify-between text-sm">
                    <span>Completed Projects</span>
                    <span className="font-medium">
                      {formatCount(revenue.completedProjectCount ?? 0)}
                    </span>
                  </div>
                  <div className="flex justify-between text-sm">
                    <span>Total Costs</span>
                    <span className="font-medium">
                      {formatCurrency(totalCosts)}
                    </span>
                  </div>
                </div>
              </div>

              {/* ─── Overhead and Labor, with the Shop beneath them ─── */}
              <div className="lg:col-span-2 space-y-8">
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
                  {/* ─── Overhead Section ─── */}
                  <div className="space-y-4">
                    <div className="flex items-center justify-between">
                      <h3 className="text-sm font-semibold flex items-center">
                        <BarChart className="h-5 w-5 mr-2 text-orange-600" />
                        Overhead
                      </h3>
                      <span className="text-sm font-bold text-orange-600">
                        {formatCurrency(overhead.total)}
                      </span>
                    </div>
                    <div className="space-y-2">
                      <div className="flex justify-between text-sm">
                        <span>Monthly Average</span>
                        <span className="font-medium">
                          {formatCurrency(overhead?.monthlyAverage)}
                        </span>
                      </div>
                      <div className="flex justify-between text-sm">
                        <span>Recurring per Month</span>
                        <span className="font-medium">
                          {formatCurrency(overhead?.monthlyRecurring)}
                        </span>
                      </div>
                      <div className="flex justify-between text-sm">
                        <span>Expense Items</span>
                        <span className="font-medium">
                          {formatCount(overhead?.expenseCount)}
                        </span>
                      </div>
                      <div className="flex justify-between text-sm text-gray-500 italic text-[10px] mt-1">
                        <span>
                          * Each expense counts in the month it is due: one-time
                          once, yearly once a year and monthly every month, from
                          its date{overheadToDate ? ", up to this month" : ""}
                        </span>
                      </div>
                      {/* Shown for reference. These hours are already in
                          Labor, which counts every approved hour, so adding
                          them to Overhead as well would charge them twice. */}
                      <div className="flex justify-between text-sm text-gray-500 pt-1">
                        <span>Labor Overhead</span>
                        <span>
                          {formatCurrency(
                            overhead?.laborOverhead ??
                              projectFinancials?.totalProjectOverhead,
                          )}
                        </span>
                      </div>
                      <div className="flex justify-between text-sm text-gray-500 italic text-[10px] mt-1">
                        <span>
                          * Wage cost of non-billable hours booked to projects.
                          Already part of Labor, so it is not added to Overhead
                        </span>
                      </div>
                    </div>
                    <div className="pt-2">
                      <div className="text-sm font-medium mb-1">
                        Overhead Breakdown
                      </div>
                      <div className="space-y-2">
                        {Object.entries(
                          (overhead.categoryBreakdown || {}) as Record<string, number>,
                        ).map(
                          ([category, amount]) => {
                            const pct =
                              overhead.expenses > 0
                                ? (amount / overhead.expenses) * 100
                                : 0;
                            return (
                              <div key={category} className="space-y-1">
                                <div className="flex justify-between text-xs">
                                  <span>{category}</span>
                                  <span>{formatPercent(pct)}</span>
                                </div>
                                <div className="w-full bg-gray-200 rounded-full h-1.5">
                                  <div
                                    className="bg-orange-500 h-1.5 rounded-full"
                                    style={{ width: `${pct}%` }}
                                  ></div>
                                </div>
                              </div>
                            );
                          },
                        )}
                        {Object.keys(overhead.categoryBreakdown || {}).length ===
                          0 && (
                          <p className="text-xs text-gray-400">No expenses yet</p>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* ─── Labor Section ─── */}
                  <div className="space-y-4">
                    <div className="flex items-center justify-between">
                      <h3 className="text-sm font-semibold flex items-center">
                        <Users className="h-5 w-5 mr-2 text-blue-600" />
                        Labor
                      </h3>
                      <span className="text-sm font-bold text-blue-600">
                        {formatCurrency(labor?.total)}
                      </span>
                    </div>
                    <div className="space-y-2">
                      <div className="flex justify-between text-sm">
                        <span>Total Salaries (Gross)</span>
                        <span className="font-medium">
                          {formatCurrency(labor?.totalSalaries)}
                        </span>
                      </div>
                      <div className="flex justify-between text-sm">
                        <span>Total Taxes</span>
                        <span className="font-medium">
                          {formatCurrency(labor?.totalTaxes)}
                        </span>
                      </div>
                      <div className="flex justify-between text-sm">
                        {/* Headcount is whoever was paid in this window, so a past
                            year keeps its number after someone leaves. */}
                        <span>Employees</span>
                        <span className="font-medium">
                          {formatCount(labor?.employeeCount)}
                        </span>
                      </div>
                      <div className="flex justify-between text-sm">
                        <span>Avg Utilization</span>
                        <span className="font-medium">
                          {formatPercent(labor?.utilization)}
                        </span>
                      </div>
                      <div className="flex justify-between text-sm">
                        <span>% of Net Revenue</span>
                        <span className="font-medium">
                          {formatPercent(
                            revenue.total > 0
                              ? (labor.total / revenue.total) * 100
                              : 0,
                          )}
                        </span>
                      </div>
                    </div>
                    <div className="pt-2">
                      <div className="text-sm font-medium mb-1">
                        Employee Costs
                        <span className="ml-1 text-[10px] font-normal text-gray-400">
                          (Net Pay)
                        </span>
                      </div>
                      <div className="space-y-2 max-h-40 overflow-y-auto">
                        {(labor.employees || []).map((emp: any) => (
                          <div key={emp.id} className="space-y-1">
                            <div className="flex justify-between text-xs">
                              <span>{emp.name}</span>
                              <span>{formatCurrency(emp.totalCost)}</span>
                            </div>
                            <div className="w-full bg-gray-200 rounded-full h-1.5">
                              <div
                                className="bg-blue-500 h-1.5 rounded-full"
                                style={{
                                  width:
                                    labor.total > 0
                                      ? `${(emp.totalCost / labor.total) * 100}%`
                                      : "0%",
                                }}
                              ></div>
                            </div>
                          </div>
                        ))}
                        {(labor.employees || []).length === 0 && (
                          <p className="text-xs text-gray-400">
                            No approved timecards in this period
                          </p>
                        )}
                      </div>
                    </div>
                  </div>
                </div>

                {/* ─── Shop ───
                    From Shop orders and expenses in the same period. Sales
                    tax is held for the state: shown, never counted as
                    revenue, cost or profit. */}
                <div className="space-y-4 pt-6 border-t border-gray-100">
                  <div className="flex items-center justify-between">
                    <h3 className="text-sm font-semibold flex items-center">
                      <ShoppingBag className="h-5 w-5 mr-2 text-teal-600" />
                      Shop
                    </h3>
                    <span className="text-xs text-gray-500">
                      {formatCount(shop.orderCount)} order
                      {shop.orderCount === 1 ? "" : "s"}
                    </span>
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                    <ShopStat
                      label="Shop Revenue"
                      value={formatCurrency(shopIncome)}
                      note={
                        shopShipping > 0
                          ? `incl. ${formatCurrency(shopShipping)} shipping`
                          : "after discounts & refunds, excl. tax"
                      }
                    />
                    <ShopStat
                      label="Shop Cost"
                      value={formatCurrency(shopGoodsAndExpenses)}
                      note="cost of goods + Shop expenses"
                    />
                    <ShopStat
                      label="Shop Profit"
                      value={formatSignedCurrency(shop.profit)}
                      valueClassName={
                        shop.profit >= 0 ? "text-green-600" : "text-red-600"
                      }
                      note={
                        shopProcessing > 0
                          ? `after ${formatCurrency(shopProcessing)} card processing`
                          : "revenue − cost"
                      }
                    />
                    <ShopStat
                      label="Sales Tax Collected"
                      value={formatCurrency(shop.salesTaxCollected)}
                      note="held for the state · not profit or loss"
                    />
                  </div>
                </div>
              </div>

              {/* ─── Financial Health Section ─── */}
              <div className="space-y-4">
                <div className="flex items-center justify-between mt-5">
                  <h3 className="text-lg flex items-center">
                    <TrendingUp className="h-5 w-5 mr-2 text-purple-600" />
                    Financial Health
                  </h3>
                  <span className="text-sm font-bold text-purple-600">
                    {profit.total > 0
                      ? "Good"
                      : profit.total === 0
                        ? "Neutral"
                        : "Attention"}
                  </span>
                </div>

                {/* Project Financials Summary */}
                <div className="bg-gray-50 p-3 rounded-lg border border-gray-100 space-y-2">
                  <div className="text-[10px] font-bold text-gray-400 uppercase tracking-wider">
                    Project Financials (Active)
                  </div>
                  <div className="flex justify-between text-sm">
                    <span>Total Burned</span>
                    <span className="font-bold text-amber-600">
                      {formatCurrency(projectFinancials?.totalBurned)}
                    </span>
                  </div>
                </div>

                <div className="space-y-2">
                  <div className="space-y-1">
                    <div className="flex justify-between text-sm">
                      <span>Revenue vs Costs</span>
                      <span className="font-medium">
                        {(totalCosts > 0
                          ? revenue.total / totalCosts
                          : 0
                        ).toFixed(2)}
                        x
                      </span>
                    </div>
                    <div className="w-full bg-gray-200 rounded-full h-1.5">
                      <div
                        className={`${profit.total > 0 ? "bg-green-500" : "bg-yellow-500"} h-1.5 rounded-full`}
                        style={{
                          width: `${Math.min(totalCosts > 0 ? (revenue.total / totalCosts / 3) * 100 : 0, 100)}%`,
                        }}
                      ></div>
                    </div>
                    <p className="text-xs text-muted-foreground">
                      Revenue to costs ratio
                    </p>
                  </div>

                  <div className="space-y-1">
                    <div className="flex justify-between text-sm">
                      <span>Profit per Project</span>
                      <span className="font-medium">
                        {formatSignedCurrency(
                          revenue.activeProjectCount > 0
                            ? profit.total / revenue.activeProjectCount
                            : 0,
                        )}
                      </span>
                    </div>
                    <div className="w-full bg-gray-200 rounded-full h-1.5">
                      <div
                        className={`${profit.total > 0 ? "bg-green-500" : "bg-yellow-500"} h-1.5 rounded-full`}
                        style={{
                          width: `${Math.min(revenue.total > 0 ? (profit.total / revenue.total) * 100 : 0, 100)}%`,
                        }}
                      ></div>
                    </div>
                    <p className="text-xs text-muted-foreground">
                      Average profit per active project
                    </p>
                  </div>

                  <div className="space-y-1">
                    <div className="flex justify-between text-sm">
                      <span>Cash Reserves</span>
                      <span className="font-medium">
                        {formatSignedCurrency(profit.total)}
                      </span>
                    </div>
                    <div className="w-full bg-gray-200 rounded-full h-1.5">
                      <div
                        className={`${profit.total > 0 ? "bg-green-500" : "bg-red-500"} h-1.5 rounded-full`}
                        style={{
                          width: `${Math.min(profit.total > 0 ? 85 : 20, 100)}%`,
                        }}
                      ></div>
                    </div>
                    <p className="text-xs text-muted-foreground">
                      {/* Months of Expenses = (Gross Profit / Total Cost) × 12 */}
                      {totalCosts > 0
                        ? `${((profit.total / totalCosts) * 12).toFixed(2)} months of expenses`
                        : "Insufficient reserves"}
                    </p>
                  </div>
                </div>

                {/* ─── Cost Breakdown ─── */}
                <div className="pt-2">
                  <div className="text-sm font-medium mb-1">Cost Breakdown</div>
                  <div className="space-y-2">
                    <CostLine
                      label="Overhead"
                      amount={overhead?.total || 0}
                      total={totalCosts}
                      barClassName="bg-orange-500"
                    />
                    <CostLine
                      label="Labor"
                      amount={labor?.total || 0}
                      total={totalCosts}
                      barClassName="bg-blue-500"
                    />
                    <CostLine
                      label="Shop Cost"
                      amount={shopGoodsAndExpenses}
                      total={totalCosts}
                      barClassName="bg-teal-500"
                    >
                      <div className="flex justify-between text-[11px] text-gray-500">
                        <span>Cost of goods</span>
                        <span>{formatCurrency(shop.cost?.goods)}</span>
                      </div>
                      <div className="flex justify-between text-[11px] text-gray-500">
                        <span>Shop expenses</span>
                        <span>{formatCurrency(shop.cost?.expenses)}</span>
                      </div>
                      {/* Stock is costed as it sells (in cost of goods), so
                          the purchase itself is shown but not added. */}
                      {(shop.stockPurchases ?? 0) > 0 && (
                        <div className="flex justify-between text-[11px] text-gray-400 italic">
                          <span>Stock bought (counted as it sells)</span>
                          <span>{formatCurrency(shop.stockPurchases)}</span>
                        </div>
                      )}
                    </CostLine>
                    {/* Card fees on Shop orders. Kept apart from Shop Cost so
                        that reads as what the goods cost. */}
                    {shopProcessing > 0 && (
                      <CostLine
                        label="Payment Processing"
                        amount={shopProcessing}
                        total={totalCosts}
                        barClassName="bg-cyan-500"
                      />
                    )}
                    {/* Shown only while the firm is actually out of pocket.
                        A reimbursable is money laid out for a client, not a
                        cost of running the firm — it returns to zero the
                        moment they repay, and a permanent $0 row here would
                        suggest an expense that does not exist. */}
                    {(reimbursable.total || 0) > 0 && (
                      <CostLine
                        label="Reimbursables"
                        amount={reimbursable.total || 0}
                        total={totalCosts}
                        barClassName="bg-purple-500"
                      >
                        <div className="flex justify-between text-[11px] text-gray-500">
                          <span>Paid on client's behalf</span>
                          <span>{formatCurrency(reimbursable.billed)}</span>
                        </div>
                        <div className="flex justify-between text-[11px] text-gray-500">
                          <span>Repaid by client</span>
                          <span>-{formatCurrency(reimbursable.clientPaid)}</span>
                        </div>
                        <p className="text-[10px] text-gray-400 pt-0.5">
                          Outstanding only — clears once the client repays.
                        </p>
                      </CostLine>
                    )}
                    <div className="flex justify-between text-xs font-semibold pt-1 border-t border-gray-100">
                      <span>Total Costs</span>
                      <span>{formatCurrency(totalCosts)}</span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mt-10">
        <Card className="col-span-1 md:col-span-3 border-gray-50">
          <CardHeader>
            {/* No scope picker here. It drove the same `scope`/`scopeYear` as
                the one on Financial Summary above, so the two always moved
                together — two controls for one setting, which reads as though
                the chart could be scoped independently of the totals it is
                meant to reconcile with. */}
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
              <div>
                <CardTitle>Financial Performance</CardTitle>
                <CardDescription>
                  Monthly breakdown of key financial metrics
                </CardDescription>
              </div>
            </div>
          </CardHeader>
          <CardContent>
            {/* Totals come from the summary above so both panels agree */}
            <FinancialChart
              scope={scope}
              year={scopeYear}
              totals={{
                netRevenue: revenue.total || 0,
                totalCosts,
                totalProfit: profit.total || 0,
                utilization: labor.utilization || 0,
              }}
            />
          </CardContent>
        </Card>
      </div>
      {/* Year-End Archive Section */}
      {/* <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mt-10">
        <Card className="col-span-1 md:col-span-3 border-gray-50">
          <CardHeader>
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
              <div>
                <CardTitle className="flex items-center gap-2">
                  <Archive className="h-5 w-5 text-gray-600" />
                  Year-End Project Archive
                </CardTitle>
                <CardDescription>
                  Completed projects from previous years are automatically archived at midnight daily.
                  Archived projects are excluded from the financial summary above.
                </CardDescription>
              </div>
              <div className="flex flex-wrap items-center gap-3">
                <div className="flex items-center gap-2">
                  <label className="text-xs font-semibold text-gray-500 uppercase tracking-wider">Year</label>
                  <input
                    type="number"
                    value={archiveYear}
                    onChange={(e) => setArchiveYear(parseInt(e.target.value) || new Date().getFullYear())}
                    className="w-20 border border-gray-200 rounded-lg px-3 py-1.5 text-sm font-bold text-center"
                    min={2020}
                    max={2100}
                  />
                </div>
                <button
                  onClick={async () => {
                    try {
                      const result = await archiveCompleted({ year: archiveYear }).unwrap();
                      toast.success(result.message || `Archived ${result.archivedCount} project(s)`);
                    } catch (err: any) {
                      toast.error(err?.data?.message || 'Failed to archive projects');
                    }
                  }}
                  disabled={isArchiving}
                  className="bg-gray-900 text-white px-5 py-2 rounded-xl text-xs font-bold uppercase tracking-wider hover:bg-gray-700 transition-all active:scale-95 disabled:opacity-60 flex items-center gap-2"
                >
                  {isArchiving ? <Loader2 size={14} className="animate-spin" /> : <Archive size={14} />}
                  {isArchiving ? 'Archiving...' : 'Archive Completed'}
                </button>
              </div>
            </div>
          </CardHeader>
          <CardContent>
            {archivedSummary && archivedSummary.count > 0 ? (
              <div className="space-y-4">
                <div className="flex flex-wrap items-center gap-4 sm:gap-6 text-sm">
                  <div className="bg-gray-50 px-4 py-2 rounded-lg border border-gray-100">
                    <span className="text-gray-500 font-medium">Archived Projects: </span>
                    <span className="font-black text-gray-900">{archivedSummary.count}</span>
                  </div>
                  <div className="bg-gray-50 px-4 py-2 rounded-lg border border-gray-100">
                    <span className="text-gray-500 font-medium">Archived Revenue: </span>
                    <span className="font-black text-gray-900">
                      ${archivedSummary.totalRevenue.toLocaleString(undefined, { maximumFractionDigits: 0 })}
                    </span>
                  </div>
                </div>
                <div className="border border-gray-100 rounded-xl overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead className="bg-gray-50">
                      <tr>
                        <th className="px-4 py-3 text-left text-xs font-bold text-gray-500 uppercase tracking-wider">Project</th>
                        <th className="px-4 py-3 text-left text-xs font-bold text-gray-500 uppercase tracking-wider">Client</th>
                        <th className="px-4 py-3 text-left text-xs font-bold text-gray-500 uppercase tracking-wider">Manager</th>
                        <th className="px-4 py-3 text-right text-xs font-bold text-gray-500 uppercase tracking-wider">Amount</th>
                        <th className="px-4 py-3 text-right text-xs font-bold text-gray-500 uppercase tracking-wider">Archived At</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-50">
                      {archivedSummary.projects.map((p: any) => (
                        <tr key={p.id} className="hover:bg-gray-50/50">
                          <td className="px-4 py-3 font-bold text-gray-900">{p.projectName}</td>
                          <td className="px-4 py-3 text-gray-600">{p.clientName}</td>
                          <td className="px-4 py-3 text-gray-600">{p.assignedManager?.name || 'N/A'}</td>
                          <td className="px-4 py-3 text-right font-bold">${p.totalAmount.toLocaleString()}</td>
                          <td className="px-4 py-3 text-right text-gray-500 text-xs">
                            {p.archivedAt ? new Date(p.archivedAt).toLocaleDateString() : 'N/A'}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            ) : (
              <p className="text-sm text-gray-400 italic py-4">No archived projects yet. Completed projects from previous years will appear here.</p>
            )}
          </CardContent>
        </Card>
      </div> */}
    </div>
  );
}

/** One line of the Cost Breakdown: label, amount and its share of all costs. */
function CostLine({
  label,
  amount,
  total,
  barClassName,
  children,
}: {
  label: string;
  amount: number;
  total: number;
  barClassName: string;
  /** Detail lines shown when the row is opened. */
  children?: ReactNode;
}) {
  const pct = total > 0 ? Math.min((amount / total) * 100, 100) : 0;
  return (
    <div className="space-y-1">
      {children ? (
        <details className="group">
          <summary className="flex justify-between text-xs cursor-pointer list-none marker:hidden">
            <span className="flex items-center gap-1">
              <ChevronRight className="h-3 w-3 transition-transform group-open:rotate-90" />
              {label}
            </span>
            <span>{formatCurrency(amount)}</span>
          </summary>
          <div className="mt-1 space-y-1 pl-4">{children}</div>
        </details>
      ) : (
        <div className="flex justify-between text-xs">
          <span>{label}</span>
          <span>{formatCurrency(amount)}</span>
        </div>
      )}
      <div className="w-full bg-gray-200 rounded-full h-1.5">
        <div
          className={`${barClassName} h-1.5 rounded-full`}
          style={{ width: `${pct}%` }}
        ></div>
      </div>
    </div>
  );
}

/** One figure in the Shop panel. */
function ShopStat({
  label,
  value,
  note,
  valueClassName = "",
}: {
  label: string;
  value: string;
  note: string;
  valueClassName?: string;
}) {
  return (
    <div className="min-w-0">
      <p className="text-xs text-gray-500">{label}</p>
      <p className={`text-sm font-semibold ${valueClassName}`}>{value}</p>
      <p className="text-[11px] text-gray-500 leading-snug">{note}</p>
    </div>
  );
}
