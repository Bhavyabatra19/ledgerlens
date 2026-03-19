import { useEffect, useMemo, useState } from "react";
import axios from "axios";

const API = "http://127.0.0.1:8000";

function Card({ title, value }) {
  return (
    <div className="bg-white rounded-2xl shadow border p-4">
      <div className="text-sm text-gray-500">{title}</div>
      <div className="text-2xl font-bold mt-2">{value}</div>
    </div>
  );
}

function FieldLabel({ children }) {
  return (
    <label className="block text-sm font-medium text-gray-700 mb-1">
      {children}
    </label>
  );
}

function Toast({ toast, onClose }) {
  if (!toast) return null;

  return (
    <div className="fixed top-5 right-5 z-50">
      <div className="bg-black text-white px-4 py-3 rounded-xl shadow-lg min-w-[280px] flex items-center justify-between gap-4">
        <span>{toast.message}</span>
        <button onClick={onClose} className="text-white/80 hover:text-white">
          ✕
        </button>
      </div>
    </div>
  );
}

function StatusButton({ label, active, onClick, tone }) {
  const toneMap = {
    green: active
      ? "bg-green-600 text-white border-green-600"
      : "bg-green-50 text-green-800 border-green-200",
    yellow: active
      ? "bg-yellow-500 text-white border-yellow-500"
      : "bg-yellow-50 text-yellow-800 border-yellow-200",
    red: active
      ? "bg-red-600 text-white border-red-600"
      : "bg-red-50 text-red-800 border-red-200",
    gray: active
      ? "bg-gray-800 text-white border-gray-800"
      : "bg-gray-50 text-gray-800 border-gray-200",
    blue: active
      ? "bg-blue-600 text-white border-blue-600"
      : "bg-blue-50 text-blue-800 border-blue-200",
  };

  return (
    <button
      onClick={onClick}
      className={`px-3 py-1.5 rounded-lg border transition ${toneMap[tone]}`}
    >
      {label}
    </button>
  );
}

function InvoiceDetails({ invoice }) {
  return (
    <div className="bg-gray-50 rounded-xl border p-4 m-2">
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div>
          <div className="text-xs text-gray-500 mb-1">Vendor</div>
          <div className="font-medium">{invoice.vendor?.name || "—"}</div>
        </div>

        <div>
          <div className="text-xs text-gray-500 mb-1">Vendor Category</div>
          <div className="font-medium">{invoice.vendor?.category || "—"}</div>
        </div>

        <div>
          <div className="text-xs text-gray-500 mb-1">Vendor Tax ID</div>
          <div className="font-medium">{invoice.vendor?.tax_id || "—"}</div>
        </div>

        <div>
          <div className="text-xs text-gray-500 mb-1">Invoice Date</div>
          <div className="font-medium">{invoice.invoice_date}</div>
        </div>

        <div>
          <div className="text-xs text-gray-500 mb-1">Due Date</div>
          <div className="font-medium">{invoice.due_date}</div>
        </div>

        <div>
          <div className="text-xs text-gray-500 mb-1">Currency</div>
          <div className="font-medium">{invoice.currency_code}</div>
        </div>

        <div>
          <div className="text-xs text-gray-500 mb-1">Subtotal</div>
          <div className="font-medium">
            {invoice.currency_code} {Number(invoice.subtotal).toFixed(2)}
          </div>
        </div>

        <div>
          <div className="text-xs text-gray-500 mb-1">Tax</div>
          <div className="font-medium">
            {invoice.currency_code} {Number(invoice.tax).toFixed(2)}
          </div>
        </div>

        <div>
          <div className="text-xs text-gray-500 mb-1">Total</div>
          <div className="font-medium">
            {invoice.currency_code} {Number(invoice.total).toFixed(2)}
          </div>
        </div>

        <div>
          <div className="text-xs text-gray-500 mb-1">FX Rate to INR</div>
          <div className="font-medium">{Number(invoice.fx_rate_to_inr).toFixed(2)}</div>
        </div>

        <div>
          <div className="text-xs text-gray-500 mb-1">INR Total</div>
          <div className="font-medium">₹{Number(invoice.total_in_inr).toFixed(2)}</div>
        </div>

        <div>
          <div className="text-xs text-gray-500 mb-1">Risk Score</div>
          <div className="font-medium">{Number(invoice.risk_score).toFixed(2)}</div>
        </div>

        <div>
          <div className="text-xs text-gray-500 mb-1">Status</div>
          <div className="font-medium capitalize">{invoice.status}</div>
        </div>

        <div>
          <div className="text-xs text-gray-500 mb-1">Priority</div>
          <div className="font-medium capitalize">{invoice.priority}</div>
        </div>

        <div>
          <div className="text-xs text-gray-500 mb-1">Recommended Action</div>
          <div className="font-medium uppercase">{invoice.recommended_action}</div>
        </div>
      </div>

      <div className="mt-4 border-t pt-4">
        <div className="text-sm font-semibold mb-2">Attachment Preview</div>
        <div className="bg-white border rounded-lg p-4 text-sm text-gray-500">
          PDF/image preview will appear here after we add file storage to invoices.
        </div>
      </div>
    </div>
  );
}

