from datetime import date, timedelta
from sqlalchemy.orm import Session
from . import models, schemas

FX_RATES_TO_INR = {
    "INR": 1.0,
    "USD": 83.0,
    "EUR": 90.0,
    "GBP": 105.0,
    "AED": 22.6,
}


def get_fx_rate_to_inr(currency_code: str) -> float:
    return FX_RATES_TO_INR.get((currency_code or "INR").upper(), 1.0)


def calculate_priority_and_action(invoice_date, due_date, total_in_inr, status):
    today = date.today()
    overdue_days = (today - due_date).days if due_date < today else 0

    risk_score = 0

    if overdue_days > 0:
        risk_score += min(overdue_days * 2, 40)

    if total_in_inr > 50000:
        risk_score += 20
    elif total_in_inr > 10000:
        risk_score += 10

    if status == "paid":
        action = "none"
        priority = "low"
    elif status == "hold":
        action = "audit"
        priority = "high"
    elif status == "audit":
        action = "audit"
        priority = "high"
    elif overdue_days > 7:
        action = "pay_now"
        priority = "critical"
    elif overdue_days > 0:
        action = "pay_now"
        priority = "high"
    elif total_in_inr > 50000:
        action = "audit"
        priority = "high"
    else:
        action = "review"
        priority = "medium"

    return priority, action, risk_score


def create_vendor(db: Session, vendor: schemas.VendorCreate):
    db_vendor = models.Vendor(**vendor.model_dump())
    db.add(db_vendor)
    db.commit()
    db.refresh(db_vendor)
    return db_vendor


def get_or_create_vendor_by_name(db: Session, name: str, category: str = None):
    existing = (
        db.query(models.Vendor)
        .filter(models.Vendor.name.ilike(name.strip()))
        .first()
    )
    if existing:
        if (not existing.category or existing.category == "Uncategorized") and category:
            existing.category = category
            db.commit()
            db.refresh(existing)
        return existing

    new_vendor = models.Vendor(
        name=name.strip(),
        category=category or "Uncategorized",
        tax_id=None,
    )
    db.add(new_vendor)
    db.commit()
    db.refresh(new_vendor)
    return new_vendor


def get_vendors(db: Session):
    return db.query(models.Vendor).all()


def create_invoice(db: Session, invoice: schemas.InvoiceCreate):
    fx_rate_to_inr = get_fx_rate_to_inr(invoice.currency_code)

    subtotal_in_inr = round(invoice.subtotal * fx_rate_to_inr, 2)
    tax_in_inr = round(invoice.tax * fx_rate_to_inr, 2)
    total_in_inr = round(invoice.total * fx_rate_to_inr, 2)

    priority, action, risk_score = calculate_priority_and_action(
        invoice.invoice_date, invoice.due_date, total_in_inr, invoice.status
    )

    db_invoice = models.Invoice(
        vendor_id=invoice.vendor_id,
        invoice_number=invoice.invoice_number,
        invoice_date=invoice.invoice_date,
        due_date=invoice.due_date,
        currency_code=invoice.currency_code.upper(),
        fx_rate_to_inr=fx_rate_to_inr,
        subtotal=invoice.subtotal,
        tax=invoice.tax,
        total=invoice.total,
        subtotal_in_inr=subtotal_in_inr,
        tax_in_inr=tax_in_inr,
        total_in_inr=total_in_inr,
        status=invoice.status,
        priority=priority,
        recommended_action=action,
        risk_score=risk_score,
    )
    db.add(db_invoice)
    db.commit()
    db.refresh(db_invoice)
    return db_invoice


