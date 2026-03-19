from sqlalchemy import Column, Integer, String, Float, Date, ForeignKey, Boolean
from sqlalchemy.orm import relationship
from .database import Base


class Vendor(Base):
    __tablename__ = "vendors"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String, nullable=False, index=True)
    tax_id = Column(String, nullable=True)
    category = Column(String, nullable=True)

    invoices = relationship("Invoice", back_populates="vendor")
    recurring_invoices = relationship("RecurringInvoice", back_populates="vendor")


class Invoice(Base):
    __tablename__ = "invoices"

    id = Column(Integer, primary_key=True, index=True)
    vendor_id = Column(Integer, ForeignKey("vendors.id"), nullable=False)

    invoice_number = Column(String, nullable=False, index=True)
    invoice_date = Column(Date, nullable=False)
    due_date = Column(Date, nullable=False)

    currency_code = Column(String, nullable=False, default="INR")
    fx_rate_to_inr = Column(Float, nullable=False, default=1.0)

    subtotal = Column(Float, nullable=False, default=0)
    tax = Column(Float, nullable=False, default=0)
    total = Column(Float, nullable=False, default=0)

    subtotal_in_inr = Column(Float, nullable=False, default=0)
    tax_in_inr = Column(Float, nullable=False, default=0)
    total_in_inr = Column(Float, nullable=False, default=0)

    status = Column(String, nullable=False, default="unpaid")
    priority = Column(String, nullable=False, default="medium")
    recommended_action = Column(String, nullable=False, default="audit")
    risk_score = Column(Float, nullable=False, default=0)

    vendor = relationship("Vendor", back_populates="invoices")


class RecurringInvoice(Base):
    __tablename__ = "recurring_invoices"

    id = Column(Integer, primary_key=True, index=True)
    vendor_id = Column(Integer, ForeignKey("vendors.id"), nullable=False)

    title = Column(String, nullable=False)
    category = Column(String, nullable=True)

    currency_code = Column(String, nullable=False, default="INR")
    fx_rate_to_inr = Column(Float, nullable=False, default=1.0)

    base_amount = Column(Float, nullable=False, default=0)
    tax_amount = Column(Float, nullable=False, default=0)
    total_amount = Column(Float, nullable=False, default=0)

    total_amount_in_inr = Column(Float, nullable=False, default=0)

    frequency = Column(String, nullable=False)  # daily, weekly, monthly
    start_date = Column(Date, nullable=False)
    end_date = Column(Date, nullable=True)

    expected_day_of_week = Column(String, nullable=True)
    expected_day_of_month = Column(Integer, nullable=True)

    is_active = Column(Boolean, nullable=False, default=True)
    notes = Column(String, nullable=True)

    vendor = relationship("Vendor", back_populates="recurring_invoices")