import { jsPDF } from "jspdf";
import { strToU8, zipSync } from "fflate";
import {
  ITEM_TYPE_LABELS,
  type AdminShopOrder,
  type ShopAddress,
  type ShopReport,
} from "@/types/catalog";

const usd = (n: number) =>
  new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(n);
const day = (iso: string | null | undefined) =>
  iso ? new Date(iso).toLocaleDateString("en-US") : "";

const fileStem = (report: ShopReport) =>
  `architecture-simple-shop-${report.period.label.replace(/\s+/g, "_")}`;

function saveBlob(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

const addressLines = (a: ShopAddress | null) =>
  a
    ? [
        a.name,
        a.line1,
        a.line2,
        [a.city, a.state, a.postalCode].filter(Boolean).join(", "),
        a.country,
      ].filter((l): l is string => Boolean(l))
    : [];

// ═══════════════════════════════════════════════════════════════ PDF

/**
 * One PDF holding every receipt for the period, after a cover page with the
 * period's totals. Each receipt starts on its own page.
 */
export function downloadReceiptsPdf(report: ShopReport) {
  buildReceiptsPdf(report).save(`${fileStem(report)}-receipts.pdf`);
}

export function buildReceiptsPdf(report: ShopReport): jsPDF {
  const doc = new jsPDF({ unit: "mm", format: "letter" });
  const W = doc.internal.pageSize.getWidth();
  const H = doc.internal.pageSize.getHeight();
  const M = 18;
  let y = M;

  const ensure = (space: number) => {
    if (y + space > H - M) {
      doc.addPage();
      y = M;
    }
  };
  const text = (s: string, x: number, opts?: { size?: number; bold?: boolean; align?: "left" | "right" | "center" }) => {
    doc.setFont("helvetica", opts?.bold ? "bold" : "normal");
    doc.setFontSize(opts?.size ?? 10);
    doc.text(s, x, y, { align: opts?.align ?? "left" });
  };
  const pair = (label: string, value: string, bold = false) => {
    ensure(6);
    text(label, W - M - 60, { bold });
    text(value, W - M, { bold, align: "right" });
    y += 5.5;
  };

  // ── Cover ──
  text("Architecture Simple Inc.", M, { size: 16, bold: true });
  y += 8;
  text(`Shop receipts — ${report.period.label}`, M, { size: 12 });
  y += 6;
  text(
    `${report.period.fromDay} to ${report.period.toDay} · generated ${new Date(report.generatedAt).toLocaleString("en-US")}`,
    M,
    { size: 9 },
  );
  y += 12;
  const t = report.totals;
  const cover: [string, string][] = [
    ["Orders", String(t.orderCount)],
    ["Sales (after discounts, before refunds)", usd(t.grossSales)],
    ["Discount codes given", usd(t.discounts)],
    ["Promotional savings (included in sales)", usd(t.promotionDiscounts ?? 0)],
    ["Refunds (excluding tax)", usd(t.refunds)],
    ["Shop revenue (net, excluding tax)", usd(t.revenue)],
    ["Shipping charged (net)", usd(t.shippingRevenue)],
    ["Sales tax collected (net) — liability", usd(t.salesTaxCollected)],
    ["Payments received", usd(t.paymentsReceived)],
    ["Refunds paid", usd(t.refundsPaid)],
    ["Net payments received", usd(t.paymentsReceived - t.refundsPaid)],
  ];
  for (const [label, value] of cover) {
    text(label, M);
    text(value, W - M, { align: "right" });
    y += 6;
  }
  if (report.orders.length === 0) {
    y += 6;
    text("No orders in this period.", M, { size: 10 });
  }

  // ── One receipt per order ──
  for (const o of report.orders) {
    doc.addPage();
    y = M;
    text("Architecture Simple Inc.", M, { size: 13, bold: true });
    text("RECEIPT", W - M, { size: 13, bold: true, align: "right" });
    y += 6;
    text("contactus@architecturesimple.com · architecturesimple.com", M, { size: 8 });
    y += 10;

    text(`Order ${o.orderNumber}`, M, { size: 11, bold: true });
    text(`Paid ${day(o.paidAt)}`, W - M, { align: "right" });
    y += 6;
    text(`${o.paymentStatus} · ${o.fulfillmentStatus}`, M, { size: 9 });
    y += 8;

    // Customer and addresses, side by side.
    const startY = y;
    text("Customer", M, { bold: true, size: 9 });
    y += 5;
    for (const line of [o.customerName, o.email, o.phone ?? ""].filter(Boolean)) {
      text(line, M, { size: 9 });
      y += 4.5;
    }
    const leftEnd = y;
    y = startY;
    const addr = o.shippingAddress ?? o.billingAddress;
    if (addr) {
      text(o.shippingAddress ? "Ship to" : "Bill to", W / 2, { bold: true, size: 9 });
      y += 5;
      for (const line of addressLines(addr)) {
        text(line, W / 2, { size: 9 });
        y += 4.5;
      }
    }
    y = Math.max(y, leftEnd) + 6;

    // Items
    doc.setDrawColor(200);
    doc.line(M, y - 4, W - M, y - 4);
    text("Item", M, { bold: true, size: 9 });
    text("Qty", W - M - 45, { bold: true, size: 9, align: "right" });
    text("Amount", W - M, { bold: true, size: 9, align: "right" });
    y += 6;
    for (const i of o.items) {
      const label = [
        i.title,
        [ITEM_TYPE_LABELS[i.itemType], i.size && `Size ${i.size}`, i.color].filter(Boolean).join(" · "),
      ].join("\n");
      const lines = doc.splitTextToSize(label, W - 2 * M - 60) as string[];
      ensure(lines.length * 4.5 + 2);
      doc.setFont("helvetica", "normal");
      doc.setFontSize(9);
      doc.text(lines, M, y);
      text(String(i.quantity), W - M - 45, { size: 9, align: "right" });
      text(usd(i.lineSubtotal), W - M, { size: 9, align: "right" });
      y += lines.length * 4.5 + 2;
    }
    doc.line(M, y - 2, W - M, y - 2);
    y += 4;

    pair("Subtotal", usd(o.subtotal));
    if (o.discount > 0) pair(`Discount${o.discountCode ? ` (${o.discountCode})` : ""}`, `-${usd(o.discount)}`);
    if (o.hasPhysical) pair("Shipping", usd(o.shipping));
    pair("Sales tax", usd(o.tax));
    pair("Total paid", usd(o.total), true);
    if (o.refunded > 0) {
      pair("Refunded", `-${usd(o.refunded)}`);
      pair("Net", usd(o.total - o.refunded), true);
    }
    if (o.trackingNumber) {
      y += 4;
      ensure(6);
      text(
        `Shipped ${day(o.shippedAt)}${o.carrier ? ` via ${o.carrier}` : ""} · Tracking ${o.trackingNumber}`,
        M,
        { size: 8 },
      );
    }
  }

  // Page numbers
  const pages = doc.getNumberOfPages();
  for (let p = 1; p <= pages; p++) {
    doc.setPage(p);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8);
    doc.text(`${p} / ${pages}`, W - M, H - 8, { align: "right" });
  }

  return doc;
}

