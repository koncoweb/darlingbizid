from fastapi import FastAPI, APIRouter, HTTPException
from dotenv import load_dotenv
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
import os
import logging
from pathlib import Path
from pydantic import BaseModel, Field
from typing import List, Optional
import uuid
from datetime import datetime, timezone, timedelta

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

mongo_url = os.environ['MONGO_URL']
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ['DB_NAME']]

app = FastAPI()
api_router = APIRouter(prefix="/api")


def now_iso():
    return datetime.now(timezone.utc).isoformat()


def new_id():
    return str(uuid.uuid4())


# ---------- Models ----------
class BomItem(BaseModel):
    supply_id: str
    qty: float


class Supply(BaseModel):
    id: str = Field(default_factory=new_id)
    name: str
    category: str = "bahan_baku"  # bahan_baku | plastik | bumbu | minuman | lainnya
    unit: str = "pcs"
    stock: float = 0
    min_stock: float = 0
    cost_per_unit: float = 0
    created_at: str = Field(default_factory=now_iso)


class SupplyCreate(BaseModel):
    name: str
    category: str = "bahan_baku"
    unit: str = "pcs"
    stock: float = 0
    min_stock: float = 0
    cost_per_unit: float = 0


class Product(BaseModel):
    id: str = Field(default_factory=new_id)
    name: str
    price: float = 0
    category: str = "makanan"  # makanan | minuman | lainnya
    image_url: str = ""
    bom: List[BomItem] = []
    active: bool = True
    created_at: str = Field(default_factory=now_iso)


class ProductCreate(BaseModel):
    name: str
    price: float = 0
    category: str = "makanan"
    image_url: str = ""
    bom: List[BomItem] = []
    active: bool = True


class SaleItem(BaseModel):
    product_id: str
    name: str
    price: float
    qty: int


class SaleCreate(BaseModel):
    items: List[SaleItem]
    cash_received: float = 0


class TransactionCreate(BaseModel):
    type: str  # pemasukan | pengeluaran
    amount: float
    category: str = "lainnya"
    note: str = ""


class Profile(BaseModel):
    id: str = "vendor"
    business_name: str = "Warung Saya"
    owner_name: str = ""
    vendor_type: str = "keliling"  # keliling | menetap
    phone: str = ""
    description: str = ""
    address: str = ""
    lat: float = -6.2088
    lng: float = 106.8456
    photo_url: str = ""


