from datetime import date
from fastapi import FastAPI, Depends, HTTPException, UploadFile, File
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy.orm import Session

from .database import Base, engine, SessionLocal
from . import schemas, crud
from .parser import extract_text_from_pdf, parse_invoice_text

Base.metadata.create_all(bind=engine)

app = FastAPI(title="LedgerLens API")

app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:5173",
        "http://127.0.0.1:5173",
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


@app.get("/health")
def health():
    return {"status": "ok"}


@app.post("/vendors", response_model=schemas.VendorOut)
def create_vendor(vendor: schemas.VendorCreate, db: Session = Depends(get_db)):
    return crud.create_vendor(db, vendor)


@app.get("/vendors", response_model=list[schemas.VendorOut])
def list_vendors(db: Session = Depends(get_db)):
    return crud.get_vendors(db)


@app.post("/invoices", response_model=schemas.InvoiceOut)
def create_invoice(invoice: schemas.InvoiceCreate, db: Session = Depends(get_db)):
    return crud.create_invoice(db, invoice)


@app.get("/invoices", response_model=list[schemas.InvoiceOut])
def list_invoices(db: Session = Depends(get_db)):
    return crud.get_invoices(db)


@app.patch("/invoices/{invoice_id}/status", response_model=schemas.InvoiceOut)
def patch_invoice_status(
    invoice_id: int,
    payload: schemas.InvoiceStatusUpdate,
    db: Session = Depends(get_db),
):
    invoice = crud.update_invoice_status(db, invoice_id, payload.status)
    if not invoice:
        raise HTTPException(status_code=404, detail="Invoice not found")
    return invoice


@app.post("/invoices/upload", response_model=schemas.UploadedInvoiceResult)
async def upload_invoice(file: UploadFile = File(...), db: Session = Depends(get_db)):
    if not file.filename.lower().endswith(".pdf"):
        raise HTTPException(status_code=400, detail="Only PDF files are supported in v1.")

    contents = await file.read()
    text = extract_text_from_pdf(contents)

    if not text.strip():
        raise HTTPException(status_code=400, detail="Could not extract text from PDF.")

    parsed = parse_invoice_text(text)
    invoice = crud.create_invoice_from_parsed_data(db, parsed)

    return {
        "message": "Invoice uploaded and parsed successfully.",
        "invoice": invoice,
    }


@app.post("/recurring-invoices", response_model=schemas.RecurringInvoiceOut)
def create_recurring_invoice(
    recurring: schemas.RecurringInvoiceCreate,
    db: Session = Depends(get_db),
):
    return crud.create_recurring_invoice(db, recurring)


@app.get("/recurring-invoices", response_model=list[schemas.RecurringInvoiceOut])
def list_recurring_invoices(db: Session = Depends(get_db)):
    return crud.get_recurring_invoices(db)


@app.get("/forecast/summary")
def forecast_summary(db: Session = Depends(get_db)):
    return crud.get_forecast_summary(db)


@app.get("/forecast/upcoming")
def forecast_upcoming(days: int = 30, db: Session = Depends(get_db)):
    return crud.get_upcoming_expected_payables(db, days)


@app.post("/forecast/upcoming/{recurring_id}/create-invoice", response_model=schemas.InvoiceOut)
def create_invoice_from_expected_payable(
    recurring_id: int,
    due_date: str,
    db: Session = Depends(get_db),
):
    invoice = crud.create_invoice_from_recurring_occurrence(
        db,
        recurring_id,
        date.fromisoformat(due_date),
    )
    if not invoice:
        raise HTTPException(status_code=404, detail="Recurring template not found")
    return invoice


@app.get("/dashboard/summary")
def dashboard_summary(db: Session = Depends(get_db)):
    return crud.get_dashboard_summary(db)