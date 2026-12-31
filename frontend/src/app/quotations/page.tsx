"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { AppShell } from "@/components/app-shell";
import { getProducts } from "@/lib/catalog-api";
import { getCustomers } from "@/lib/customer-api";
import { getAccessToken, getStoredUser } from "@/lib/auth";
import type { UserResponse } from "@/types/auth";
import type { Product } from "@/types/catalog";
import type { Customer } from "@/types/customer";
import { decimalUnits, quoteLineCents } from "@/lib/quotation-money";

type Line = { id: number; productId: number; quantity: string; price: string };
const money = (cents: number) => (cents / 100).toLocaleString("en-LK", {
  minimumFractionDigits: 2, maximumFractionDigits: 2,
});
const input = { width: "100%", padding: "10px", border: "1px solid #cbd5e1", borderRadius: 8, background: "#fff" } as const;
const card = { background: "#fff", border: "1px solid #e2e8f0", borderRadius: 14, padding: 20 } as const;
const primary = { padding: "11px 16px", background: "#1d4ed8", border: 0, color: "#fff", borderRadius: 8, fontWeight: 700, cursor: "pointer" } as const;
const secondary = { ...primary, background: "#eef2ff", color: "#1e3a8a" } as const;

function dateInColombo(date = new Date()) {
  const parts = new Intl.DateTimeFormat("en-CA", { year: "numeric", month: "2-digit", day: "2-digit", timeZone: "Asia/Colombo" }).formatToParts(date);
  return ["year", "month", "day"].map(key => parts.find(part => part.type === key)?.value).join("-");
}
function reference(date: string) {
  return "QT-" + date.replaceAll("-", "") + "-" + crypto.randomUUID().split("-")[0].toUpperCase();
}
export default function QuotationsPage() {
  const router = useRouter();
  const [user, setUser] = useState<UserResponse | null>(null);
  const [products, setProducts] = useState<Product[]>([]);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [customer, setCustomer] = useState("");
  const [customerName, setCustomerName] = useState("");
  const [phone, setPhone] = useState("");
  const [address, setAddress] = useState("");
  const [number, setNumber] = useState("");
  const [date, setDate] = useState("");
  const [validUntil, setValidUntil] = useState("");
  const [search, setSearch] = useState("");
  const [productId, setProductId] = useState("");
  const [lines, setLines] = useState<Line[]>([]);
  const [discount, setDiscount] = useState("0.00");
  const [notes, setNotes] = useState("");
  const nextLine = useRef(1);
  const printRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const stored = getStoredUser();
    if (!getAccessToken() || !stored) {
      router.replace("/login");
      return;
    }
    setUser(stored);
    const today = dateInColombo();
    setDate(today);
    setNumber(reference(today));
    setValidUntil(dateInColombo(new Date(Date.now() + 7 * 86400000)));
    let active = true;
    async function load() {
      try {
        const [productPage, customerPage] = await Promise.all([
          getProducts({ page: 1, pageSize: 100 }),
          getCustomers({ page: 1, pageSize: 100, customerStatus: "active" }),
        ]);
        const allProducts = [...productPage.items];
        const allCustomers = [...customerPage.items];
        for (let page = 2; page <= productPage.total_pages; page++) {
          allProducts.push(...(await getProducts({ page, pageSize: 100 })).items);
        }
        for (let page = 2; page <= customerPage.total_pages; page++) {
          allCustomers.push(...(await getCustomers({ page, pageSize: 100, customerStatus: "active" })).items);
        }
        if (active) {
          setProducts(allProducts.filter(item => item.is_active));
          setCustomers(allCustomers.filter(item => item.status === "active"));
        }
      } catch {
        if (active) setError("Could not load customers or products. Refresh the page and try again.");
      } finally {
        if (active) setLoading(false);
      }
    }
    void load();
    return () => { active = false; };
  }, [router]);

  const matchingProducts = useMemo(() => {
    const query = search.trim().toLowerCase();
    return products.filter(p => !query || [p.product_code, p.name, p.model_number ?? ""].some(value => value.toLowerCase().includes(query)) || String(p.id) === productId);
  }, [products, search, productId]);

  const totals = useMemo(() => {
    let subtotal = 0;
    let valid = lines.length > 0;
    const items = lines.map(line => {
      const product = products.find(item => item.id === line.productId);
      const amount = product ? quoteLineCents(line.quantity, line.price) : null;
      if (amount === null) valid = false;
      else subtotal += amount;
      return { line, product, amount };
    });
    const discountCents = decimalUnits(discount, 2, 1_000_000_000);
    if (discountCents === null || discountCents > subtotal || !Number.isSafeInteger(subtotal)) valid = false;
    return { items, subtotal, discountCents: discountCents ?? 0, total: Math.max(0, subtotal - (discountCents ?? 0)), valid };
  }, [products, lines, discount]);

  const updateLine = (id: number, update: Partial<Line>) => setLines(previous => previous.map(line => line.id === id ? { ...line, ...update } : line));
  const chooseCustomer = (id: string) => {
    setCustomer(id);
    const value = customers.find(item => String(item.id) === id);
    setCustomerName(value ? (value.business_name || value.full_name) : "");
    setPhone(value?.primary_phone || "");
    setAddress(value ? [value.address_line_1, value.address_line_2, value.city].filter(Boolean).join(", ") : "");
  };
  const addProduct = () => {
    const product = products.find(item => String(item.id) === productId);
    if (!product) return;
    if (lines.some(line => line.productId === product.id)) {
      setError("This product is already in the quotation. Change its quantity instead.");
      return;
    }
    setLines(previous => [...previous, { id: nextLine.current++, productId: product.id, quantity: "1", price: Number(product.selling_price).toFixed(2) }]);
    setProductId("");
    setSearch("");
    setError("");
  };
  const newQuote = () => {
    if ((lines.length || customerName.trim()) && !window.confirm("Start a new quotation? Unsaved information will be cleared.")) return;
    const today = dateInColombo();
    setNumber(reference(today));
    setDate(today);
    setValidUntil(dateInColombo(new Date(Date.now() + 7 * 86400000)));
    chooseCustomer("");
    setLines([]);
    setProductId("");
    setSearch("");
    setDiscount("0.00");
    setNotes("");
    setError("");
  };

  const printQuote = () => {
    if (!customerName.trim() || !number || !date || !validUntil || validUntil < date || !totals.valid) {
      setError("Enter a customer, valid dates, and at least one product with valid quantity, price and discount.");
      return;
    }
    if (!printRef.current) return;
    const popup = window.open("", "_blank", "width=900,height=850");
    if (!popup) {
      setError("Allow pop-ups for this site to print or save a PDF.");
      return;
    }
    popup.opener = null;
    // React escapes all customer/product text before serializing this preview.
    const preview = printRef.current.cloneNode(true) as HTMLElement;
    preview.querySelectorAll("img").forEach(img => { img.src = new URL(img.getAttribute("src") || "", window.location.origin).href; });
    popup.document.write("<!doctype html><html><head><meta charset='utf-8'><title>Customer Quotation</title><style>body{font-family:Arial,sans-serif;margin:0;color:#172033}#quote-preview{max-width:850px;margin:0 auto;padding:24px!important;box-sizing:border-box;border:none!important}table{width:100%;border-collapse:collapse}th,td{padding:10px;border-bottom:1px solid #dbe2ea;text-align:left}thead{display:table-header-group}tr{break-inside:avoid}img{max-width:100%}@page{size:A4;margin:12mm}@media print{#quote-preview{padding:0!important;color-adjust:exact;print-color-adjust:exact;-webkit-print-color-adjust:exact}.print-controls{display:none}}</style></head><body>" + preview.outerHTML + "<div class='print-controls' style='text-align:center;margin:18px'><button onclick='window.print()'>Print / Save as PDF</button></div></body></html>");
    popup.document.close();
    setError("");
    // The printable page remains open for manual printing if the browser suppresses automatic print.
    const images = Array.from(popup.document.images);
    void Promise.all(images.map(img => img.decode().catch(() => undefined))).then(() => {
      if (!popup.closed) { popup.focus(); popup.print(); }
    });
  };

  if (!user) return <p style={{ padding: 24 }}>Loading…</p>;
  return (
    <AppShell user={user}>
      <main style={{ padding: 24, maxWidth: 1250, margin: "auto", display: "grid", gap: 18 }}>
        <header style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, flexWrap: "wrap" }}>
          <div><h1 style={{ margin: 0 }}>Customer Quotation</h1><p style={{ color: "#64748b", margin: "6px 0 0" }}>Prepare prices and save a PDF without creating a sale or changing stock.</p></div>
          <button type="button" style={secondary} onClick={newQuote}>New quotation</button>
        </header>
        {error && <div role="alert" style={{ ...card, color: "#b91c1c", borderColor: "#fecaca" }}>{error}</div>}
        <section style={card}>
          <h2 style={{ marginTop: 0 }}>Customer and dates</h2>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(200px,1fr))", gap: 12 }}>
            <label>Existing customer<select style={input} value={customer} disabled={loading} onChange={e => chooseCustomer(e.target.value)}><option value="">Enter customer manually</option>{customers.map(c => <option key={c.id} value={c.id}>{c.customer_number} — {c.full_name}</option>)}</select></label>
            <label>Customer name *<input style={input} value={customerName} onChange={e => setCustomerName(e.target.value)} maxLength={150} /></label>
            <label>Phone<input style={input} value={phone} onChange={e => setPhone(e.target.value)} maxLength={50} /></label>
            <label>Address<input style={input} value={address} onChange={e => setAddress(e.target.value)} maxLength={300} /></label>
            <label>Quotation reference<input style={input} value={number} readOnly /></label>
            <label>Quotation date<input type="date" style={input} value={date} onChange={e => { setDate(e.target.value); if (e.target.value) setNumber(reference(e.target.value)); }} /></label>
            <label>Valid until<input type="date" style={input} min={date} value={validUntil} onChange={e => setValidUntil(e.target.value)} /></label>
          </div>
        </section>
        <section style={card}>
          <h2 style={{ marginTop: 0 }}>Products and prices</h2>
          <div style={{ display: "grid", gridTemplateColumns: "minmax(150px,1fr) minmax(220px,2fr) auto", alignItems: "end", gap: 10 }}>
            <label>Search product<input style={input} value={search} onChange={e => setSearch(e.target.value)} placeholder="Product code or name" /></label>
            <label>Product<select style={input} value={productId} disabled={loading} onChange={e => setProductId(e.target.value)}><option value="">{loading ? "Loading…" : "Select product"}</option>{matchingProducts.map(p => <option key={p.id} value={p.id}>{p.product_code} — {p.name}</option>)}</select></label>
            <button type="button" style={primary} disabled={!productId} onClick={addProduct}>Add item</button>
          </div>
          <div style={{ overflowX: "auto", marginTop: 14 }}><table style={{ width: "100%", borderCollapse: "collapse", minWidth: 650 }}><thead><tr>{["Product", "Quantity", "Unit price (LKR)", "Amount", ""].map((label,i) => <th key={i} style={{ textAlign: "left", padding: 9, borderBottom: "1px solid #cbd5e1" }}>{label}</th>)}</tr></thead><tbody>
            {totals.items.map(({line, product, amount}) => <tr key={line.id}><td style={{ padding: 8 }}>{product?.product_code}<br />{product?.name}</td><td style={{ padding: 8 }}><input aria-label="Quantity" type="number" min=".001" step=".001" style={{ ...input, minWidth: 95 }} value={line.quantity} onChange={e => updateLine(line.id, { quantity: e.target.value })} /></td><td style={{ padding: 8 }}><input aria-label="Unit price" type="number" min="0" step=".01" style={{ ...input, minWidth: 125 }} value={line.price} onChange={e => updateLine(line.id, { price: e.target.value })} /></td><td style={{ padding: 8 }}>{amount === null ? "Invalid" : money(amount)}</td><td><button type="button" style={secondary} onClick={() => setLines(previous => previous.filter(item => item.id !== line.id))}>Remove</button></td></tr>)}
            {!lines.length && <tr><td colSpan={5} style={{ textAlign: "center", padding: 18, color: "#64748b" }}>Select products to start the quotation.</td></tr>}
          </tbody></table></div>
          <div style={{ display: "grid", gridTemplateColumns: "1fr minmax(220px,300px)", gap: 16, marginTop: 18 }}>
            <label>Terms / notes<textarea style={input} rows={3} value={notes} onChange={e => setNotes(e.target.value)} maxLength={1500} placeholder="Delivery, warranty or installation terms" /></label>
            <div><label>Discount (LKR)<input type="number" min="0" step=".01" style={input} value={discount} onChange={e => setDiscount(e.target.value)} /></label><p>Subtotal: LKR {money(totals.subtotal)}</p><h3>Total: LKR {money(totals.total)}</h3></div>
          </div>
          <button type="button" style={primary} disabled={loading || !totals.valid || !customerName.trim() || !date || !validUntil || validUntil < date} onClick={printQuote}>Print / Save as PDF</button>
        </section>
        <section style={card}>
          <h2 style={{ marginTop: 0 }}>Document preview</h2>
          <div ref={printRef} id="quote-preview" style={{ background: "#fff", padding: 24, border: "1px solid #dbe2ea", fontFamily: "Arial, sans-serif", color: "#172033" }}>
            <div style={{ display: "flex", justifyContent: "space-between", gap: 12, borderBottom: "3px solid #1d4ed8", paddingBottom: 12, alignItems: "center" }}>
              <div style={{ display: "flex", alignItems: "center", gap: 12 }}><img src="/bandara-cool-world-logo.png" alt="Bandara Cool World" width={64} height={64} style={{ objectFit: "contain" }} /><div><strong style={{ fontSize: 20 }}>BANDARA COOL WORLD</strong><p style={{ margin: "4px 0 0", color: "#475569" }}>Customer quotation</p></div></div><div style={{ textAlign: "right" }}><strong style={{ color: "#1d4ed8" }}>QUOTATION</strong><p style={{ margin: "5px 0" }}>{number}</p></div>
            </div>
            <div style={{ display: "flex", justifyContent: "space-between", margin: "20px 0", gap: 16 }}>
              <div><small>PREPARED FOR</small><p style={{ margin: "5px 0" }}><strong>{customerName || "—"}</strong></p>{phone && <div>{phone}</div>}{address && <div>{address}</div>}</div><div style={{ textAlign: "right" }}><div>Date: {date}</div><div>Valid until: {validUntil}</div></div>
            </div>
            <table style={{ width: "100%", borderCollapse: "collapse" }}><thead style={{ background: "#eff6ff" }}><tr>{["Description", "Qty", "Unit price (LKR)", "Amount (LKR)"].map(label => <th key={label} style={{ textAlign: "left", padding: 9 }}>{label}</th>)}</tr></thead><tbody>
              {totals.items.map(({line,product,amount}) => <tr key={line.id}>{[product ? product.product_code + " — " + product.name : "Unknown product", line.quantity, decimalUnits(line.price,2,1_000_000_000) === null ? "—" : money(decimalUnits(line.price,2,1_000_000_000)!), amount === null ? "—" : money(amount)].map((value,i) => <td key={i} style={{ padding: 9, borderBottom: "1px solid #e2e8f0" }}>{value}</td>)}</tr>)}
            </tbody></table>
            <div style={{ margin: "18px 0 20px", textAlign: "right" }}><p>Subtotal: LKR {money(totals.subtotal)}</p><p>Discount: LKR {money(totals.discountCents)}</p><h2 style={{ color: "#1d4ed8" }}>Total LKR {money(totals.total)}</h2></div>
            {notes.trim() && <div style={{ whiteSpace: "pre-wrap", borderTop: "1px solid #dbe2ea", paddingTop: 12 }}><strong>Terms / notes</strong><p>{notes}</p></div>}
            <p style={{ marginTop: 26, borderTop: "1px solid #dbe2ea", paddingTop: 12, color: "#64748b", fontSize: 12 }}>Quotation only — not an invoice or receipt. No payment or stock movement recorded.</p>
          </div>
        </section>
      </main>
    </AppShell>
  );
}