// ═══════════════════════════════════════════════════════════════ Excel

type Cell =
  | { t: "s"; v: string; bold?: boolean }
  | { t: "n"; v: number; money?: boolean; bold?: boolean }
  | { t: "d"; v: string | null }
  | null;

const s = (v: string, bold = false): Cell => ({ t: "s", v, bold });
const n = (v: number): Cell => ({ t: "n", v });
const m = (v: number, bold = false): Cell => ({ t: "n", v: Math.round(v * 100) / 100, money: true, bold });
const d = (v: string | null): Cell => ({ t: "d", v });

const xml = (str: string) =>
  str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    // Control characters are not allowed in XML 1.0.
    // eslint-disable-next-line no-control-regex
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, "");

const colName = (i: number) => {
  let name = "";
  for (let c = i + 1; c > 0; c = Math.floor((c - 1) / 26)) {
    name = String.fromCharCode(65 + ((c - 1) % 26)) + name;
  }
  return name;
};

/** Excel's day number for a date (days since 1899-12-30, local time). */
const excelSerial = (iso: string) => {
  const dt = new Date(iso);
  const local = Date.UTC(dt.getFullYear(), dt.getMonth(), dt.getDate());
  return Math.round((local - Date.UTC(1899, 11, 30)) / 86_400_000);
};