# ---------- Helpers ----------
def compute_estimation(product, supplies_map):
    if not product.get("bom"):
        return 0
    est = None
    for b in product["bom"]:
        s = supplies_map.get(b["supply_id"])
        if not s or b["qty"] <= 0:
            return 0
        possible = int(s["stock"] // b["qty"])
        est = possible if est is None else min(est, possible)
    return est or 0


# ---------- Supplies ----------
@api_router.get("/supplies", response_model=List[Supply])
async def get_supplies():
    docs = await db.supplies.find({}, {"_id": 0}).sort("created_at", -1).to_list(1000)
    return docs


@api_router.post("/supplies", response_model=Supply)
async def create_supply(data: SupplyCreate):
    obj = Supply(**data.model_dump())
    await db.supplies.insert_one(obj.model_dump())
    return obj


@api_router.put("/supplies/{supply_id}", response_model=Supply)
async def update_supply(supply_id: str, data: SupplyCreate):
    existing = await db.supplies.find_one({"id": supply_id}, {"_id": 0})
    if not existing:
        raise HTTPException(404, "Bahan tidak ditemukan")
    updated = {**existing, **data.model_dump()}
    await db.supplies.update_one({"id": supply_id}, {"$set": updated})
    return updated


@api_router.delete("/supplies/{supply_id}")
async def delete_supply(supply_id: str):
    await db.supplies.delete_one({"id": supply_id})
    return {"ok": True}


# ---------- Products (menu + BoM) ----------
@api_router.get("/products")
async def get_products():
    products = await db.products.find({}, {"_id": 0}).sort("created_at", -1).to_list(1000)
    supplies = await db.supplies.find({}, {"_id": 0}).to_list(1000)
    supplies_map = {s["id"]: s for s in supplies}
    for p in products:
        p["estimation"] = compute_estimation(p, supplies_map)
    return products


@api_router.post("/products", response_model=Product)
async def create_product(data: ProductCreate):
    obj = Product(**data.model_dump())
    await db.products.insert_one(obj.model_dump())
    return obj


@api_router.put("/products/{product_id}", response_model=Product)
async def update_product(product_id: str, data: ProductCreate):
    existing = await db.products.find_one({"id": product_id}, {"_id": 0})
    if not existing:
        raise HTTPException(404, "Produk tidak ditemukan")
    updated = {**existing, **data.model_dump()}
    await db.products.update_one({"id": product_id}, {"$set": updated})
    return updated


@api_router.delete("/products/{product_id}")
async def delete_product(product_id: str):
    await db.products.delete_one({"id": product_id})
    return {"ok": True}


# ---------- Sales (POS) ----------
@api_router.post("/sales")
async def create_sale(data: SaleCreate):
    if not data.items:
        raise HTTPException(400, "Keranjang kosong")
    total = sum(i.price * i.qty for i in data.items)

    products = await db.products.find({}, {"_id": 0}).to_list(1000)
    prod_map = {p["id"]: p for p in products}
    stock_updates = {}
    for item in data.items:
        prod = prod_map.get(item.product_id)
        if not prod:
            continue
        for b in prod.get("bom", []):
            stock_updates[b["supply_id"]] = stock_updates.get(b["supply_id"], 0) + b["qty"] * item.qty
    for sid, qty in stock_updates.items():
        await db.supplies.update_one({"id": sid}, {"$inc": {"stock": -qty}})

    change = max(0, (data.cash_received or total) - total)
    sale = {
        "id": new_id(),
        "items": [i.model_dump() for i in data.items],
        "total": total,
        "payment_method": "tunai",
        "cash_received": data.cash_received or total,
        "change": change,
        "created_at": now_iso(),
    }
    await db.sales.insert_one(dict(sale))

    await db.transactions.insert_one({
        "id": new_id(),
        "type": "pemasukan",
        "amount": total,
        "category": "penjualan",
        "note": f"Penjualan {len(data.items)} item",
        "source": "penjualan",
        "created_at": now_iso(),
    })
    sale.pop("_id", None)
    return sale


@api_router.get("/sales")
async def get_sales(limit: int = 50):
    docs = await db.sales.find({}, {"_id": 0}).sort("created_at", -1).to_list(limit)
    return docs


# ---------- Finance ----------
@api_router.get("/finance/transactions")
async def get_transactions(limit: int = 100):
    docs = await db.transactions.find({}, {"_id": 0}).sort("created_at", -1).to_list(limit)
    return docs


@api_router.post("/finance/transactions")
async def create_transaction(data: TransactionCreate):
    doc = {
        "id": new_id(),
        "type": data.type,
        "amount": data.amount,
        "category": data.category,
        "note": data.note,
        "source": "manual",
        "created_at": now_iso(),
    }
    await db.transactions.insert_one(dict(doc))
    doc.pop("_id", None)
    return doc


@api_router.delete("/finance/transactions/{tx_id}")
async def delete_transaction(tx_id: str):
    await db.transactions.delete_one({"id": tx_id})
    return {"ok": True}


@api_router.get("/finance/summary")
async def finance_summary():
    txs = await db.transactions.find({}, {"_id": 0}).to_list(5000)
    pemasukan = sum(t["amount"] for t in txs if t["type"] == "pemasukan")
    pengeluaran = sum(t["amount"] for t in txs if t["type"] == "pengeluaran")
    chart = []
    today = datetime.now(timezone.utc).date()
    for i in range(6, -1, -1):
        d = today - timedelta(days=i)
        d_str = d.isoformat()
        masuk = sum(t["amount"] for t in txs if t["type"] == "pemasukan" and t["created_at"][:10] == d_str)
        keluar = sum(t["amount"] for t in txs if t["type"] == "pengeluaran" and t["created_at"][:10] == d_str)
        chart.append({"date": d_str, "day": d.strftime("%d/%m"), "pemasukan": masuk, "pengeluaran": keluar})
    return {
        "pemasukan": pemasukan,
        "pengeluaran": pengeluaran,
        "saldo": pemasukan - pengeluaran,
        "chart": chart,
    }


# ---------- Dashboard ----------
@api_router.get("/dashboard/summary")
async def dashboard_summary():
    today = datetime.now(timezone.utc).date().isoformat()
    sales = await db.sales.find({}, {"_id": 0}).to_list(5000)
    today_sales = [s for s in sales if s["created_at"][:10] == today]
    sales_today = sum(s["total"] for s in today_sales)

    txs = await db.transactions.find({}, {"_id": 0}).to_list(5000)
    saldo = sum(t["amount"] for t in txs if t["type"] == "pemasukan") - sum(t["amount"] for t in txs if t["type"] == "pengeluaran")

    supplies = await db.supplies.find({}, {"_id": 0}).to_list(1000)
    low_stock = [s for s in supplies if s["stock"] <= s["min_stock"]]

    products = await db.products.find({}, {"_id": 0}).to_list(1000)
    supplies_map = {s["id"]: s for s in supplies}
    for p in products:
        p["estimation"] = compute_estimation(p, supplies_map)

    recent = sorted(sales, key=lambda x: x["created_at"], reverse=True)[:5]
    profile = await db.profile.find_one({"id": "vendor"}, {"_id": 0})

    return {
        "sales_today": sales_today,
        "sales_count_today": len(today_sales),
        "saldo": saldo,
        "low_stock": low_stock,
        "low_stock_count": len(low_stock),
        "total_products": len(products),
        "total_supplies": len(supplies),
        "products": products,
        "recent_sales": recent,
        "profile": profile or Profile().model_dump(),
    }


# ---------- Profile ----------
@api_router.get("/profile")
async def get_profile():
    doc = await db.profile.find_one({"id": "vendor"}, {"_id": 0})
    if not doc:
        doc = Profile().model_dump()
        await db.profile.insert_one(dict(doc))
        doc.pop("_id", None)
    return doc


@api_router.put("/profile")
async def update_profile(data: Profile):
    doc = data.model_dump()
    doc["id"] = "vendor"
    await db.profile.update_one({"id": "vendor"}, {"$set": doc}, upsert=True)
    return doc


# ---------- Seed ----------
async def seed_data(force=False):
    count = await db.supplies.count_documents({})
    if count > 0 and not force:
        return {"seeded": False}

    await db.supplies.delete_many({})
    await db.products.delete_many({})
    await db.sales.delete_many({})
    await db.transactions.delete_many({})

    supplies = [
        {"name": "Daging Sapi Giling", "category": "bahan_baku", "unit": "gram", "stock": 5000, "min_stock": 1000, "cost_per_unit": 120},
        {"name": "Tepung Tapioka", "category": "bahan_baku", "unit": "gram", "stock": 3000, "min_stock": 500, "cost_per_unit": 15},
        {"name": "Mie Kuning", "category": "bahan_baku", "unit": "porsi", "stock": 40, "min_stock": 10, "cost_per_unit": 2000},
        {"name": "Sawi Hijau", "category": "bahan_baku", "unit": "ikat", "stock": 8, "min_stock": 3, "cost_per_unit": 3000},
        {"name": "Bawang Goreng", "category": "bumbu", "unit": "gram", "stock": 800, "min_stock": 200, "cost_per_unit": 50},
        {"name": "Kaldu & Bumbu Kuah", "category": "bumbu", "unit": "porsi", "stock": 60, "min_stock": 15, "cost_per_unit": 1000},
        {"name": "Kecap Manis", "category": "bumbu", "unit": "ml", "stock": 1500, "min_stock": 300, "cost_per_unit": 20},
        {"name": "Saus Sambal", "category": "bumbu", "unit": "ml", "stock": 200, "min_stock": 250, "cost_per_unit": 25},
        {"name": "Mangkok Plastik", "category": "plastik", "unit": "pcs", "stock": 120, "min_stock": 30, "cost_per_unit": 500},
        {"name": "Kantong Plastik", "category": "plastik", "unit": "pcs", "stock": 200, "min_stock": 50, "cost_per_unit": 200},
        {"name": "Teh & Gula", "category": "minuman", "unit": "porsi", "stock": 50, "min_stock": 10, "cost_per_unit": 800},
        {"name": "Es Batu", "category": "minuman", "unit": "porsi", "stock": 5, "min_stock": 10, "cost_per_unit": 500},
    ]
    supply_objs = [Supply(**s).model_dump() for s in supplies]
    await db.supplies.insert_many([dict(s) for s in supply_objs])
    sid = {s["name"]: s["id"] for s in supply_objs}

    products = [
        {"name": "Bakso Urat", "price": 12000, "category": "makanan",
         "image_url": "https://images.unsplash.com/photo-1706740006781-3ca0149307e5?crop=entropy&cs=srgb&fm=jpg&q=85&w=400",
         "bom": [{"supply_id": sid["Daging Sapi Giling"], "qty": 80}, {"supply_id": sid["Tepung Tapioka"], "qty": 40},
                 {"supply_id": sid["Kaldu & Bumbu Kuah"], "qty": 1}, {"supply_id": sid["Bawang Goreng"], "qty": 5},
                 {"supply_id": sid["Mangkok Plastik"], "qty": 1}]},
        {"name": "Mie Ayam", "price": 13000, "category": "makanan",
         "image_url": "https://images.unsplash.com/photo-1759923594433-ecd9b435e1cb?crop=entropy&cs=srgb&fm=jpg&q=85&w=400",
         "bom": [{"supply_id": sid["Mie Kuning"], "qty": 1}, {"supply_id": sid["Sawi Hijau"], "qty": 0.2},
                 {"supply_id": sid["Kecap Manis"], "qty": 15}, {"supply_id": sid["Bawang Goreng"], "qty": 5},
                 {"supply_id": sid["Mangkok Plastik"], "qty": 1}]},
        {"name": "Mie Ayam Bakso", "price": 16000, "category": "makanan",
         "image_url": "https://images.unsplash.com/photo-1612929633738-8fe44f7ec841?crop=entropy&cs=srgb&fm=jpg&q=85&w=400",
         "bom": [{"supply_id": sid["Mie Kuning"], "qty": 1}, {"supply_id": sid["Daging Sapi Giling"], "qty": 40},
                 {"supply_id": sid["Tepung Tapioka"], "qty": 20}, {"supply_id": sid["Kaldu & Bumbu Kuah"], "qty": 1},
                 {"supply_id": sid["Mangkok Plastik"], "qty": 1}]},
        {"name": "Es Teh Manis", "price": 4000, "category": "minuman",
         "image_url": "https://images.unsplash.com/photo-1499638673689-79a0b5115d87?crop=entropy&cs=srgb&fm=jpg&q=85&w=400",
         "bom": [{"supply_id": sid["Teh & Gula"], "qty": 1}, {"supply_id": sid["Es Batu"], "qty": 1}]},
    ]
    for p in products:
        await db.products.insert_one(Product(**p).model_dump())

    base = datetime.now(timezone.utc)
    seed_txs = [
        {"type": "pengeluaran", "amount": 300000, "category": "belanja_bahan", "note": "Belanja bahan baku mingguan", "days": 5},
        {"type": "pemasukan", "amount": 250000, "category": "penjualan", "note": "Penjualan harian", "days": 4},
        {"type": "pemasukan", "amount": 320000, "category": "penjualan", "note": "Penjualan harian", "days": 3},
        {"type": "pengeluaran", "amount": 50000, "category": "operasional", "note": "Gas & bensin gerobak", "days": 2},
        {"type": "pemasukan", "amount": 410000, "category": "penjualan", "note": "Penjualan harian", "days": 1},
    ]
    for t in seed_txs:
        dt = (base - timedelta(days=t["days"])).isoformat()
        await db.transactions.insert_one({
            "id": new_id(), "type": t["type"], "amount": t["amount"],
            "category": t["category"], "note": t["note"], "source": "manual", "created_at": dt,
        })

    await db.profile.update_one({"id": "vendor"}, {"$set": {
        "id": "vendor",
        "business_name": "Bakso & Mie Ayam Pak Darling",
        "owner_name": "Pak Darling",
        "vendor_type": "keliling",
        "phone": "0812-3456-7890",
        "description": "Gerobak bakso & mie ayam keliling, halal & higienis.",
        "address": "Jl. Sudirman, Jakarta Pusat",
        "lat": -6.2088, "lng": 106.8456,
        "photo_url": "https://images.unsplash.com/photo-1611854064186-d8dccbccb031?crop=entropy&cs=srgb&fm=jpg&q=85&w=400",
    }}, upsert=True)
    return {"seeded": True}


@api_router.post("/seed")
async def seed_endpoint():
    return await seed_data(force=True)


@api_router.get("/")
async def root():
    return {"message": "Darling Pedagang API"}


app.include_router(api_router)

app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=os.environ.get('CORS_ORIGINS', '*').split(','),
    allow_methods=["*"],
    allow_headers=["*"],
)

logging.basicConfig(level=logging.INFO, format='%(asctime)s - %(name)s - %(levelname)s - %(message)s')
logger = logging.getLogger(__name__)


@app.on_event("startup")
async def startup():
    await seed_data(force=False)


@app.on_event("shutdown")
async def shutdown_db_client():
    client.close()
