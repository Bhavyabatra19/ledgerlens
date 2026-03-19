import re
from datetime import datetime, date
import fitz  # PyMuPDF


CATEGORY_KEYWORDS = {
    "Food": [
        "restaurant", "cafe", "meal", "delicious", "kitchen", "foods",
        "bakery", "beverage", "dine", "receipt", "table", "menu"
    ],
    "Supplies": [
        "traders", "supplies", "stationery", "packaging", "consumables",
        "wholesale", "distributors"
    ],
    "Utilities": [
        "electric", "electricity", "water", "internet", "broadband", "telecom", "gas"
    ],
    "Maintenance": [
        "repair", "maintenance", "service", "cleaning", "hardware", "plumbing", "electrical"
    ],
    "Transport": [
        "transport", "logistics", "courier", "delivery", "freight", "cargo"
    ],
}

CURRENCY_PATTERNS = [
    ("USD", [r"\bUSD\b", r"\bUS DOLLAR\b", r"\$"]),
    ("EUR", [r"\bEUR\b", r"\bEURO\b", r"€"]),
    ("GBP", [r"\bGBP\b", r"\bPOUND\b", r"£"]),
    ("AED", [r"\bAED\b", r"\bDIRHAM\b"]),
    ("INR", [r"\bINR\b", r"\bRUPEES\b", r"\bRS\.?\b", r"₹"]),
]


def extract_text_from_pdf(file_bytes: bytes) -> str:
    text_parts = []
    with fitz.open(stream=file_bytes, filetype="pdf") as doc:
        for page in doc:
            text_parts.append(page.get_text("text"))
    return "\n".join(text_parts)


def normalize_spaces(text: str) -> str:
    text = text.replace("\xa0", " ")
    text = text.replace("■", " ")
    text = text.replace("●", " ")
    text = text.replace("•", " ")
    text = re.sub(r"[ \t]+", " ", text)
    return text


def clean_line(line: str) -> str:
    return normalize_spaces(line).strip()


def get_lines(text: str):
    return [clean_line(line) for line in text.splitlines() if clean_line(line)]


def detect_currency(text: str) -> str:
    upper_text = text.upper()
    for code, patterns in CURRENCY_PATTERNS:
        for pattern in patterns:
            if re.search(pattern, upper_text, re.IGNORECASE):
                return code
    return "INR"


def parse_amount(value: str):
    if not value:
        return None
    cleaned = (
        value.replace(",", "")
        .replace("₹", "")
        .replace("$", "")
        .replace("€", "")
        .replace("£", "")
        .replace("INR", "")
        .replace("USD", "")
        .replace("EUR", "")
        .replace("GBP", "")
        .replace("AED", "")
        .replace("Rs.", "")
        .replace("Rs", "")
        .replace("■", "")
        .strip()
    )
    cleaned = re.sub(r"[^\d.]", "", cleaned)
    if not cleaned:
        return None
    try:
        return float(cleaned)
    except ValueError:
        return None


def parse_date(value: str):
    if not value:
        return None

    value = clean_line(value)
    value = re.sub(r"\bTime\s*:.*$", "", value, flags=re.IGNORECASE).strip()

    formats = [
        "%Y-%m-%d",
        "%d-%m-%Y",
        "%d/%m/%Y",
        "%m/%d/%Y",
        "%d.%m.%Y",
        "%d %b %Y",
        "%d %B %Y",
        "%d-%b-%Y",
        "%d-%B-%Y",
    ]

    for fmt in formats:
        try:
            return datetime.strptime(value, fmt).date()
        except ValueError:
            continue

    return None


def find_first(patterns, text, flags=re.IGNORECASE):
    for pattern in patterns:
        match = re.search(pattern, text, flags)
        if match:
            return clean_line(match.group(1))
    return None


def find_line_after_label(lines, label):
    for i, line in enumerate(lines):
        if clean_line(line).lower() == label.lower():
            if i + 1 < len(lines):
                return clean_line(lines[i + 1])
    return None


def infer_vendor_from_lines(lines):
    blocked_words = [
        "invoice", "tax invoice", "bill", "subtotal", "total", "amount", "due date",
        "invoice date", "gst", "vat", "pan", "email", "phone", "qty", "description",
        "receipt", "welcome", "vendor category", "bill to", "notes"
    ]

    for line in lines[:15]:
        lower = line.lower()
        if any(word in lower for word in blocked_words):
            continue
        if len(line) < 3:
            continue
        # allow address lines to be skipped if company name already likely above
        if re.search(r"\d{5,}", line):
            continue
        return line

    return "Unknown Vendor"


def infer_category(vendor_name: str, text: str):
    explicit = find_first(
        [
            r"vendor\s*category\s*[:\-]?\s*([A-Za-z &]+)",
            r"category\s*[:\-]?\s*([A-Za-z &]+)",
        ],
        text,
    )
    if explicit:
        return explicit

    lines = get_lines(text)
    explicit_line = find_line_after_label(lines, "Vendor Category")
    if explicit_line:
        return explicit_line

    blob = f"{vendor_name} {text}".lower()
    for category, keywords in CATEGORY_KEYWORDS.items():
        if any(keyword in blob for keyword in keywords):
            return category
    return "Uncategorized"


def extract_labeled_amount(label_patterns, text):
    for pattern in label_patterns:
        matches = re.findall(pattern, text, re.IGNORECASE)
        if matches:
            amt = parse_amount(matches[-1])
            if amt is not None:
                return amt
    return None