def create_invoice_from_parsed_data(db: Session, parsed: dict):
    vendor = get_or_create_vendor_by_name(
        db,
        parsed["vendor_name"],
        parsed.get("vendor_category"),
    )

    currency_code = (parsed.get("currency_code") or "INR").upper()
    fx_rate_to_inr = get_fx_rate_to_inr(currency_code)

    subtotal_in_inr = round(parsed["subtotal"] * fx_rate_to_inr, 2)
    tax_in_inr = round(parsed["tax"] * fx_rate_to_inr, 2)
    total_in_inr = round(parsed["total"] * fx_rate_to_inr, 2)

    priority, action, risk_score = calculate_priority_and_action(
        parsed["invoice_date"],
        parsed["due_date"],
        total_in_inr,
        "unpaid",
    )

    db_invoice = models.Invoice(
        vendor_id=vendor.id,
        invoice_number=parsed["invoice_number"],
        invoice_date=parsed["invoice_date"],
        due_date=parsed["due_date"],
        currency_code=currency_code,
        fx_rate_to_inr=fx_rate_to_inr,
        subtotal=parsed["subtotal"],
        tax=parsed["tax"],
        total=parsed["total"],
        subtotal_in_inr=subtotal_in_inr,
        tax_in_inr=tax_in_inr,
        total_in_inr=total_in_inr,
        status="unpaid",
        priority=priority,
        recommended_action=action,
        risk_score=risk_score,
    )
    db.add(db_invoice)
    db.commit()
    db.refresh(db_invoice)
    return db_invoice


def get_invoices(db: Session):
    return db.query(models.Invoice).all()


def update_invoice_status(db: Session, invoice_id: int, status: str):
    invoice = db.query(models.Invoice).filter(models.Invoice.id == invoice_id).first()
    if not invoice:
        return None

    invoice.status = status
    priority, action, risk_score = calculate_priority_and_action(
        invoice.invoice_date, invoice.due_date, invoice.total_in_inr, invoice.status
    )
    invoice.priority = priority
    invoice.recommended_action = action
    invoice.risk_score = risk_score

    db.commit()
    db.refresh(invoice)
    return invoice


def create_recurring_invoice(db: Session, recurring: schemas.RecurringInvoiceCreate):
    fx_rate_to_inr = get_fx_rate_to_inr(recurring.currency_code)
    total_amount_in_inr = round(recurring.total_amount * fx_rate_to_inr, 2)

    db_recurring = models.RecurringInvoice(
        vendor_id=recurring.vendor_id,
        title=recurring.title,
        category=recurring.category,
        currency_code=recurring.currency_code.upper(),
        fx_rate_to_inr=fx_rate_to_inr,
        base_amount=recurring.base_amount,
        tax_amount=recurring.tax_amount,
        total_amount=recurring.total_amount,
        total_amount_in_inr=total_amount_in_inr,
        frequency=recurring.frequency,
        start_date=recurring.start_date,
        end_date=recurring.end_date,
        expected_day_of_week=recurring.expected_day_of_week,
        expected_day_of_month=recurring.expected_day_of_month,
        is_active=recurring.is_active,
        notes=recurring.notes,
    )
    db.add(db_recurring)
    db.commit()
    db.refresh(db_recurring)
    return db_recurring


def get_recurring_invoices(db: Session):
    return db.query(models.RecurringInvoice).all()


def _daterange(start_date: date, end_date: date):
    current = start_date
    while current <= end_date:
        yield current
        current += timedelta(days=1)


def _matches_recurring_date(recurring, target_date: date):
    if not recurring.is_active:
        return False

    if target_date < recurring.start_date:
        return False

    if recurring.end_date and target_date > recurring.end_date:
        return False

    if recurring.frequency == "daily":
        return True

    if recurring.frequency == "weekly":
        if not recurring.expected_day_of_week:
            return False
        return target_date.strftime("%A").lower() == recurring.expected_day_of_week.lower()

    if recurring.frequency == "monthly":
        if not recurring.expected_day_of_month:
            return False
        return target_date.day == recurring.expected_day_of_month

    return False


