from datetime import date
from pydantic import BaseModel
from typing import Optional


class VendorCreate(BaseModel):
    name: str
    tax_id: Optional[str] = None
    category: Optional[str] = None


class VendorOut(BaseModel):
    id: int
    name: str
    tax_id: Optional[str] = None
    category: Optional[str] = None

    class Config:
        from_attributes = True


class VendorMini(BaseModel):
    id: int
    name: str
    tax_id: Optional[str] = None
    category: Optional[str] = None

    class Config:
        from_attributes = True


class InvoiceCreate(BaseModel):
    vendor_id: int
    invoice_number: str
    invoice_date: date
    due_date: date
    currency_code: str = "INR"
    fx_rate_to_inr: float = 1.0
    subtotal: float
    tax: float
    total: float
    status: str = "unpaid"


class InvoiceStatusUpdate(BaseModel):
    status: str


class InvoiceOut(BaseModel):
    id: int
    vendor_id: int
    invoice_number: str
    invoice_date: date
    due_date: date

    currency_code: str
    fx_rate_to_inr: float

    subtotal: float
    tax: float
    total: float

    subtotal_in_inr: float
    tax_in_inr: float
    total_in_inr: float

    status: str
    priority: str
    recommended_action: str
    risk_score: float
    vendor: VendorMini

    class Config:
        from_attributes = True


class UploadedInvoiceResult(BaseModel):
    message: str
    invoice: InvoiceOut

    class Config:
        from_attributes = True


class RecurringInvoiceCreate(BaseModel):
    vendor_id: int
    title: str
    category: Optional[str] = None
    currency_code: str = "INR"
    base_amount: float
    tax_amount: float = 0
    total_amount: float
    frequency: str
    start_date: date
    end_date: Optional[date] = None
    expected_day_of_week: Optional[str] = None
    expected_day_of_month: Optional[int] = None
    is_active: bool = True
    notes: Optional[str] = None

class ForecastUpcomingItem(BaseModel):
    recurring_id: int
    vendor_id: int
    vendor_name: str
    title: str
    category: Optional[str] = None
    due_date: str
    currency_code: str
    total_amount: float
    total_amount_in_inr: float
    frequency: str           


class RecurringInvoiceOut(BaseModel):
    id: int
    vendor_id: int
    title: str
    category: Optional[str] = None
    currency_code: str
    fx_rate_to_inr: float
    base_amount: float
    tax_amount: float
    total_amount: float
    total_amount_in_inr: float
    frequency: str
    start_date: date
    end_date: Optional[date] = None
    expected_day_of_week: Optional[str] = None
    expected_day_of_month: Optional[int] = None
    is_active: bool
    notes: Optional[str] = None
    vendor: VendorMini

    class Config:
        from_attributes = True
        
 