def infer_subtotal_tax_total(text: str):
    subtotal = extract_labeled_amount(
        [
            r"subtotal\s*[:\-]?\s*(?:₹|\$|€|£|INR|USD|EUR|GBP|AED|Rs\.?\s*)?\s*([0-9■ ,]+(?:\.[0-9]{1,2})?)",
            r"sub total\s*[:\-]?\s*(?:₹|\$|€|£|INR|USD|EUR|GBP|AED|Rs\.?\s*)?\s*([0-9■ ,]+(?:\.[0-9]{1,2})?)",
            r"taxable value\s*[:\-]?\s*(?:₹|\$|€|£|INR|USD|EUR|GBP|AED|Rs\.?\s*)?\s*([0-9■ ,]+(?:\.[0-9]{1,2})?)",
        ],
        text,
    )

    tax = extract_labeled_amount(
        [
            r"(?:gst|cgst|sgst|igst|vat|tax)\s*[:\-]?\s*(?:₹|\$|€|£|INR|USD|EUR|GBP|AED|Rs\.?\s*)?\s*([0-9■ ,]+(?:\.[0-9]{1,2})?)",
        ],
        text,
    )

    total = extract_labeled_amount(
        [
            r"grand total\s*[:\-]?\s*(?:₹|\$|€|£|INR|USD|EUR|GBP|AED|Rs\.?\s*)?\s*([0-9■ ,]+(?:\.[0-9]{1,2})?)",
            r"total amount\s*[:\-]?\s*(?:₹|\$|€|£|INR|USD|EUR|GBP|AED|Rs\.?\s*)?\s*([0-9■ ,]+(?:\.[0-9]{1,2})?)",
            r"net amount\s*[:\-]?\s*(?:₹|\$|€|£|INR|USD|EUR|GBP|AED|Rs\.?\s*)?\s*([0-9■ ,]+(?:\.[0-9]{1,2})?)",
            r"amount payable\s*[:\-]?\s*(?:₹|\$|€|£|INR|USD|EUR|GBP|AED|Rs\.?\s*)?\s*([0-9■ ,]+(?:\.[0-9]{1,2})?)",
            r"total\s*[:\-]?\s*(?:₹|\$|€|£|INR|USD|EUR|GBP|AED|Rs\.?\s*)?\s*([0-9■ ,]+(?:\.[0-9]{1,2})?)",
        ],
        text,
    )

    subtotal = subtotal or 0.0
    tax = tax or 0.0
    total = total or 0.0

    if subtotal > 0 and tax > 0 and total == 0:
        total = subtotal + tax
    elif subtotal > 0 and total > 0 and tax == 0 and total >= subtotal:
        tax = total - subtotal
    elif total > 0 and tax > 0 and subtotal == 0 and total >= tax:
        subtotal = total - tax

    return round(subtotal, 2), round(tax, 2), round(total, 2)


def parse_invoice_text(text: str):
    text = normalize_spaces(text)
    lines = get_lines(text)

    vendor_name = find_first(
        [
            r"vendor\s*[:\-]\s*(.+)",
            r"supplier\s*[:\-]\s*(.+)",
            r"bill from\s*[:\-]\s*(.+)",
            r"from\s*[:\-]\s*(.+)",
            r"seller\s*[:\-]\s*(.+)",
        ],
        text,
    )

    if not vendor_name:
        vendor_name = infer_vendor_from_lines(lines)

    invoice_number = find_first(
        [
            r"invoice\s*(?:no|number|#)\s*[:\-]?\s*([A-Z0-9\-\/]+)",
            r"bill\s*(?:no|number|#)\s*[:\-]?\s*([A-Z0-9\-\/]+)",
            r"receipt\s*(?:no|number|#)\s*[:\-]?\s*([A-Z0-9\-\/]+)",
            r"ref(?:erence)?\s*(?:no|number|#)?\s*[:\-]?\s*([A-Z0-9\-\/]+)",
        ],
        text,
    )

    invoice_date_raw = find_first(
        [
            r"invoice\s*date\s*[:\-]?\s*([A-Za-z0-9\/\-. :]+)",
            r"bill\s*date\s*[:\-]?\s*([A-Za-z0-9\/\-. :]+)",
            r"date\s*[:\-]?\s*([A-Za-z0-9\/\-. :]+)",
        ],
        text,
    )

    due_date_raw = find_first(
        [
            r"due\s*date\s*[:\-]?\s*([A-Za-z0-9\/\-. :]+)",
            r"payment\s*due\s*[:\-]?\s*([A-Za-z0-9\/\-. :]+)",
        ],
        text,
    )

    invoice_date = parse_date(invoice_date_raw) or date.today()
    due_date = parse_date(due_date_raw) or invoice_date

    subtotal, tax, total = infer_subtotal_tax_total(text)
    category = infer_category(vendor_name, text)
    currency_code = detect_currency(text)

    return {
        "vendor_name": vendor_name or "Unknown Vendor",
        "vendor_category": category,
        "invoice_number": invoice_number or f"AUTO-{int(datetime.now().timestamp())}",
        "invoice_date": invoice_date,
        "due_date": due_date,
        "currency_code": currency_code,
        "subtotal": subtotal,
        "tax": tax,
        "total": total,
        "raw_text": text[:3000],
    }