def get_upcoming_expected_payables(db: Session, days: int = 30):
    today = date.today()
    end_date = today + timedelta(days=days)

    recurring_items = get_recurring_invoices(db)
    expected = []

    for recurring in recurring_items:
        for target_date in _daterange(today, end_date):
            if _matches_recurring_date(recurring, target_date):
                expected.append({
                    "recurring_id": recurring.id,
                    "vendor_id": recurring.vendor_id,
                    "vendor_name": recurring.vendor.name if recurring.vendor else "Unknown",
                    "title": recurring.title,
                    "category": recurring.category,
                    "due_date": target_date.isoformat(),
                    "currency_code": recurring.currency_code,
                    "total_amount": recurring.total_amount,
                    "total_amount_in_inr": recurring.total_amount_in_inr,
                    "frequency": recurring.frequency,
                })

    expected.sort(key=lambda x: x["due_date"])
    return expected


def create_invoice_from_recurring_occurrence(db: Session, recurring_id: int, due_date: date):
    recurring = (
        db.query(models.RecurringInvoice)
        .filter(models.RecurringInvoice.id == recurring_id)
        .first()
    )
    if not recurring:
        return None

    invoice_number = f"REC-{recurring.id}-{due_date.isoformat()}"

    existing = (
        db.query(models.Invoice)
        .filter(models.Invoice.invoice_number == invoice_number)
        .first()
    )
    if existing:
        return existing

    priority, action, risk_score = calculate_priority_and_action(
        due_date,
        due_date,
        recurring.total_amount_in_inr,
        "unpaid",
    )

    db_invoice = models.Invoice(
        vendor_id=recurring.vendor_id,
        invoice_number=invoice_number,
        invoice_date=due_date,
        due_date=due_date,
        currency_code=recurring.currency_code,
        fx_rate_to_inr=recurring.fx_rate_to_inr,
        subtotal=recurring.base_amount,
        tax=recurring.tax_amount,
        total=recurring.total_amount,
        subtotal_in_inr=round(recurring.base_amount * recurring.fx_rate_to_inr, 2),
        tax_in_inr=round(recurring.tax_amount * recurring.fx_rate_to_inr, 2),
        total_in_inr=recurring.total_amount_in_inr,
        status="unpaid",
        priority=priority,
        recommended_action=action,
        risk_score=risk_score,
    )
    db.add(db_invoice)
    db.commit()
    db.refresh(db_invoice)
    return db_invoice


def get_forecast_summary(db: Session):
    today = date.today()
    next_7 = today + timedelta(days=7)
    next_30 = today + timedelta(days=30)

    recurring_items = get_recurring_invoices(db)

    recurring_7_days = 0
    recurring_30_days = 0

    for recurring in recurring_items:
        for target_date in _daterange(today, next_30):
            if _matches_recurring_date(recurring, target_date):
                recurring_30_days += recurring.total_amount_in_inr
                if target_date <= next_7:
                    recurring_7_days += recurring.total_amount_in_inr

    return {
        "cash_needed_7_days": round(recurring_7_days, 2),
        "cash_needed_30_days": round(recurring_30_days, 2),
        "recurring_count": len(recurring_items),
    }


def get_dashboard_summary(db: Session):
    invoices = db.query(models.Invoice).all()
    today = date.today()

    total_outstanding = sum(i.total_in_inr for i in invoices if i.status != "paid")
    overdue_amount = sum(
        i.total_in_inr for i in invoices if i.status != "paid" and i.due_date < today
    )
    due_this_week = sum(
        i.total_in_inr
        for i in invoices
        if i.status != "paid" and 0 <= (i.due_date - today).days <= 7
    )
    audit_count = sum(
        1 for i in invoices if i.status == "audit" or i.recommended_action == "audit"
    )

    return {
        "total_outstanding": round(total_outstanding, 2),
        "overdue_amount": round(overdue_amount, 2),
        "due_this_week": round(due_this_week, 2),
        "audit_count": audit_count,
        "invoice_count": len(invoices),
    }