function App() {
  const [summary, setSummary] = useState(null);
  const [forecast, setForecast] = useState(null);
  const [invoices, setInvoices] = useState([]);
  const [vendors, setVendors] = useState([]);
  const [recurringInvoices, setRecurringInvoices] = useState([]);
  const [upcomingPayables, setUpcomingPayables] = useState([]);
  const [toast, setToast] = useState(null);
  const [expandedInvoiceIds, setExpandedInvoiceIds] = useState([]);

  const [isSubmittingInvoice, setIsSubmittingInvoice] = useState(false);
  const [isSubmittingVendor, setIsSubmittingVendor] = useState(false);
  const [isUploadingInvoice, setIsUploadingInvoice] = useState(false);
  const [isSubmittingRecurring, setIsSubmittingRecurring] = useState(false);
  const [creatingFromRecurringKey, setCreatingFromRecurringKey] = useState("");
  const [uploadFile, setUploadFile] = useState(null);

  const [form, setForm] = useState({
    vendor_mode: "existing",
    vendor_id: "",
    invoice_number: "",
    invoice_date: "",
    due_date: "",
    subtotal: "",
    tax_mode: "amount",
    tax_value: "",
  });

  const [newVendor, setNewVendor] = useState({
    name: "",
    tax_id: "",
    category_mode: "existing",
    category: "",
    custom_category: "",
  });

  const [recurringForm, setRecurringForm] = useState({
    vendor_id: "",
    title: "",
    category: "",
    currency_code: "INR",
    base_amount: "",
    tax_mode: "amount",
    tax_value: "",
    frequency: "monthly",
    start_date: "",
    end_date: "",
    expected_day_of_week: "",
    expected_day_of_month: "",
    notes: "",
  });

  const showToast = (message) => {
    setToast({ message });
    setTimeout(() => setToast(null), 2500);
  };

  const fetchData = async () => {
    try {
      const [
        summaryRes,
        forecastRes,
        invoicesRes,
        vendorsRes,
        recurringRes,
        upcomingRes,
      ] = await Promise.all([
        axios.get(`${API}/dashboard/summary`),
        axios.get(`${API}/forecast/summary`),
        axios.get(`${API}/invoices`),
        axios.get(`${API}/vendors`),
        axios.get(`${API}/recurring-invoices`),
        axios.get(`${API}/forecast/upcoming?days=30`),
      ]);

      setSummary(summaryRes.data);
      setForecast(forecastRes.data);
      setInvoices(invoicesRes.data);
      setVendors(vendorsRes.data);
      setRecurringInvoices(recurringRes.data);
      setUpcomingPayables(upcomingRes.data);
    } catch (error) {
      console.error("FETCH ERROR:", error);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  const categoryOptions = useMemo(() => {
    const cats = vendors
      .map((v) => v.category)
      .filter((c) => c && String(c).trim() !== "");
    return [...new Set(cats)];
  }, [vendors]);

  const selectedVendor = useMemo(() => {
    return vendors.find((v) => String(v.id) === String(form.vendor_id)) || null;
  }, [vendors, form.vendor_id]);

  const selectedRecurringVendor = useMemo(() => {
    return vendors.find((v) => String(v.id) === String(recurringForm.vendor_id)) || null;
  }, [vendors, recurringForm.vendor_id]);

  const subtotalNumber = Number(form.subtotal || 0);
  const taxInputNumber = Number(form.tax_value || 0);

  const computedTax = useMemo(() => {
    if (!form.tax_value) return 0;
    if (form.tax_mode === "percent") {
      return (subtotalNumber * taxInputNumber) / 100;
    }
    return taxInputNumber;
  }, [form.tax_mode, subtotalNumber, taxInputNumber, form.tax_value]);

  const computedTotal = useMemo(() => {
    return subtotalNumber + computedTax;
  }, [subtotalNumber, computedTax]);

  const recurringBaseAmount = Number(recurringForm.base_amount || 0);
  const recurringTaxInput = Number(recurringForm.tax_value || 0);

  const recurringTax = useMemo(() => {
    if (!recurringForm.tax_value) return 0;
    if (recurringForm.tax_mode === "percent") {
      return (recurringBaseAmount * recurringTaxInput) / 100;
    }
    return recurringTaxInput;
  }, [
    recurringForm.tax_mode,
    recurringForm.tax_value,
    recurringBaseAmount,
    recurringTaxInput,
  ]);

  const recurringTotal = useMemo(() => {
    return recurringBaseAmount + recurringTax;
  }, [recurringBaseAmount, recurringTax]);

  const displayedCategory =
    form.vendor_mode === "existing"
      ? selectedVendor?.category || "—"
      : newVendor.category_mode === "existing"
      ? newVendor.category || "—"
      : newVendor.custom_category || "—";

  const resetInvoiceForm = () => {
    setForm({
      vendor_mode: "existing",
      vendor_id: "",
      invoice_number: "",
      invoice_date: "",
      due_date: "",
      subtotal: "",
      tax_mode: "amount",
      tax_value: "",
    });

    setNewVendor({
      name: "",
      tax_id: "",
      category_mode: "existing",
      category: "",
      custom_category: "",
    });
  };

  const resetRecurringForm = () => {
    setRecurringForm({
      vendor_id: "",
      title: "",
      category: "",
      currency_code: "INR",
      base_amount: "",
      tax_mode: "amount",
      tax_value: "",
      frequency: "monthly",
      start_date: "",
      end_date: "",
      expected_day_of_week: "",
      expected_day_of_month: "",
      notes: "",
    });
  };

  const createVendorIfNeeded = async () => {
    if (form.vendor_mode === "existing") {
      return Number(form.vendor_id);
    }

    const finalCategory =
      newVendor.category_mode === "custom"
        ? newVendor.custom_category.trim()
        : newVendor.category.trim();

    const res = await axios.post(`${API}/vendors`, {
      name: newVendor.name.trim(),
      tax_id: newVendor.tax_id.trim() || null,
      category: finalCategory || null,
    });

    return res.data.id;
  };

  const handleSubmitInvoice = async (e) => {
    e.preventDefault();

    try {
      setIsSubmittingInvoice(true);

      const vendorId = await createVendorIfNeeded();

      await axios.post(`${API}/invoices`, {
        vendor_id: vendorId,
        invoice_number: form.invoice_number.trim(),
        invoice_date: form.invoice_date,
        due_date: form.due_date,
        currency_code: "INR",
        subtotal: subtotalNumber,
        tax: Number(computedTax.toFixed(2)),
        total: Number(computedTotal.toFixed(2)),
        status: "unpaid",
      });

      resetInvoiceForm();
      await fetchData();
      showToast("Invoice saved successfully.");
    } catch (error) {
      console.error("INVOICE SUBMIT ERROR:", error);
      showToast("Could not save invoice.");
    } finally {
      setIsSubmittingInvoice(false);
    }
  };

  const handleCreateVendorOnly = async (e) => {
    e.preventDefault();

    try {
      setIsSubmittingVendor(true);

      const finalCategory =
        newVendor.category_mode === "custom"
          ? newVendor.custom_category.trim()
          : newVendor.category.trim();

      await axios.post(`${API}/vendors`, {
        name: newVendor.name.trim(),
        tax_id: newVendor.tax_id.trim() || null,
        category: finalCategory || null,
      });

      setNewVendor({
        name: "",
        tax_id: "",
        category_mode: "existing",
        category: "",
        custom_category: "",
      });

      await fetchData();
      showToast("Vendor added successfully.");
    } catch (error) {
      console.error("VENDOR CREATE ERROR:", error);
      showToast("Could not create vendor.");
    } finally {
      setIsSubmittingVendor(false);
    }
  };

  const updateInvoiceStatus = async (invoiceId, status) => {
    try {
      await axios.patch(`${API}/invoices/${invoiceId}/status`, { status });
      await fetchData();
      showToast(`Invoice marked as ${status}.`);
    } catch (error) {
      console.error("STATUS UPDATE ERROR:", error);
      showToast("Could not update invoice status.");
    }
  };

  const handleUploadInvoice = async (e) => {
    e.preventDefault();

    if (!uploadFile) {
      showToast("Please select a PDF invoice first.");
      return;
    }

    try {
      setIsUploadingInvoice(true);

      const formData = new FormData();
      formData.append("file", uploadFile);

      await axios.post(`${API}/invoices/upload`, formData, {
        headers: { "Content-Type": "multipart/form-data" },
      });

      setUploadFile(null);
      const input = document.getElementById("invoice-upload-input");
      if (input) input.value = "";
      await fetchData();
      showToast("Invoice uploaded and parsed successfully.");
    } catch (error) {
      console.error("UPLOAD ERROR:", error);
      showToast("Could not parse PDF.");
    } finally {
      setIsUploadingInvoice(false);
    }
  };

  const handleSubmitRecurring = async (e) => {
    e.preventDefault();

    try {
      setIsSubmittingRecurring(true);

      await axios.post(`${API}/recurring-invoices`, {
        vendor_id: Number(recurringForm.vendor_id),
        title: recurringForm.title.trim(),
        category:
          recurringForm.category.trim() ||
          selectedRecurringVendor?.category ||
          null,
        currency_code: recurringForm.currency_code,
        base_amount: Number(recurringBaseAmount.toFixed(2)),
        tax_amount: Number(recurringTax.toFixed(2)),
        total_amount: Number(recurringTotal.toFixed(2)),
        frequency: recurringForm.frequency,
        start_date: recurringForm.start_date,
        end_date: recurringForm.end_date || null,
        expected_day_of_week:
          recurringForm.frequency === "weekly"
            ? recurringForm.expected_day_of_week || null
            : null,
        expected_day_of_month:
          recurringForm.frequency === "monthly" &&
          recurringForm.expected_day_of_month
            ? Number(recurringForm.expected_day_of_month)
            : null,
        is_active: true,
        notes: recurringForm.notes.trim() || null,
      });

      resetRecurringForm();
      await fetchData();
      showToast("Recurring payment added successfully.");
    } catch (error) {
      console.error("RECURRING SUBMIT ERROR:", error);
      showToast("Could not save recurring payment.");
    } finally {
      setIsSubmittingRecurring(false);
    }
  };

  const handleCreateInvoiceFromRecurring = async (item) => {
    const key = `${item.recurring_id}-${item.due_date}`;

    try {
      setCreatingFromRecurringKey(key);

      await axios.post(
        `${API}/forecast/upcoming/${item.recurring_id}/create-invoice`,
        null,
        {
          params: { due_date: item.due_date },
        }
      );

      await fetchData();
      showToast("Invoice created from recurring payable.");
    } catch (error) {
      console.error("CREATE FROM RECURRING ERROR:", error);
      showToast("Could not create invoice from recurring payable.");
    } finally {
      setCreatingFromRecurringKey("");
    }
  };

  const toggleExpandedInvoice = (invoiceId) => {
    setExpandedInvoiceIds((prev) =>
      prev.includes(invoiceId)
        ? prev.filter((id) => id !== invoiceId)
        : [...prev, invoiceId]
    );
  };

  return (
    <div className="min-h-screen bg-gray-100 p-8">
      <Toast toast={toast} onClose={() => setToast(null)} />

      <div className="max-w-7xl mx-auto">
        <h1 className="text-5xl font-bold mb-6">LedgerLens</h1>

        <div className="bg-white p-6 rounded-2xl shadow mb-8">
          <h2 className="text-2xl font-semibold mb-4">Upload Invoice PDF</h2>
          <form
            onSubmit={handleUploadInvoice}
            className="flex flex-col md:flex-row gap-4 items-start md:items-end"
          >
            <div className="flex-1 w-full">
              <FieldLabel>Invoice PDF</FieldLabel>
              <input
                id="invoice-upload-input"
                type="file"
                accept="application/pdf"
                onChange={(e) => setUploadFile(e.target.files?.[0] || null)}
                className="w-full border p-3 rounded-lg bg-white"
              />
            </div>

            <button
              type="submit"
              disabled={isUploadingInvoice}
              className="bg-black text-white rounded-lg px-5 py-3 disabled:opacity-50"
            >
              {isUploadingInvoice ? "Uploading..." : "Upload & Parse"}
            </button>
          </form>
        </div>

        <div className="bg-white p-6 rounded-2xl shadow mb-8">
          <h2 className="text-2xl font-semibold mb-4">Recurring Payments</h2>

          <form
            onSubmit={handleSubmitRecurring}
            className="grid grid-cols-1 md:grid-cols-4 gap-4"
          >
            <div>
              <FieldLabel>Vendor</FieldLabel>
              <select
                value={recurringForm.vendor_id}
                onChange={(e) =>
                  setRecurringForm((prev) => ({
                    ...prev,
                    vendor_id: e.target.value,
                    category:
                      vendors.find((v) => String(v.id) === e.target.value)
                        ?.category || "",
                  }))
                }
                className="w-full border p-3 rounded-lg"
                required
              >
                <option value="">Select Vendor</option>
                {vendors.map((v) => (
                  <option key={v.id} value={v.id}>
                    {v.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <FieldLabel>Title</FieldLabel>
              <input
                value={recurringForm.title}
                onChange={(e) =>
                  setRecurringForm((prev) => ({
                    ...prev,
                    title: e.target.value,
                  }))
                }
                placeholder="e.g. Monthly Rent"
                className="w-full border p-3 rounded-lg"
                required
              />
            </div>

            <div>
              <FieldLabel>Category</FieldLabel>
              <input
                value={recurringForm.category}
                onChange={(e) =>
                  setRecurringForm((prev) => ({
                    ...prev,
                    category: e.target.value,
                  }))
                }
                placeholder="Auto or custom"
                className="w-full border p-3 rounded-lg"
              />
            </div>

            <div>
              <FieldLabel>Currency</FieldLabel>
              <select
                value={recurringForm.currency_code}
                onChange={(e) =>
                  setRecurringForm((prev) => ({
                    ...prev,
                    currency_code: e.target.value,
                  }))
                }
                className="w-full border p-3 rounded-lg"
              >
                <option value="INR">INR</option>
                <option value="USD">USD</option>
                <option value="EUR">EUR</option>
                <option value="GBP">GBP</option>
                <option value="AED">AED</option>
              </select>
            </div>

            <div>
              <FieldLabel>Base Amount</FieldLabel>
              <input
                type="number"
                min="0"
                step="0.01"
                value={recurringForm.base_amount}
                onChange={(e) =>
                  setRecurringForm((prev) => ({
                    ...prev,
                    base_amount: e.target.value,
                  }))
                }
                placeholder="0.00"
                className="w-full border p-3 rounded-lg"
                required
              />
            </div>

            <div>
              <FieldLabel>Tax Input Type</FieldLabel>
              <select
                value={recurringForm.tax_mode}
                onChange={(e) =>
                  setRecurringForm((prev) => ({
                    ...prev,
                    tax_mode: e.target.value,
                  }))
                }
                className="w-full border p-3 rounded-lg"
              >
                <option value="amount">Tax Amount</option>
                <option value="percent">Tax %</option>
              </select>
            </div>

            <div>
              <FieldLabel>
                {recurringForm.tax_mode === "percent" ? "Tax %" : "Tax Amount"}
              </FieldLabel>
              <input
                type="number"
                min="0"
                step="0.01"
                value={recurringForm.tax_value}
                onChange={(e) =>
                  setRecurringForm((prev) => ({
                    ...prev,
                    tax_value: e.target.value,
                  }))
                }
                placeholder={recurringForm.tax_mode === "percent" ? "18" : "0.00"}
                className="w-full border p-3 rounded-lg"
              />
            </div>

            <div>
              <FieldLabel>Calculated Total</FieldLabel>
              <input
                value={Number(recurringTotal).toFixed(2)}
                readOnly
                className="w-full border p-3 rounded-lg bg-gray-50"
              />
            </div>

            <div>
              <FieldLabel>Frequency</FieldLabel>
              <select
                value={recurringForm.frequency}
                onChange={(e) =>
                  setRecurringForm((prev) => ({
                    ...prev,
                    frequency: e.target.value,
                    expected_day_of_week: "",
                    expected_day_of_month: "",
                  }))
                }
                className="w-full border p-3 rounded-lg"
              >
                <option value="daily">Daily</option>
                <option value="weekly">Weekly</option>
                <option value="monthly">Monthly</option>
              </select>
            </div>

            <div>
              <FieldLabel>Start Date</FieldLabel>
              <input
                type="date"
                value={recurringForm.start_date}
                onChange={(e) =>
                  setRecurringForm((prev) => ({
                    ...prev,
                    start_date: e.target.value,
                  }))
                }
                className="w-full border p-3 rounded-lg"
                required
              />
            </div>

            <div>
              <FieldLabel>End Date</FieldLabel>
              <input
                type="date"
                value={recurringForm.end_date}
                onChange={(e) =>
                  setRecurringForm((prev) => ({
                    ...prev,
                    end_date: e.target.value,
                  }))
                }
                className="w-full border p-3 rounded-lg"
              />
            </div>

            {recurringForm.frequency === "weekly" && (
              <div>
                <FieldLabel>Expected Day of Week</FieldLabel>
                <select
                  value={recurringForm.expected_day_of_week}
                  onChange={(e) =>
                    setRecurringForm((prev) => ({
                      ...prev,
                      expected_day_of_week: e.target.value,
                    }))
                  }
                  className="w-full border p-3 rounded-lg"
                >
                  <option value="">Select day</option>
                  <option value="monday">Monday</option>
                  <option value="tuesday">Tuesday</option>
                  <option value="wednesday">Wednesday</option>
                  <option value="thursday">Thursday</option>
                  <option value="friday">Friday</option>
                  <option value="saturday">Saturday</option>
                  <option value="sunday">Sunday</option>
                </select>
              </div>
            )}

            {recurringForm.frequency === "monthly" && (
              <div>
                <FieldLabel>Expected Day of Month</FieldLabel>
                <input
                  type="number"
                  min="1"
                  max="31"
                  value={recurringForm.expected_day_of_month}
                  onChange={(e) =>
                    setRecurringForm((prev) => ({
                      ...prev,
                      expected_day_of_month: e.target.value,
                    }))
                  }
                  placeholder="e.g. 5"
                  className="w-full border p-3 rounded-lg"
                />
              </div>
            )}

            <div className="md:col-span-4">
              <FieldLabel>Notes</FieldLabel>
              <input
                value={recurringForm.notes}
                onChange={(e) =>
                  setRecurringForm((prev) => ({
                    ...prev,
                    notes: e.target.value,
                  }))
                }
                placeholder="Optional notes"
                className="w-full border p-3 rounded-lg"
              />
            </div>

            <div className="md:col-span-4">
              <button
                type="submit"
                disabled={
                  isSubmittingRecurring ||
                  !recurringForm.vendor_id ||
                  !recurringForm.title ||
                  !recurringForm.base_amount ||
                  !recurringForm.start_date
                }
                className="bg-black text-white rounded-lg px-5 py-3 disabled:opacity-50"
              >
                {isSubmittingRecurring ? "Saving..." : "Save Recurring Payment"}
              </button>
            </div>
          </form>
        </div>

        {summary && (
          <div className="grid grid-cols-1 md:grid-cols-5 gap-4 mb-4">
            <Card title="Total Outstanding (INR)" value={`₹${summary.total_outstanding}`} />
            <Card title="Overdue (INR)" value={`₹${summary.overdue_amount}`} />
            <Card title="Due This Week (INR)" value={`₹${summary.due_this_week}`} />
            <Card title="Audit Count" value={summary.audit_count} />
            <Card title="Invoices" value={summary.invoice_count} />
          </div>
        )}

        {forecast && (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-8">
            <Card title="Cash Needed Next 7 Days" value={`₹${forecast.cash_needed_7_days}`} />
            <Card title="Cash Needed Next 30 Days" value={`₹${forecast.cash_needed_30_days}`} />
            <Card title="Recurring Payments" value={forecast.recurring_count} />
          </div>
        )}

        <div className="bg-white rounded-2xl shadow p-4 mb-8">
          <h2 className="text-xl font-semibold mb-4">Upcoming Expected Payables</h2>

          <table className="w-full text-sm">
            <thead>
              <tr className="border-b">
                <th className="p-2 text-left">Vendor</th>
                <th className="p-2 text-left">Title</th>
                <th className="p-2 text-left">Category</th>
                <th className="p-2 text-left">Due Date</th>
                <th className="p-2 text-left">Frequency</th>
                <th className="p-2 text-left">Original Total</th>
                <th className="p-2 text-left">INR Total</th>
                <th className="p-2 text-left">Action</th>
              </tr>
            </thead>
            <tbody>
              {upcomingPayables.map((item) => {
                const key = `${item.recurring_id}-${item.due_date}`;
                return (
                  <tr key={key} className="border-b">
                    <td className="p-2">{item.vendor_name}</td>
                    <td className="p-2">{item.title}</td>
                    <td className="p-2">{item.category || "—"}</td>
                    <td className="p-2">{item.due_date}</td>
                    <td className="p-2 capitalize">{item.frequency}</td>
                    <td className="p-2">
                      {item.currency_code} {Number(item.total_amount).toFixed(2)}
                    </td>
                    <td className="p-2">₹{Number(item.total_amount_in_inr).toFixed(2)}</td>
                    <td className="p-2">
                      <button
                        onClick={() => handleCreateInvoiceFromRecurring(item)}
                        disabled={creatingFromRecurringKey === key}
                        className="px-3 py-2 rounded-lg border bg-blue-50 text-blue-800 border-blue-200 disabled:opacity-50"
                      >
                        {creatingFromRecurringKey === key ? "Creating..." : "Create Invoice"}
                      </button>
                    </td>
                  </tr>
                );
              })}

              {upcomingPayables.length === 0 && (
                <tr>
                  <td colSpan="8" className="p-4 text-center text-gray-500">
                    No upcoming expected payables.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        <div className="bg-white rounded-2xl shadow p-4 mb-8">
          <h2 className="text-xl font-semibold mb-4">Recurring Payment Templates</h2>

          <table className="w-full text-sm">
            <thead>
              <tr className="border-b">
                <th className="p-2 text-left">Vendor</th>
                <th className="p-2 text-left">Title</th>
                <th className="p-2 text-left">Category</th>
                <th className="p-2 text-left">Frequency</th>
                <th className="p-2 text-left">Currency</th>
                <th className="p-2 text-left">Original Total</th>
                <th className="p-2 text-left">INR Total</th>
                <th className="p-2 text-left">Start Date</th>
                <th className="p-2 text-left">End Date</th>
                <th className="p-2 text-left">Active</th>
              </tr>
            </thead>
            <tbody>
              {recurringInvoices.map((item) => (
                <tr key={item.id} className="border-b">
                  <td className="p-2">{item.vendor?.name || "—"}</td>
                  <td className="p-2">{item.title}</td>
                  <td className="p-2">{item.category || "—"}</td>
                  <td className="p-2 capitalize">{item.frequency}</td>
                  <td className="p-2">{item.currency_code}</td>
                  <td className="p-2">
                    {item.currency_code} {Number(item.total_amount).toFixed(2)}
                  </td>
                  <td className="p-2">₹{Number(item.total_amount_in_inr).toFixed(2)}</td>
                  <td className="p-2">{item.start_date}</td>
                  <td className="p-2">{item.end_date || "—"}</td>
                  <td className="p-2">{item.is_active ? "Yes" : "No"}</td>
                </tr>
              ))}

              {recurringInvoices.length === 0 && (
                <tr>
                  <td colSpan="10" className="p-4 text-center text-gray-500">
                    No recurring payments yet.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        <div className="bg-white rounded-2xl shadow p-4 mb-8">
          <h2 className="text-xl font-semibold mb-4">Manual Invoice Entry</h2>

          <div className="mb-6">
            <div className="flex gap-2 mb-4">
              <button
                type="button"
                onClick={() => setForm((prev) => ({ ...prev, vendor_mode: "existing" }))}
                className={`px-4 py-2 rounded-lg border ${
                  form.vendor_mode === "existing"
                    ? "bg-black text-white border-black"
                    : "bg-white text-black border-gray-300"
                }`}
              >
                Existing Vendor
              </button>

              <button
                type="button"
                onClick={() => setForm((prev) => ({ ...prev, vendor_mode: "new" }))}
                className={`px-4 py-2 rounded-lg border ${
                  form.vendor_mode === "new"
                    ? "bg-black text-white border-black"
                    : "bg-white text-black border-gray-300"
                }`}
              >
                New Vendor
              </button>
            </div>

            <form onSubmit={handleSubmitInvoice} className="space-y-6">
              {form.vendor_mode === "existing" ? (
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div>
                    <FieldLabel>Vendor</FieldLabel>
                    <select
                      value={form.vendor_id}
                      onChange={(e) =>
                        setForm((prev) => ({ ...prev, vendor_id: e.target.value }))
                      }
                      className="w-full border p-3 rounded-lg"
                      required
                    >
                      <option value="">Select Vendor</option>
                      {vendors.map((v) => (
                        <option key={v.id} value={v.id}>
                          {v.name}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <FieldLabel>Vendor Category</FieldLabel>
                    <input
                      value={selectedVendor?.category || ""}
                      readOnly
                      className="w-full border p-3 rounded-lg bg-gray-50"
                    />
                  </div>

                  <div>
                    <FieldLabel>Vendor Tax ID</FieldLabel>
                    <input
                      value={selectedVendor?.tax_id || ""}
                      readOnly
                      className="w-full border p-3 rounded-lg bg-gray-50"
                    />
                  </div>
                </div>
              ) : (
                <div className="border rounded-xl p-4 bg-gray-50">
                  <div className="flex items-center justify-between mb-4">
                    <h3 className="text-lg font-semibold">New Vendor Details</h3>

                    <button
                      type="button"
                      onClick={handleCreateVendorOnly}
                      disabled={
                        isSubmittingVendor ||
                        !newVendor.name.trim() ||
                        (newVendor.category_mode === "existing" &&
                          !newVendor.category.trim()) ||
                        (newVendor.category_mode === "custom" &&
                          !newVendor.custom_category.trim())
                      }
                      className="px-4 py-2 rounded-lg bg-white border border-black disabled:opacity-50"
                    >
                      {isSubmittingVendor ? "Adding..." : "Add Vendor Only"}
                    </button>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                    <div>
                      <FieldLabel>Vendor Name</FieldLabel>
                      <input
                        value={newVendor.name}
                        onChange={(e) =>
                          setNewVendor((prev) => ({ ...prev, name: e.target.value }))
                        }
                        className="w-full border p-3 rounded-lg"
                        required={form.vendor_mode === "new"}
                      />
                    </div>

                    <div>
                      <FieldLabel>Vendor Tax ID</FieldLabel>
                      <input
                        value={newVendor.tax_id}
                        onChange={(e) =>
                          setNewVendor((prev) => ({ ...prev, tax_id: e.target.value }))
                        }
                        className="w-full border p-3 rounded-lg"
                      />
                    </div>

                    <div>
                      <FieldLabel>Category Mode</FieldLabel>
                      <select
                        value={newVendor.category_mode}
                        onChange={(e) =>
                          setNewVendor((prev) => ({
                            ...prev,
                            category_mode: e.target.value,
                            category: "",
                            custom_category: "",
                          }))
                        }
                        className="w-full border p-3 rounded-lg"
                      >
                        <option value="existing">Choose Existing Category</option>
                        <option value="custom">Create New Category</option>
                      </select>
                    </div>

                    {newVendor.category_mode === "existing" ? (
                      <div>
                        <FieldLabel>Vendor Category</FieldLabel>
                        <select
                          value={newVendor.category}
                          onChange={(e) =>
                            setNewVendor((prev) => ({
                              ...prev,
                              category: e.target.value,
                            }))
                          }
                          className="w-full border p-3 rounded-lg"
                          required={form.vendor_mode === "new"}
                        >
                          <option value="">Select Category</option>
                          {categoryOptions.map((cat) => (
                            <option key={cat} value={cat}>
                              {cat}
                            </option>
                          ))}
                        </select>
                      </div>
                    ) : (
                      <div>
                        <FieldLabel>New Category Name</FieldLabel>
                        <input
                          value={newVendor.custom_category}
                          onChange={(e) =>
                            setNewVendor((prev) => ({
                              ...prev,
                              custom_category: e.target.value,
                            }))
                          }
                          className="w-full border p-3 rounded-lg"
                          required={form.vendor_mode === "new"}
                        />
                      </div>
                    )}
                  </div>
                </div>
              )}

              <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                <div>
                  <FieldLabel>Invoice Number</FieldLabel>
                  <input
                    value={form.invoice_number}
                    onChange={(e) =>
                      setForm((prev) => ({ ...prev, invoice_number: e.target.value }))
                    }
                    className="w-full border p-3 rounded-lg"
                    required
                  />
                </div>

                <div>
                  <FieldLabel>Invoice Date</FieldLabel>
                  <input
                    type="date"
                    value={form.invoice_date}
                    onChange={(e) =>
                      setForm((prev) => ({ ...prev, invoice_date: e.target.value }))
                    }
                    className="w-full border p-3 rounded-lg"
                    required
                  />
                </div>

                <div>
                  <FieldLabel>Due Date</FieldLabel>
                  <input
                    type="date"
                    value={form.due_date}
                    onChange={(e) =>
                      setForm((prev) => ({ ...prev, due_date: e.target.value }))
                    }
                    className="w-full border p-3 rounded-lg"
                    required
                  />
                </div>

                <div>
                  <FieldLabel>Vendor Category</FieldLabel>
                  <input
                    value={displayedCategory}
                    readOnly
                    className="w-full border p-3 rounded-lg bg-gray-50"
                  />
                </div>

                <div>
                  <FieldLabel>Subtotal</FieldLabel>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={form.subtotal}
                    onChange={(e) =>
                      setForm((prev) => ({ ...prev, subtotal: e.target.value }))
                    }
                    className="w-full border p-3 rounded-lg"
                    required
                  />
                </div>

                <div>
                  <FieldLabel>Tax Input Type</FieldLabel>
                  <select
                    value={form.tax_mode}
                    onChange={(e) =>
                      setForm((prev) => ({ ...prev, tax_mode: e.target.value }))
                    }
                    className="w-full border p-3 rounded-lg"
                  >
                    <option value="amount">Tax Amount</option>
                    <option value="percent">Tax %</option>
                  </select>
                </div>

                <div>
                  <FieldLabel>
                    {form.tax_mode === "percent" ? "Tax %" : "Tax Amount"}
                  </FieldLabel>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={form.tax_value}
                    onChange={(e) =>
                      setForm((prev) => ({ ...prev, tax_value: e.target.value }))
                    }
                    className="w-full border p-3 rounded-lg"
                    required
                  />
                </div>

                <div>
                  <FieldLabel>Total</FieldLabel>
                  <input
                    value={Number(computedTotal).toFixed(2)}
                    readOnly
                    className="w-full border p-3 rounded-lg bg-gray-50"
                  />
                </div>
              </div>

              <div className="flex gap-3">
                <button
                  type="submit"
                  disabled={
                    isSubmittingInvoice ||
                    !form.invoice_number ||
                    !form.invoice_date ||
                    !form.due_date ||
                    !form.subtotal ||
                    !form.tax_value ||
                    (form.vendor_mode === "existing" && !form.vendor_id) ||
                    (form.vendor_mode === "new" &&
                      (!newVendor.name.trim() ||
                        (newVendor.category_mode === "existing" &&
                          !newVendor.category.trim()) ||
                        (newVendor.category_mode === "custom" &&
                          !newVendor.custom_category.trim())))
                  }
                  className="bg-black text-white rounded-lg px-5 py-3 disabled:opacity-50"
                >
                  {isSubmittingInvoice ? "Saving..." : "Save Invoice"}
                </button>

                <button
                  type="button"
                  onClick={resetInvoiceForm}
                  className="bg-white text-black border border-gray-300 rounded-lg px-5 py-3"
                >
                  Reset
                </button>
              </div>
            </form>
          </div>
        </div>

        <div className="bg-white rounded-2xl shadow p-4">
          <h2 className="text-xl font-semibold mb-4">Invoices</h2>

          <table className="w-full text-sm">
            <thead>
              <tr className="border-b">
                <th className="p-2 text-left"></th>
                <th className="p-2 text-left">Vendor</th>
                <th className="p-2 text-left">Category</th>
                <th className="p-2 text-left">Invoice</th>
                <th className="p-2 text-left">Due</th>
                <th className="p-2 text-left">Currency</th>
                <th className="p-2 text-left">Original Total</th>
                <th className="p-2 text-left">INR Total</th>
                <th className="p-2 text-left">FX Rate</th>
                <th className="p-2 text-left">Status</th>
                <th className="p-2 text-left">Priority</th>
                <th className="p-2 text-left">Action</th>
                <th className="p-2 text-left">Update Status</th>
              </tr>
            </thead>
            <tbody>
              {invoices.map((inv) => {
                const isExpanded = expandedInvoiceIds.includes(inv.id);

                return (
                  <>
                    <tr key={inv.id} className="border-b">
                      <td className="p-2">
                        <button
                          onClick={() => toggleExpandedInvoice(inv.id)}
                          className="px-2 py-1 rounded border bg-gray-50"
                        >
                          {isExpanded ? "−" : "+"}
                        </button>
                      </td>
                      <td className="p-2">{inv.vendor?.name || "—"}</td>
                      <td className="p-2">{inv.vendor?.category || "—"}</td>
                      <td className="p-2">{inv.invoice_number}</td>
                      <td className="p-2">{inv.due_date}</td>
                      <td className="p-2">{inv.currency_code}</td>
                      <td className="p-2">
                        {inv.currency_code} {Number(inv.total).toFixed(2)}
                      </td>
                      <td className="p-2">₹{Number(inv.total_in_inr).toFixed(2)}</td>
                      <td className="p-2">{Number(inv.fx_rate_to_inr).toFixed(2)}</td>
                      <td className="p-2 capitalize">{inv.status}</td>
                      <td className="p-2 capitalize">{inv.priority}</td>
                      <td className="p-2 uppercase">{inv.recommended_action}</td>
                      <td className="p-2">
                        <div className="flex flex-wrap gap-2">
                          <StatusButton
                            label="Paid"
                            tone="green"
                            active={inv.status === "paid"}
                            onClick={() => updateInvoiceStatus(inv.id, "paid")}
                          />
                          <StatusButton
                            label="Hold"
                            tone="yellow"
                            active={inv.status === "hold"}
                            onClick={() => updateInvoiceStatus(inv.id, "hold")}
                          />
                          <StatusButton
                            label="Audit"
                            tone="red"
                            active={inv.status === "audit"}
                            onClick={() => updateInvoiceStatus(inv.id, "audit")}
                          />
                          <StatusButton
                            label="Reset"
                            tone="gray"
                            active={inv.status === "unpaid"}
                            onClick={() => updateInvoiceStatus(inv.id, "unpaid")}
                          />
                        </div>
                      </td>
                    </tr>

                    {isExpanded && (
                      <tr>
                        <td colSpan="13" className="p-0">
                          <InvoiceDetails invoice={inv} />
                        </td>
                      </tr>
                    )}
                  </>
                );
              })}

              {invoices.length === 0 && (
                <tr>
                  <td colSpan="13" className="p-4 text-center text-gray-500">
                    No invoices yet.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

export default App;