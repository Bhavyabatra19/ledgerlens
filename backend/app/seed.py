from datetime import date, timedelta
from .database import SessionLocal, engine, Base
from . import models

Base.metadata.create_all(bind=engine)

db = SessionLocal()

if db.query(models.Vendor).count() == 0:
    v1 = models.Vendor(name="ABC Traders", tax_id="GST123", category="Supplies")
    v2 = models.Vendor(name="FreshFarm Foods", tax_id="GST456", category="Food")
    db.add_all([v1, v2])
    db.commit()
    db.refresh(v1)
    db.refresh(v2)

    invoices = [
        models.Invoice(
            vendor_id=v1.id,
            invoice_number="INV-1001",
            invoice_date=date.today() - timedelta(days=10),
            due_date=date.today() - timedelta(days=2),
            subtotal=10000,
            tax=1800,
            total=11800,
            status="unpaid",
            priority="high",
            recommended_action="pay_now",
            risk_score=40
        ),
        models.Invoice(
            vendor_id=v2.id,
            invoice_number="INV-2001",
            invoice_date=date.today() - timedelta(days=3),
            due_date=date.today() + timedelta(days=4),
            subtotal=5000,
            tax=900,
            total=5900,
            status="unpaid",
            priority="medium",
            recommended_action="review",
            risk_score=10
        )
    ]
    db.add_all(invoices)
    db.commit()

db.close()
print("Seed data inserted.")