// Style indexes, matching cellXfs in STYLES below.
const STYLE = { text: 0, bold: 1, money: 2, moneyBold: 3, date: 4 };

function sheetXml(rows: Cell[][], widths: number[]) {
  const body = rows
    .map((row, r) => {
      const cells = row
        .map((cell, c) => {
          if (!cell) return "";
          const ref = `${colName(c)}${r + 1}`;
          if (cell.t === "s") {
            return `<c r="${ref}" t="inlineStr"${cell.bold ? ` s="${STYLE.bold}"` : ""}><is><t xml:space="preserve">${xml(cell.v)}</t></is></c>`;
          }
          if (cell.t === "d") {
            return cell.v ? `<c r="${ref}" s="${STYLE.date}"><v>${excelSerial(cell.v)}</v></c>` : "";
          }
          const style = cell.money ? (cell.bold ? STYLE.moneyBold : STYLE.money) : cell.bold ? STYLE.bold : STYLE.text;
          return `<c r="${ref}"${style ? ` s="${style}"` : ""}><v>${cell.v}</v></c>`;
        })
        .join("");
      return `<row r="${r + 1}">${cells}</row>`;
    })
    .join("");
  const cols = widths
    .map((w, i) => `<col min="${i + 1}" max="${i + 1}" width="${w}" customWidth="1"/>`)
    .join("");
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><cols>${cols}</cols><sheetData>${body}</sheetData></worksheet>`;
}

const STYLES = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
<numFmts count="1"><numFmt numFmtId="164" formatCode="&quot;$&quot;#,##0.00"/></numFmts>
<fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font></fonts>
<fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills>
<borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders>
<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>
<cellXfs count="5">
<xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>
<xf numFmtId="0" fontId="1" fillId="0" borderId="0" xfId="0" applyFont="1"/>
<xf numFmtId="164" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/>
<xf numFmtId="164" fontId="1" fillId="0" borderId="0" xfId="0" applyNumberFormat="1" applyFont="1"/>
<xf numFmtId="14" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/>
</cellXfs>
<cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles>
</styleSheet>`;

function workbook(sheets: { name: string; rows: Cell[][]; widths: number[] }[]): Uint8Array {
  const files: Record<string, Uint8Array> = {
    "[Content_Types].xml": strToU8(`<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>${sheets
      .map(
        (_, i) =>
          `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`,
      )
      .join("")}</Types>`),
    "_rels/.rels": strToU8(`<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>`),
    "xl/workbook.xml": strToU8(`<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets>${sheets
      .map((sh, i) => `<sheet name="${xml(sh.name)}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`)
      .join("")}</sheets></workbook>`),
    "xl/_rels/workbook.xml.rels": strToU8(`<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${sheets
      .map(
        (_, i) =>
          `<Relationship Id="rId${i + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`,
      )
      .join("")}<Relationship Id="rId${sheets.length + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>`),
    "xl/styles.xml": strToU8(STYLES),
  };
  sheets.forEach((sh, i) => {
    files[`xl/worksheets/sheet${i + 1}.xml`] = strToU8(sheetXml(sh.rows, sh.widths));
  });
  return zipSync(files, { level: 6 });
}

/**
 * The year's (or range's) orders as one Excel workbook: Orders (one row per
 * order, with a totals row), Line Items, and a Summary of the period's totals.
 */
export function downloadOrdersXlsx(report: ShopReport) {
  const orders = report.orders;
  const sum = (f: (o: AdminShopOrder) => number) => orders.reduce((a, o) => a + f(o), 0);

  const ordersRows: Cell[][] = [
    [
      "Order Number", "Date Paid", "Customer", "Email", "Products", "Quantity",
      "Subtotal", "Discounts", "Taxes Collected", "Shipping Charged", "Grand Total",
      "Refunds", "Net Received", "Payment Status", "Fulfillment Status",
    ].map((h) => s(h, true)),
    ...orders.map((o) => [
      s(o.orderNumber),
      d(o.paidAt),
      s(o.customerName),
      s(o.email),
      s(o.items.map((i) => `${i.title}${i.size ? ` (${i.size})` : ""} × ${i.quantity}`).join("; ")),
      n(o.items.reduce((q, i) => q + i.quantity, 0)),
      m(o.subtotal),
      m(o.discount),
      m(o.tax),
      m(o.shipping),
      m(o.total),
      m(o.refunded),
      m(o.total - o.refunded),
      s(o.paymentStatus),
      s(o.fulfillmentStatus),
    ]),
    [],
    [
      s("Totals", true), null, null, null, null,
      { t: "n", v: sum((o) => o.items.reduce((q, i) => q + i.quantity, 0)), bold: true },
      m(sum((o) => o.subtotal), true),
      m(sum((o) => o.discount), true),
      m(sum((o) => o.tax), true),
      m(sum((o) => o.shipping), true),
      m(sum((o) => o.total), true),
      m(sum((o) => o.refunded), true),
      m(sum((o) => o.total - o.refunded), true),
    ],
  ];

  const lineRows: Cell[][] = [
    [
      "Order Number", "Date Paid", "Customer", "Product", "Type", "Size", "Color",
      "Quantity", "Unit Price", "Line Subtotal", "Line Discount", "Line Tax", "Downloads",
    ].map((h) => s(h, true)),
    ...orders.flatMap((o) =>
      o.items.map((i) => [
        s(o.orderNumber),
        d(o.paidAt),
        s(o.customerName),
        s(i.title),
        s(ITEM_TYPE_LABELS[i.itemType]),
        s(i.size ?? ""),
        s(i.color ?? ""),
        n(i.quantity),
        m(i.unitPrice),
        m(i.lineSubtotal),
        m(i.lineDiscount),
        m(i.lineTax),
        i.fulfillment === "DIGITAL" ? n(i.downloadCount) : s("—"),
      ]),
    ),
  ];

  const t = report.totals;
  const summaryRows: Cell[][] = [
    [s("Architecture Simple Inc. — Shop", true), null],
    [s("Period"), s(report.period.label)],
    [s("From"), s(report.period.fromDay)],
    [s("To"), s(report.period.toDay)],
    [s("Generated"), s(new Date(report.generatedAt).toLocaleString("en-US"))],
    [],
    [s("Annual totals", true), null],
    [s("Orders"), n(t.orderCount)],
    [s("Sales (after discounts, before refunds)"), m(t.grossSales)],
    [s("Discount codes given"), m(t.discounts)],
    [s("Promotional savings (included in sales)"), m(t.promotionDiscounts ?? 0)],
    [s("Taxes collected (net of refunds)"), m(t.salesTaxCollected)],
    [s("Shipping charged (net of refunds)"), m(t.shippingRevenue)],
    [s("Refunds (excluding tax)"), m(t.refunds)],
    [s("Payments received"), m(t.paymentsReceived)],
    [s("Refunds paid"), m(t.refundsPaid)],
    [s("Net payments received", true), m(t.paymentsReceived - t.refundsPaid, true)],
    [],
    [s("Shop finance", true), null],
    [s("Shop revenue (net, excluding tax)"), m(t.revenue)],
    [s("Shipping revenue"), m(t.shippingRevenue)],
    [s("Cost of goods"), m(t.cost.goods)],
    [s("Payment processing fees"), m(t.cost.processingFees)],
    [s("Other shop expenses"), m(t.cost.expenses)],
    [s("Shop cost"), m(t.cost.total)],
    [s("Shop profit", true), m(t.profit, true)],
    [],
    [s("Sales tax is a liability held for the state and is not counted as revenue.")],
  ];

  const bytes = workbook([
    { name: "Orders", rows: ordersRows, widths: [16, 12, 24, 30, 50, 10, 13, 12, 15, 16, 13, 12, 14, 18, 20] },
    { name: "Line Items", rows: lineRows, widths: [16, 12, 24, 36, 14, 8, 12, 10, 12, 14, 14, 12, 11] },
    { name: "Summary", rows: summaryRows, widths: [44, 22] },
  ]);
  saveBlob(
    new Blob([bytes as BlobPart], {
      type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    }),
    `${fileStem(report)}-orders.xlsx`,
  );
}
