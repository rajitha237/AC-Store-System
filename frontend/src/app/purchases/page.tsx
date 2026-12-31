"use client";

import Link from "next/link";

import axios from "axios";

import {
  CheckCircle2,
  CircleAlert,
  CreditCard,
  FileText,
  Loader2,
  PackageCheck,
  Plus,
  RefreshCw,
  Search,
  ShoppingCart,
} from "lucide-react";

import {
  FormEvent,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";

import {
  useRouter,
} from "next/navigation";

import {
  AppShell,
} from "@/components/app-shell";

import {
  getProducts,
} from "@/lib/catalog-api";

import {
  getWarehouses,
} from "@/lib/inventory-api";
import {
  downloadPurchaseOrderPdf,
  saveDownloadedDocument,
} from "@/lib/documents-api";

import {
  approvePurchaseOrder,
  createPurchaseOrder,
  createSupplierInvoice,
  createSupplierPayment,
  getPurchaseOrder,
  listGoodsReceipts,
  listPurchaseOrders,
  listSupplierInvoices,
  receivePurchaseOrder,
} from "@/lib/purchasing-api";

import {
  getSuppliers,
} from "@/lib/supplier-api";

import {
  clearAuthSession,
  getAccessToken,
  getStoredUser,
} from "@/lib/auth";

import type {
  UserResponse,
} from "@/types/auth";

import type {
  Product,
} from "@/types/catalog";

import type {
  Warehouse,
} from "@/types/inventory";

import type {
  GoodsReceipt,
  PurchaseOrder,
  PurchaseOrderItemInput,
  SupplierInvoice,
} from "@/types/purchasing";

import type {
  Supplier,
} from "@/types/supplier";


type LineForm = {
  productId: string;
  productSearch: string;
  quantity: string;
  unitCost: string;
  discount: string;
  tax: string;
};


const EMPTY_LINE: LineForm = {
  productId: "",
  productSearch: "",
  quantity: "1.000",
  unitCost: "0.00",
  discount: "0.00",
  tax: "0.00",
};


function money(
  value:
    | string
    | number
    | null
    | undefined,
) {
  const amount =
    Number(value ?? 0);

  return new Intl.NumberFormat(
    "en-LK",
    {
      style: "currency",
      currency: "LKR",
      minimumFractionDigits: 2,
    },
  ).format(
    Number.isFinite(amount)
      ? amount
      : 0,
  );
}


function apiError(
  error: unknown,
) {
  if (!axios.isAxiosError(error)) {
    return "Something went wrong.";
  }

  const detail =
    error.response
      ?.data?.detail;

  if (
    typeof detail
    === "string"
  ) {
    return detail;
  }

  if (
    Array.isArray(detail)
    && typeof detail[0]?.msg
      === "string"
  ) {
    return detail[0].msg;
  }

  return (
    error.message
    || "Request failed."
  );
}


const pageStyle = {
  padding: "24px",
  display: "grid",
  gap: "20px",
} as const;


const cardStyle = {
  background: "white",
  border:
    "1px solid #e5e7eb",
  borderRadius: "16px",
  padding: "18px",
  boxShadow:
    "0 4px 18px rgba(15,23,42,.04)",
} as const;


const gridStyle = {
  display: "grid",
  gridTemplateColumns:
    "repeat(auto-fit,minmax(190px,1fr))",
  gap: "12px",
} as const;


const inputStyle = {
  width: "100%",
  border:
    "1px solid #d1d5db",
  borderRadius: "10px",
  padding: "10px 12px",
  background: "white",
} as const;


const buttonStyle = {
  border: 0,
  borderRadius: "10px",
  padding: "10px 14px",
  cursor: "pointer",
  fontWeight: 700,
} as const;


export default function PurchasesPage() {
  const router =
    useRouter();

  const [
    user,
    setUser,
  ] =
    useState<UserResponse | null>(
      null,
    );

  const [
    suppliers,
    setSuppliers,
  ] =
    useState<Supplier[]>([]);

  const [
    warehouses,
    setWarehouses,
  ] =
    useState<Warehouse[]>([]);

  const [
    products,
    setProducts,
  ] =
    useState<Product[]>([]);

  const [
    orders,
    setOrders,
  ] =
    useState<PurchaseOrder[]>([]);

  const [
    selected,
    setSelected,
  ] =
    useState<PurchaseOrder | null>(
      null,
    );

  const [openingOrderId, setOpeningOrderId] = useState<number | null>(null);
  const selectionRequest = useRef(0);

  const [
    receipts,
    setReceipts,
  ] =
    useState<GoodsReceipt[]>([]);

  const [
    invoices,
    setInvoices,
  ] =
    useState<SupplierInvoice[]>([]);

  const [
    loading,
    setLoading,
  ] =
    useState(false);

  const [
    saving,
    setSaving,
  ] =
    useState(false);

  const [
    error,
    setError,
  ] =
    useState("");

  const [
    success,
    setSuccess,
  ] =
    useState("");

  const [
    search,
    setSearch,
  ] =
    useState("");

  const [
    supplierId,
    setSupplierId,
  ] =
    useState("");

  const [
    warehouseId,
    setWarehouseId,
  ] =
    useState("");

  const [
    expectedDate,
    setExpectedDate,
  ] =
    useState("");

  const [
    poNotes,
    setPoNotes,
  ] =
    useState("");

  const [
    lines,
    setLines,
  ] =
    useState<LineForm[]>([
      {
        ...EMPTY_LINE,
      },
    ]);

  const [
    deliveryNote,
    setDeliveryNote,
  ] =
    useState("");

  const [receiveDraft, setReceiveDraft] = useState<
    Record<number, { quantity: string; serials: string }>
  >({});

  const [
    receiveNotes,
    setReceiveNotes,
  ] =
    useState("");

  const [
    invoiceReference,
    setInvoiceReference,
  ] =
    useState("");

  const [
    invoiceDueDate,
    setInvoiceDueDate,
  ] =
    useState("");

  const [
    invoiceDiscount,
    setInvoiceDiscount,
  ] =
    useState("0.00");

  const [
    invoiceTax,
    setInvoiceTax,
  ] =
    useState("0.00");

  const [
    paymentAmount,
    setPaymentAmount,
  ] =
    useState("");

  const [
    paymentMethod,
    setPaymentMethod,
  ] =
    useState("cash");

  const [
    paymentReference,
    setPaymentReference,
  ] =
    useState("");

  const [
    paymentInvoiceId,
    setPaymentInvoiceId,
  ] =
    useState("");


  useEffect(() => {
    const token =
      getAccessToken();

    const storedUser =
      getStoredUser();

    if (
      !token
      || !storedUser
    ) {
      clearAuthSession();

      router.replace(
        "/login",
      );

      return;
    }

    const hydrateTimer =
      window.setTimeout(
        () => {
          setUser(
            storedUser,
          );
        },
        0,
      );

    return () => {
      window.clearTimeout(
        hydrateTimer,
      );
    };
  }, [
    router,
  ]);


  const loadBaseData =
    useCallback(
      async () => {
        if (!user) {
          return;
        }

        setLoading(true);
        setError("");

        try {
          const [
            supplierResponse,
            warehouseResponse,
            productResponse,
            orderResponse,
          ] =
            await Promise.all([
              getSuppliers({
                page: 1,
                pageSize: 100,
                isActive: true,
              }),

              getWarehouses(
                true,
              ),

              (async () => {
                const firstPage =
                  await getProducts({
                    page: 1,
                    pageSize: 100,
                  });

                if (
                  firstPage.total_pages <= 1
                ) {
                  return firstPage;
                }

                const remainingPages =
                  await Promise.all(
                    Array.from(
                      {
                        length:
                          firstPage.total_pages
                          - 1,
                      },
                      (_, index) =>
                        getProducts({
                          page: index + 2,
                          pageSize: 100,
                        }),
                    ),
                  );

                return {
                  ...firstPage,
                  items: [
                    ...firstPage.items,
                    ...remainingPages.flatMap(
                      (page) =>
                        page.items,
                    ),
                  ],
                };
              })(),

              listPurchaseOrders({
                page: 1,
                pageSize: 100,
              }),
            ]);

          setSuppliers(
            supplierResponse.items,
          );

          setWarehouses(
            warehouseResponse,
          );

          setProducts(
            productResponse
              .items
              .filter(
                (product) =>
                  product.is_active,
              ),
          );

          setOrders(
            orderResponse.items,
          );
        } catch (
          requestError
        ) {
          setError(
            apiError(
              requestError,
            ),
          );
        } finally {
          setLoading(false);
        }
      },
      [user],
    );


  useEffect(() => {
    const timer =
      window.setTimeout(
        () => {
          void loadBaseData();
        },
        0,
      );

    return () => {
      window.clearTimeout(
        timer,
      );
    };
  }, [loadBaseData]);


  const refreshSelected = useCallback(async (purchaseOrderId: number) => {
    const request = ++selectionRequest.current;
    const detail = await getPurchaseOrder(purchaseOrderId);
    const [grnResponse, invoiceResponse] = await Promise.all([
      listGoodsReceipts({ purchaseOrderId, pageSize: 100 }),
      listSupplierInvoices({ supplierId: detail.supplier_id, pageSize: 100 }),
    ]);
    if (request !== selectionRequest.current) return;
    setSelected(detail);
    setReceipts(grnResponse.items);
    setInvoices(invoiceResponse.items.filter(
      (invoice) => invoice.purchase_order_id === purchaseOrderId,
    ));
  }, []);

  const selectOrder = async (purchaseOrderId: number) => {
    if (saving || openingOrderId !== null) return;
    setOpeningOrderId(purchaseOrderId);
    setError("");
    try {
      await refreshSelected(purchaseOrderId);
    } catch (requestError) {
      setError(apiError(requestError));
    } finally {
      setOpeningOrderId(null);
    }
  };

  const closeOrder = () => {
    ++selectionRequest.current;
    setSelected(null);
    setReceipts([]);
    setInvoices([]);
    setOpeningOrderId(null);
    setReceiveDraft({});
  };

  const createPo =
    async (
      event:
        FormEvent,
    ) => {
      event.preventDefault();

      if (
        !supplierId
        || !warehouseId
      ) {
        setError(
          "Supplier and warehouse are required.",
        );
        return;
      }

      const validLines =
        lines.filter(
          (line) =>
            line.productId
            && Number(
              line.quantity,
            ) > 0,
        );

      if (
        validLines.length
        === 0
      ) {
        setError(
          "Add at least one product.",
        );
        return;
      }

      setSaving(true);
      setError("");
      setSuccess("");

      try {
        const items:
          PurchaseOrderItemInput[] =
          validLines.map(
            (line) => ({
              product_id:
                Number(
                  line.productId,
                ),

              quantity:
                line.quantity,

              unit_cost:
                line.unitCost,

              discount_amount:
                line.discount,

              tax_amount:
                line.tax,
            }),
          );

        const created =
          await createPurchaseOrder(
            {
              supplier_id:
                Number(
                  supplierId,
                ),

              warehouse_id:
                Number(
                  warehouseId,
                ),

              expected_date:
                expectedDate
                  || null,

              notes:
                poNotes.trim()
                  || null,

              items,
            },
          );

        setSuccess(
          `${created.purchase_order_number} created.`,
        );

        setSupplierId("");
        setWarehouseId("");
        setExpectedDate("");
        setPoNotes("");
        setLines([
          {
            ...EMPTY_LINE,
          },
        ]);

        await loadBaseData();
        await refreshSelected(
          created.id,
        );

        try {
          const document =
            await downloadPurchaseOrderPdf(
              created.id,
            );

          saveDownloadedDocument(
            document,
          );

          setSuccess(
            `${created.purchase_order_number} created. Purchase Order PDF downloaded.`,
          );
        } catch (
          documentError
        ) {
          setSuccess(
            `${created.purchase_order_number} created.`,
          );

          setError(
            (
              "Purchase order was created, "
              + "but its PDF could not be downloaded. "
              + apiError(
                  documentError,
                )
            ),
          );
        }
      } catch (
        requestError
      ) {
        setError(
          apiError(
            requestError,
          ),
        );
      } finally {
        setSaving(false);
      }
    };


  const printPurchaseOrderPdf =
    async (
      purchaseOrder:
        PurchaseOrder,
    ) => {
      setSaving(true);
      setError("");

      try {
        const document =
          await downloadPurchaseOrderPdf(
            purchaseOrder.id,
          );

        saveDownloadedDocument(
          document,
        );

        setSuccess(
          `${purchaseOrder.purchase_order_number} PDF downloaded.`,
        );
      } catch (
        requestError
      ) {
        setError(
          apiError(
            requestError,
          ),
        );
      } finally {
        setSaving(false);
      }
    };


  const approvePo =
    async () => {
      if (!selected) {
        return;
      }

      setSaving(true);
      setError("");
      setSuccess("");

      try {
        const result =
          await approvePurchaseOrder(
            selected.id,
          );

        setSuccess(
          `${result.purchase_order_number} approved.`,
        );

        await loadBaseData();
        await refreshSelected(
          selected.id,
        );
      } catch (
        requestError
      ) {
        setError(
          apiError(
            requestError,
          ),
        );
      } finally {
        setSaving(false);
      }
    };


  useEffect(() => {
    setReceiveDraft({});
    setDeliveryNote("");
    setReceiveNotes("");
    setInvoiceReference("");
    setInvoiceDueDate("");
    setInvoiceDiscount("0.00");
    setInvoiceTax("0.00");
    setPaymentAmount("");
    setPaymentReference("");
    setPaymentInvoiceId("");
  }, [selected?.id]);

  const receivePo = async () => {
    if (!selected?.items || saving) return;

    const items: Array<{
      purchase_order_item_id: number;
      quantity: string;
      serials?: Array<{ serial_number: string }>;
    }> = [];
    const seenSerials = new Set<string>();

    for (const item of selected.items) {
      const ordered = Number(item.quantity_ordered ?? item.quantity ?? 0);
      const received = Number(item.quantity_received ?? 0);
      const remaining = Math.max(0, ordered - received);
      if (remaining <= 0) continue;

      const draft = receiveDraft[item.id];
      const quantityText = draft?.quantity ?? String(remaining);
      const quantity = Number(quantityText);
      const name = item.product_name || item.product_code || `Product ${item.product_id}`;
      if (!quantityText.trim() || !Number.isFinite(quantity) || quantity < 0 || quantity > remaining + 0.000001) {
        setError(`${name}: receive quantity must be between 0 and ${remaining}.`);
        return;
      }
      if (quantity === 0) continue;

      const catalogProduct = products.find((product) => product.id === item.product_id);
      const tracked = item.track_serial_numbers ?? catalogProduct?.track_serial_numbers;
      if (tracked === undefined) {
        setError(`${name}: serial tracking status is unavailable. Refresh product data before receiving.`);
        return;
      }
      const rawSerials = (draft?.serials ?? "")
        .split(/\r?\n/)
        .map((serial) => serial.trim())
        .filter(Boolean);
      if (tracked) {
        if (!Number.isInteger(quantity) || quantity > 1000) {
          setError(`${name}: serialized quantity must be a whole number (maximum 1000 per receipt).`);
          return;
        }
        if (rawSerials.length !== quantity) {
          setError(`${name}: enter exactly ${quantity} serial numbers (one per line).`);
          return;
        }
        for (const serial of rawSerials) {
          if (serial.length > 150) {
            setError(`${name}: serial numbers must be 150 characters or fewer.`);
            return;
          }
          const key = serial.toLocaleLowerCase();
          if (seenSerials.has(key)) {
            setError(`Duplicate serial number in this receipt: ${serial}`);
            return;
          }
          seenSerials.add(key);
        }
      } else if (rawSerials.length > 0) {
        setError(`${name}: this product does not use serial numbers.`);
        return;
      }
      items.push({
        purchase_order_item_id: item.id,
        quantity: quantityText,
        ...(tracked ? { serials: rawSerials.map((serial_number) => ({ serial_number })) } : {}),
      });
    }

    if (items.length === 0) {
      setError("Enter a receive quantity greater than zero for at least one product.");
      return;
    }
    if (!window.confirm(`Confirm goods received for ${items.length} product line(s)? This will update inventory.`)) return;

    setSaving(true);
    setError("");
    setSuccess("");
    try {
      const receipt = await receivePurchaseOrder(selected.id, {
        delivery_note_number: deliveryNote.trim() || null,
        notes: receiveNotes.trim() || null,
        items,
      });
      setSuccess(`${receipt.grn_number} created and stock received.`);
      setReceiveDraft({});
      setDeliveryNote("");
      setReceiveNotes("");
      await loadBaseData();
      await refreshSelected(selected.id);
    } catch (requestError) {
      setError(apiError(requestError));
    } finally {
      setSaving(false);
    }
  };

  const createInvoice =
    async () => {
      if (!selected) {
        return;
      }

      const latestReceipt =
        receipts[0];

      if (
        !latestReceipt
      ) {
        setError(
          "Receive the purchase order before creating the supplier invoice.",
        );
        return;
      }

      if (
        !invoiceReference
          .trim()
      ) {
        setError(
          "Supplier invoice number is required.",
        );
        return;
      }

      setSaving(true);
      setError("");
      setSuccess("");

      try {
        const subtotal =
          Number(
            selected.grand_total
            ?? 0,
          );

        const created =
          await createSupplierInvoice(
            {
              supplier_id:
                selected.supplier_id,

              purchase_order_id:
                selected.id,

              goods_receipt_id:
                latestReceipt.id,

              supplier_invoice_number:
                invoiceReference
                  .trim(),

              due_date:
                invoiceDueDate
                  || null,

              subtotal:
                subtotal
                  .toFixed(2),

              discount_amount:
                invoiceDiscount
                || "0.00",

              tax_amount:
                invoiceTax
                || "0.00",

              notes:
                `Created from ${selected.purchase_order_number}`,
            },
          );

        setSuccess(
          `${created.invoice_number} created.`,
        );

        setInvoiceReference("");
        setInvoiceDueDate("");
        setInvoiceDiscount(
          "0.00",
        );
        setInvoiceTax(
          "0.00",
        );

        await refreshSelected(
          selected.id,
        );
      } catch (
        requestError
      ) {
        setError(
          apiError(
            requestError,
          ),
        );
      } finally {
        setSaving(false);
      }
    };


  const createPayment =
    async () => {
      if (!selected) {
        return;
      }

      const invoice =
        invoices.find(
          (item) =>
            String(item.id)
            === paymentInvoiceId,
        );

      if (!invoice) {
        setError(
          "Select a supplier invoice.",
        );
        return;
      }

      if (
        Number(
          paymentAmount,
        ) <= 0
      ) {
        setError(
          "Enter a valid payment amount.",
        );
        return;
      }

      setSaving(true);
      setError("");
      setSuccess("");

      try {
        await createSupplierPayment(
          {
            supplier_id:
              selected.supplier_id,

            supplier_invoice_id:
              invoice.id,

            amount:
              paymentAmount,

            payment_method:
              paymentMethod,

            reference_number:
              paymentReference
                .trim()
                || null,

            notes:
              `Payment for ${invoice.invoice_number}`,
          },
        );

        setSuccess(
          "Supplier payment recorded.",
        );

        setPaymentAmount("");
        setPaymentReference("");
        setPaymentInvoiceId("");

        await refreshSelected(
          selected.id,
        );
      } catch (
        requestError
      ) {
        setError(
          apiError(
            requestError,
          ),
        );
      } finally {
        setSaving(false);
      }
    };


  const filteredOrders =
    useMemo(
      () => {
        const query =
          search
            .trim()
            .toLowerCase();

        if (!query) {
          return orders;
        }

        return orders.filter(
          (order) =>
            order
              .purchase_order_number
              .toLowerCase()
              .includes(query)
            || (
              order.supplier_name
              ?? ""
            )
              .toLowerCase()
              .includes(query),
        );
      },
      [
        orders,
        search,
      ],
    );


  if (!user) {
    return (
      <div
        style={{
          padding: 40,
        }}
      >
        Loading...
      </div>
    );
  }


  const orderDetails = selected ? (
          <section id="purchase-order-workflow" style={{ ...cardStyle, margin: "8px 0 14px", borderColor: "#bfdbfe" }}>
            <div style={{ display: "flex", justifyContent: "flex-end" }}>
              <button type="button" disabled={saving || openingOrderId !== null} onClick={closeOrder} style={{ ...buttonStyle, background: "#f1f5f9" }}>Close workflow</button>
            </div>
            {error ? <p role="alert" style={{ color: "#991b1b" }}>{error}</p> : null}
            <h2>
              {
                selected
                  .purchase_order_number
              }
            </h2>

            <div style={gridStyle}>
              <div>
                <small>
                  Supplier
                </small>
                <div>
                  {
                    selected
                      .supplier_name
                    || selected
                      .supplier_id
                  }
                </div>
              </div>

              <div>
                <small>
                  Status
                </small>
                <div>
                  {
                    selected.status
                  }
                </div>
              </div>

              <div>
                <small>
                  Total
                </small>
                <div>
                  {money(
                    selected
                      .grand_total,
                  )}
                </div>
              </div>
            </div>


              <button
                type="button"
                disabled={saving}
                style={{
                  ...buttonStyle,
                  marginTop: 16,
                  marginRight: 10,
                  background:
                    "#e0f2fe",
                }}
                onClick={() =>
                  void printPurchaseOrderPdf(
                    selected,
                  )
                }
              >
                <FileText
                  size={16}
                />{" "}
                Print / Download PO
              </button>

            {selected.status
              === "draft" ? (
              <button
                type="button"
                disabled={saving}
                style={{
                  ...buttonStyle,
                  marginTop: 16,
                  background:
                    "#dcfce7",
                }}
                onClick={() =>
                  void approvePo()
                }
              >
                <CheckCircle2
                  size={16}
                />{" "}
                Approve PO
              </button>
            ) : null}


            {(
              selected.status
              === "approved"
              || selected.status
              === "partially_received"
            ) ? (
              <div
                style={{
                  marginTop: 22,
                  paddingTop: 18,
                  borderTop:
                    "1px solid #e5e7eb",
                }}
              >
                <h3>
                  <PackageCheck
                    size={17}
                  />{" "}
                  Receive / GRN
                </h3>

                <div style={gridStyle}>
                  <label>
                    Delivery note
                    <input
                      style={
                        inputStyle
                      }
                      value={
                        deliveryNote
                      }
                      onChange={
                        (event) =>
                          setDeliveryNote(
                            event
                              .target
                              .value,
                          )
                      }
                    />
                  </label>

                  <label>
                    Notes
                    <input
                      style={
                        inputStyle
                      }
                      value={
                        receiveNotes
                      }
                      onChange={
                        (event) =>
                          setReceiveNotes(
                            event
                              .target
                              .value,
                          )
                      }
                    />
                  </label>
                </div>

                <div style={{ marginTop: 18, overflowX: "auto" }}>
                  <h4 style={{ marginBottom: 10 }}>Receive quantity / serials</h4>
                  <table style={{ width: "100%", borderCollapse: "collapse", minWidth: 620 }}>
                    <thead>
                      <tr style={{ textAlign: "left", borderBottom: "1px solid #d1d5db" }}>
                        <th style={{ padding: 8 }}>Product</th>
                        <th style={{ padding: 8 }}>Ordered</th>
                        <th style={{ padding: 8 }}>Received</th>
                        <th style={{ padding: 8 }}>Remaining</th>
                        <th style={{ padding: 8 }}>Receive now</th>
                      </tr>
                    </thead>
                    <tbody>
                      {selected.items?.map((item) => {
                        const ordered = Number(item.quantity_ordered ?? item.quantity ?? 0);
                        const received = Number(item.quantity_received ?? 0);
                        const remaining = Math.max(0, ordered - received);
                        const tracked = item.track_serial_numbers
                          ?? products.find((product) => product.id === item.product_id)?.track_serial_numbers;
                        const draft = receiveDraft[item.id];
                        const quantity = draft?.quantity ?? String(remaining);
                        const serials = draft?.serials ?? "";
                        return (
                          <tr key={item.id} style={{ borderBottom: "1px solid #e5e7eb" }}>
                            <td style={{ padding: 8 }}>
                              <strong>{item.product_name || item.product_code || `Product ${item.product_id}`}</strong>
                              {tracked === true && remaining > 0 ? (
                                <label style={{ display: "block", marginTop: 8, fontSize: 12 }}>
                                  Serial numbers (one per line)
                                  <textarea
                                    aria-label={`Serial numbers for ${item.product_name || item.product_id}`}
                                    style={{ ...inputStyle, minHeight: 76, marginTop: 4 }}
                                    rows={Math.max(2, Math.min(5, Number(quantity) || 2))}
                                    value={serials}
                                    disabled={saving}
                                    placeholder="Enter one serial number per unit"
                                    onChange={(event) => setReceiveDraft((previous) => ({
                                      ...previous,
                                      [item.id]: { quantity, serials: event.target.value },
                                    }))}
                                  />
                                  <span style={{ display: "block", color: "#64748b" }}>
                                    {serials.split(/\r?\n/).filter((value) => value.trim()).length} entered
                                  </span>
                                </label>
                              ) : tracked === false ? (
                                <small style={{ display: "block", color: "#64748b" }}>No serial required</small>
                              ) : tracked === undefined ? (
                                <small style={{ display: "block", color: "#b45309" }}>Serial tracking unknown</small>
                              ) : null}
                            </td>
                            <td style={{ padding: 8 }}>{ordered}</td>
                            <td style={{ padding: 8 }}>{received}</td>
                            <td style={{ padding: 8 }}>{remaining}</td>
                            <td style={{ padding: 8 }}>
                              <input
                                aria-label={`Receive quantity for ${item.product_name || item.product_id}`}
                                type="number"
                                min={0}
                                max={remaining}
                                step={tracked ? 1 : "any"}
                                style={{ ...inputStyle, width: 110 }}
                                disabled={saving || remaining <= 0}
                                value={quantity}
                                onChange={(event) => setReceiveDraft((previous) => ({
                                  ...previous,
                                  [item.id]: { quantity: event.target.value, serials },
                                }))}
                              />
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                  <p style={{ fontSize: 12, color: "#64748b", marginTop: 8 }}>
                    Set quantity to 0 to skip a product. Confirming creates a GRN and updates inventory.
                  </p>
                </div>

                <button
                  type="button"
                  disabled={saving}
                  style={{
                    ...buttonStyle,
                    marginTop: 12,
                    background:
                      "#dbeafe",
                  }}
                  onClick={() =>
                    void receivePo()
                  }
                >
                  Confirm & Add to Inventory
                </button>
              </div>
            ) : null}


            {receipts.length
              > 0 ? (
              <div
                style={{
                  marginTop: 22,
                  paddingTop: 18,
                  borderTop:
                    "1px solid #e5e7eb",
                }}
              >
                <h3>
                  <FileText
                    size={17}
                  />{" "}
                  Supplier Invoice
                </h3>

                <div style={gridStyle}>
                  <label>
                    Supplier invoice no. *
                    <input
                      style={
                        inputStyle
                      }
                      value={
                        invoiceReference
                      }
                      onChange={
                        (event) =>
                          setInvoiceReference(
                            event
                              .target
                              .value,
                          )
                      }
                    />
                  </label>

                  <label>
                    Due date
                    <input
                      type="date"
                      style={
                        inputStyle
                      }
                      value={
                        invoiceDueDate
                      }
                      onChange={
                        (event) =>
                          setInvoiceDueDate(
                            event
                              .target
                              .value,
                          )
                      }
                    />
                  </label>
                </div>

                <button
                  type="button"
                  disabled={saving}
                  style={{
                    ...buttonStyle,
                    marginTop: 12,
                    background:
                      "#fef3c7",
                  }}
                  onClick={() =>
                    void createInvoice()
                  }
                >
                  Create supplier invoice
                </button>
              </div>
            ) : null}


            {invoices.length
              > 0 ? (
              <div
                style={{
                  marginTop: 22,
                  paddingTop: 18,
                  borderTop:
                    "1px solid #e5e7eb",
                }}
              >
                <h3>
                  <CreditCard
                    size={17}
                  />{" "}
                  Supplier Payment
                </h3>

                <div style={gridStyle}>
                  <label>
                    Invoice *
                    <select
                      style={
                        inputStyle
                      }
                      value={
                        paymentInvoiceId
                      }
                      onChange={
                        (event) => {
                          const value =
                            event
                              .target
                              .value;

                          setPaymentInvoiceId(
                            value,
                          );

                          const invoice =
                            invoices
                              .find(
                                (item) =>
                                  String(
                                    item.id,
                                  )
                                  === value,
                              );

                          if (invoice) {
                            setPaymentAmount(
                              String(
                                invoice
                                  .balance_amount,
                              ),
                            );
                          }
                        }
                      }
                    >
                      <option value="">
                        Select invoice
                      </option>

                      {invoices.map(
                        (invoice) => (
                          <option
                            key={
                              invoice.id
                            }
                            value={
                              invoice.id
                            }
                          >
                            {
                              invoice
                                .invoice_number
                            }
                            {" — Balance "}
                            {money(
                              invoice
                                .balance_amount,
                            )}
                          </option>
                        ),
                      )}
                    </select>
                  </label>

                  <label>
                    Amount *
                    <input
                      type="number"
                      min="0.01"
                      step="0.01"
                      style={
                        inputStyle
                      }
                      value={
                        paymentAmount
                      }
                      onChange={
                        (event) =>
                          setPaymentAmount(
                            event
                              .target
                              .value,
                          )
                      }
                    />
                  </label>

                  <label>
                    Method
                    <select
                      style={
                        inputStyle
                      }
                      value={
                        paymentMethod
                      }
                      onChange={
                        (event) =>
                          setPaymentMethod(
                            event
                              .target
                              .value,
                          )
                      }
                    >
                      <option value="cash">
                        Cash
                      </option>
                      <option value="bank_transfer">
                        Bank transfer
                      </option>
                      <option value="cheque">
                        Cheque
                      </option>
                    </select>
                  </label>

                  <label>
                    Reference
                    <input
                      style={
                        inputStyle
                      }
                      value={
                        paymentReference
                      }
                      onChange={
                        (event) =>
                          setPaymentReference(
                            event
                              .target
                              .value,
                          )
                      }
                    />
                  </label>
                </div>

                <button
                  type="button"
                  disabled={saving}
                  style={{
                    ...buttonStyle,
                    marginTop: 12,
                    background:
                      "#dcfce7",
                  }}
                  onClick={() =>
                    void createPayment()
                  }
                >
                  Record payment
                </button>


                <div
                  style={{
                    marginTop: 16,
                    display: "grid",
                    gap: 8,
                  }}
                >
                  {invoices.map(
                    (invoice) => (
                      <div
                        key={
                          invoice.id
                        }
                        style={{
                          padding:
                            "10px",
                          border:
                            "1px solid #e5e7eb",
                          borderRadius:
                            "10px",
                        }}
                      >
                        <strong>
                          {
                            invoice
                              .invoice_number
                          }
                        </strong>
                        {" · "}
                        Paid{" "}
                        {money(
                          invoice
                            .paid_amount,
                        )}
                        {" · "}
                        Balance{" "}
                        {money(
                          invoice
                            .balance_amount,
                        )}
                      </div>
                    ),
                  )}
                </div>
              </div>
            ) : null}
          </section>
  ) : null;

  return (
    <AppShell user={user}>
      <main style={pageStyle}>
        <header
          style={{
            display: "flex",
            justifyContent:
              "space-between",
            gap: "16px",
            alignItems:
              "center",
            flexWrap: "wrap",
          }}
        >
          <div>
            <p
              style={{
                margin: 0,
                fontSize: 12,
                fontWeight: 800,
                letterSpacing:
                  "0.12em",
              }}
            >
              PURCHASING
            </p>

            <h1
              style={{
                margin:
                  "4px 0 0",
              }}
            >
              Purchases
            </h1>

            <p
              style={{
                margin:
                  "6px 0 0",
                color:
                  "#64748b",
              }}
            >
              Purchase order → GRN →
              supplier invoice →
              payment.
            </p>
          </div>

          <button
            type="button"
            style={{
              ...buttonStyle,
              background:
                "#eef2ff",
            }}
            onClick={() =>
              void loadBaseData()
            }
          >
            <RefreshCw
              size={15}
            />{" "}
            Refresh
          </button>
        </header>


        {error ? (
          <div
            style={{
              ...cardStyle,
              borderColor:
                "#fecaca",
              background:
                "#fff7f7",
              color:
                "#991b1b",
            }}
          >
            <CircleAlert
              size={17}
            />{" "}
            {error}
          </div>
        ) : null}


        {success ? (
          <div
            style={{
              ...cardStyle,
              borderColor:
                "#bbf7d0",
              background:
                "#f0fdf4",
              color:
                "#166534",
            }}
          >
            <CheckCircle2
              size={17}
            />{" "}
            {success}
          </div>
        ) : null}


        <section style={cardStyle}>
          <h2>
            <Plus size={18} />{" "}
            <div
              style={{
                display: "flex",
                justifyContent: "flex-end",
                marginBottom: 14,
              }}
            >
              <Link
                href="/purchases/supplier-return"
                style={{
                  ...buttonStyle,
                  textDecoration: "none",
                  display: "inline-flex",
                  alignItems: "center",
                  justifyContent: "center",
                  background: "#7c2d12",
                  color: "#ffffff",
                }}
              >
                Return to Supplier
              </Link>
            </div>

            New Purchase Order
          </h2>

          <form
            onSubmit={
              createPo
            }
          >
            <div style={gridStyle}>
              <label>
                Supplier *
                <select
                  required
                  style={inputStyle}
                  value={
                    supplierId
                  }
                  onChange={
                    (event) =>
                      setSupplierId(
                        event
                          .target
                          .value,
                      )
                  }
                >
                  <option value="">
                    Select supplier
                  </option>

                  {suppliers.map(
                    (supplier) => (
                      <option
                        key={
                          supplier.id
                        }
                        value={
                          supplier.id
                        }
                      >
                        {
                          supplier
                            .supplier_code
                        }
                        {" — "}
                        {
                          supplier
                            .company_name
                        }
                      </option>
                    ),
                  )}
                </select>
              </label>


              <label>
                Warehouse *
                <select
                  required
                  style={inputStyle}
                  value={
                    warehouseId
                  }
                  onChange={
                    (event) =>
                      setWarehouseId(
                        event
                          .target
                          .value,
                      )
                  }
                >
                  <option value="">
                    Select warehouse
                  </option>

                  {warehouses.map(
                    (warehouse) => (
                      <option
                        key={
                          warehouse.id
                        }
                        value={
                          warehouse.id
                        }
                      >
                        {
                          warehouse.code
                        }
                        {" — "}
                        {
                          warehouse.name
                        }
                      </option>
                    ),
                  )}
                </select>
              </label>


              <label>
                Expected date
                <input
                  type="date"
                  style={inputStyle}
                  value={
                    expectedDate
                  }
                  onChange={
                    (event) =>
                      setExpectedDate(
                        event
                          .target
                          .value,
                      )
                  }
                />
              </label>
            </div>


            <div
              style={{
                marginTop: 18,
                display: "grid",
                gap: 12,
              }}
            >
              {lines.map(
                (
                  line,
                  index,
                ) => (
                  <div
                    key={index}
                    style={{
                      ...gridStyle,
                      padding: 12,
                      border:
                        "1px solid #e5e7eb",
                      borderRadius:
                        "12px",
                    }}
                  >
                    <label>
                      Product *

                      <div
                        style={{
                          position: "relative",
                          marginTop: 6,
                        }}
                      >
                        <input
                          type="search"
                          style={inputStyle}
                          value={
                            line.productSearch
                          }
                          onChange={
                            (event) => {
                              const value =
                                event.target.value;

                              setLines(
                                (current) =>
                                  current.map(
                                    (
                                      item,
                                      lineIndex,
                                    ) =>
                                      lineIndex
                                      === index
                                        ? {
                                            ...item,
                                            productSearch:
                                              value,
                                            productId:
                                              "",
                                          }
                                        : item,
                                  ),
                              );
                            }
                          }
                          placeholder="Search product code or name"
                          autoComplete="off"
                        />

                        {line.productSearch
                          .trim()
                          && !line.productId
                          ? (
                            <div
                              style={{
                                marginTop: 6,
                                border:
                                  "1px solid #d1d5db",
                                borderRadius: 10,
                                background:
                                  "#ffffff",
                                maxHeight: 220,
                                overflowY: "auto",
                              }}
                            >
                              {products
                                .filter(
                                  (product) => {
                                    const query =
                                      line
                                        .productSearch
                                        .trim()
                                        .toLowerCase();

                                    return (
                                      product
                                        .name
                                        .toLowerCase()
                                        .includes(
                                          query,
                                        )
                                      || (
                                        product
                                          .product_code
                                        ?? ""
                                      )
                                        .toLowerCase()
                                        .includes(
                                          query,
                                        )
                                    );
                                  },
                                )
                                .slice(0, 20)
                                .map(
                                  (product) => (
                                    <button
                                      key={
                                        product.id
                                      }
                                      type="button"
                                      onClick={() => {
                                        setLines(
                                          (
                                            current,
                                          ) =>
                                            current.map(
                                              (
                                                item,
                                                lineIndex,
                                              ) =>
                                                lineIndex
                                                === index
                                                  ? {
                                                      ...item,
                                                      productId:
                                                        String(
                                                          product.id,
                                                        ),
                                                      productSearch:
                                                        `${product.product_code} — ${product.name}`,
                                                      unitCost:
                                                        String(
                                                          product.purchase_cost
                                                          ?? "0.00",
                                                        ),
                                                    }
                                                  : item,
                                            ),
                                        );
                                      }}
                                      style={{
                                        display:
                                          "block",
                                        width:
                                          "100%",
                                        padding:
                                          "10px 12px",
                                        border:
                                          "none",
                                        borderBottom:
                                          "1px solid #f1f5f9",
                                        background:
                                          "transparent",
                                        textAlign:
                                          "left",
                                        cursor:
                                          "pointer",
                                      }}
                                    >
                                      <strong>
                                        {
                                          product
                                            .product_code
                                        }
                                      </strong>

                                      {" — "}

                                      {
                                        product.name
                                      }
                                    </button>
                                  ),
                                )}

                              {products.filter(
                                (product) => {
                                  const query =
                                    line
                                      .productSearch
                                      .trim()
                                      .toLowerCase();

                                  return (
                                    product.name
                                      .toLowerCase()
                                      .includes(
                                        query,
                                      )
                                    || (
                                      product
                                        .product_code
                                      ?? ""
                                    )
                                      .toLowerCase()
                                      .includes(
                                        query,
                                      )
                                  );
                                },
                              ).length
                              === 0
                                ? (
                                  <div
                                    style={{
                                      padding:
                                        "10px 12px",
                                      color:
                                        "#64748b",
                                    }}
                                  >
                                    No matching products
                                  </div>
                                )
                                : null}
                            </div>
                          )
                          : null}

                        <input
                          type="hidden"
                          required
                          value={
                            line.productId
                          }
                        />
                      </div>
                    </label>


                    <label>
                      Quantity
                      <input
                        required
                        type="number"
                        min="0.001"
                        step="0.001"
                        style={
                          inputStyle
                        }
                        value={
                          line.quantity
                        }
                        onChange={
                          (event) =>
                            setLines(
                              (
                                current,
                              ) =>
                                current
                                  .map(
                                    (
                                      item,
                                      lineIndex,
                                    ) =>
                                      lineIndex
                                      === index
                                        ? {
                                            ...item,
                                            quantity:
                                              event
                                                .target
                                                .value,
                                          }
                                        : item,
                                  ),
                            )
                        }
                      />
                    </label>


                    <label>
                      Unit cost
                      <input
                        required
                        type="number"
                        min="0"
                        step="0.01"
                        style={
                          inputStyle
                        }
                        value={
                          line.unitCost
                        }
                        onChange={
                          (event) =>
                            setLines(
                              (
                                current,
                              ) =>
                                current
                                  .map(
                                    (
                                      item,
                                      lineIndex,
                                    ) =>
                                      lineIndex
                                      === index
                                        ? {
                                            ...item,
                                            unitCost:
                                              event
                                                .target
                                                .value,
                                          }
                                        : item,
                                  ),
                            )
                        }
                      />
                    </label>
                  </div>
                ),
              )}
            </div>


            <div
              style={{
                marginTop: 12,
              }}
            >
              <button
                type="button"
                style={{
                  ...buttonStyle,
                  background:
                    "#f1f5f9",
                }}
                onClick={() =>
                  setLines(
                    (current) => [
                      ...current,
                      {
                        ...EMPTY_LINE,
                      },
                    ],
                  )
                }
              >
                + Add product
              </button>
            </div>


            <label
              style={{
                display: "block",
                marginTop: 14,
              }}
            >
              Notes
              <textarea
                style={{
                  ...inputStyle,
                  minHeight: 70,
                }}
                value={
                  poNotes
                }
                onChange={
                  (event) =>
                    setPoNotes(
                      event
                        .target
                        .value,
                    )
                }
              />
            </label>


            <button
              type="submit"
              disabled={saving}
              style={{
                ...buttonStyle,
                marginTop: 14,
                background:
                  "#0f172a",
                color: "white",
              }}
            >
              <ShoppingCart
                size={16}
              />{" "}
              Create purchase order
            </button>
          </form>
        </section>


        <section style={cardStyle}>
          <div
            style={{
              display: "flex",
              justifyContent:
                "space-between",
              gap: 12,
              flexWrap:
                "wrap",
            }}
          >
            <h2>
              Purchase Orders
            </h2>

            <div
              style={{
                position:
                  "relative",
              }}
            >
              <Search
                size={16}
                style={{
                  position:
                    "absolute",
                  left: 10,
                  top: 12,
                }}
              />

              <input
                placeholder="Search PO..."
                style={{
                  ...inputStyle,
                  paddingLeft:
                    34,
                }}
                value={search}
                onChange={
                  (event) =>
                    setSearch(
                      event
                        .target
                        .value,
                    )
                }
              />
            </div>
          </div>


          {loading ? <p role="status"><Loader2 size={16} /> Loading orders...</p> : null}
            <div
              style={{
                display: "grid",
                gap: 10,
              }}
            >
              {filteredOrders
                .map(
                  (order) => (
                    <div key={order.id}>
                    <button
                      type="button"
                      aria-expanded={selected?.id === order.id}
                      aria-controls={selected?.id === order.id ? "purchase-order-workflow" : undefined}
                      disabled={saving || openingOrderId !== null}
                      onClick={() =>
                        void selectOrder(
                          order.id,
                        )
                      }
                      style={{
                        width: "100%",
                        textAlign:
                          "left",
                        padding:
                          "12px",
                        border:
                          selected?.id
                          === order.id
                            ? "2px solid #0f172a"
                            : "1px solid #e5e7eb",
                        borderRadius:
                          "12px",
                        background:
                          "white",
                        cursor:
                          "pointer",
                      }}
                    >
                      <strong>
                        {
                          order
                            .purchase_order_number
                        }
                      </strong>

                      <div
                        style={{
                          marginTop:
                            5,
                          color:
                            "#64748b",
                        }}
                      >
                        {
                          order
                            .supplier_name
                          || `Supplier #${order.supplier_id}`
                        }
                        {" · "}
                        {
                          order.status
                        }
                        {" · "}
                        {money(
                          order
                            .grand_total,
                        )}
                      </div>
                    </button>
                    {openingOrderId === order.id ? <p role="status">Loading workflow...</p> : null}
                    {selected?.id === order.id ? orderDetails : null}
                    </div>
                  ),
                )}
              {selected && !filteredOrders.some((order) => order.id === selected.id) ? orderDetails : null}
            </div>
        </section>



      </main>
    </AppShell>
  );
}
