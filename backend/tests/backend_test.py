"""Backend API tests for Darling Pedagang app.

NOTE: run serially (shared mutable seed data): pytest tests/backend_test.py -n 0
"""
import os

import pytest
import requests
from dotenv import dotenv_values

frontend_env = dotenv_values("/app/frontend/.env")
base_url = os.environ.get("REACT_APP_BACKEND_URL") or frontend_env.get("REACT_APP_BACKEND_URL")
if not base_url:
    raise RuntimeError("REACT_APP_BACKEND_URL missing")
BASE_URL = base_url.rstrip("/")
API = f"{BASE_URL}/api"


@pytest.fixture(scope="session")
def client():
    s = requests.Session()
    s.headers.update({"Content-Type": "application/json"})
    return s


# ---------- Health / root ----------
class TestHealth:
    def test_root(self, client):
        r = client.get(f"{API}/")
        assert r.status_code == 200
        assert "Darling" in r.json().get("message", "")


# ---------- Supplies CRUD ----------
class TestSupplies:
    def test_list_supplies_seeded(self, client):
        r = client.get(f"{API}/supplies")
        assert r.status_code == 200
        data = r.json()
        assert isinstance(data, list) and len(data) >= 10
        names = [s["name"] for s in data]
        assert "Daging Sapi Giling" in names
        for s in data:
            assert "_id" not in s
            assert isinstance(s["id"], str)

    def test_supply_crud_lifecycle(self, client):
        payload = {"name": "TEST_Bahan", "category": "bahan_baku", "unit": "gram",
                   "stock": 100, "min_stock": 10, "cost_per_unit": 25}
        r = client.post(f"{API}/supplies", json=payload)
        assert r.status_code == 200, r.text
        created = r.json()
        sid = created["id"]
        assert created["name"] == "TEST_Bahan"
        assert created["stock"] == 100

        # verify persistence via list
        lst = client.get(f"{API}/supplies").json()
        assert any(s["id"] == sid and s["stock"] == 100 for s in lst)

        # update
        upd = {**payload, "name": "TEST_Bahan_Updated", "stock": 55}
        r = client.put(f"{API}/supplies/{sid}", json=upd)
        assert r.status_code == 200, r.text
        assert r.json()["name"] == "TEST_Bahan_Updated"
        lst = client.get(f"{API}/supplies").json()
        got = [s for s in lst if s["id"] == sid][0]
        assert got["name"] == "TEST_Bahan_Updated" and got["stock"] == 55

        # delete
        r = client.delete(f"{API}/supplies/{sid}")
        assert r.status_code == 200
        lst = client.get(f"{API}/supplies").json()
        assert not any(s["id"] == sid for s in lst)

    def test_update_missing_supply_404(self, client):
        r = client.put(f"{API}/supplies/does-not-exist",
                       json={"name": "X", "unit": "pcs"})
        assert r.status_code == 404

    def test_create_supply_validation(self, client):
        r = client.post(f"{API}/supplies", json={"unit": "pcs"})
        assert r.status_code == 422


# ---------- Products / BoM ----------
class TestProducts:
    def test_list_products_with_estimation(self, client):
        r = client.get(f"{API}/products")
        assert r.status_code == 200
        prods = r.json()
        assert len(prods) >= 4
        for p in prods:
            assert "estimation" in p and isinstance(p["estimation"], int)
            assert "_id" not in p
        bakso = [p for p in prods if p["name"] == "Bakso Urat"][0]
        assert bakso["price"] == 12000
        assert len(bakso["bom"]) == 5

    def test_estimation_math(self, client):
        supplies = {s["id"]: s for s in client.get(f"{API}/supplies").json()}
        prods = client.get(f"{API}/products").json()
        for p in prods:
            if not p["bom"]:
                continue
            expected = min(int(supplies[b["supply_id"]]["stock"] // b["qty"])
                           for b in p["bom"] if b["supply_id"] in supplies)
            assert p["estimation"] == max(expected, 0), f"{p['name']} est mismatch"

    def test_product_crud_with_bom(self, client):
        supply = client.get(f"{API}/supplies").json()[0]
        payload = {"name": "TEST_Produk", "price": 9000, "category": "makanan",
                   "bom": [{"supply_id": supply["id"], "qty": 2}]}
        r = client.post(f"{API}/products", json=payload)
        assert r.status_code == 200, r.text
        pid = r.json()["id"]
        assert r.json()["bom"][0]["qty"] == 2

        prods = client.get(f"{API}/products").json()
        got = [p for p in prods if p["id"] == pid][0]
        assert got["price"] == 9000
        cur = [s for s in client.get(f"{API}/supplies").json() if s["id"] == supply["id"]][0]
        assert got["estimation"] == int(cur["stock"] // 2)

        r = client.put(f"{API}/products/{pid}", json={**payload, "price": 11000})
        assert r.status_code == 200
        assert r.json()["price"] == 11000

        r = client.delete(f"{API}/products/{pid}")
        assert r.status_code == 200
        assert not any(p["id"] == pid for p in client.get(f"{API}/products").json())

    def test_update_missing_product_404(self, client):
        r = client.put(f"{API}/products/nope", json={"name": "X"})
        assert r.status_code == 404


# ---------- Sales (POS) : stock deduction + tx creation ----------
class TestSales:
    def test_sale_deducts_bom_stock_and_creates_income(self, client):
        prods = client.get(f"{API}/products").json()
        bakso = [p for p in prods if p["name"] == "Bakso Urat"][0]
        before = {s["id"]: s["stock"] for s in client.get(f"{API}/supplies").json()}
        dash_before = client.get(f"{API}/dashboard/summary").json()

        qty = 2
        r = client.post(f"{API}/sales", json={
            "items": [{"product_id": bakso["id"], "name": bakso["name"],
                       "price": bakso["price"], "qty": qty}],
            "cash_received": 50000})
        assert r.status_code == 200, r.text
        sale = r.json()
        assert sale["total"] == bakso["price"] * qty
        assert sale["change"] == 50000 - bakso["price"] * qty
        assert sale["payment_method"] == "tunai"
        assert "_id" not in sale

        after = {s["id"]: s["stock"] for s in client.get(f"{API}/supplies").json()}
        for b in bakso["bom"]:
            assert after[b["supply_id"]] == pytest.approx(before[b["supply_id"]] - b["qty"] * qty), \
                f"stock not deducted for {b['supply_id']}"

        # sale listed
        sales = client.get(f"{API}/sales").json()
        assert any(s["id"] == sale["id"] for s in sales)

        # income tx auto-created
        txs = client.get(f"{API}/finance/transactions").json()
        assert any(t["type"] == "pemasukan" and t["source"] == "penjualan"
                   and t["amount"] == sale["total"] for t in txs)

        dash_after = client.get(f"{API}/dashboard/summary").json()
        assert dash_after["sales_today"] == pytest.approx(dash_before["sales_today"] + sale["total"])
        assert dash_after["sales_count_today"] == dash_before["sales_count_today"] + 1

    def test_empty_cart_rejected(self, client):
        r = client.post(f"{API}/sales", json={"items": [], "cash_received": 0})
        assert r.status_code == 400

    def test_sale_insufficient_cash_change_zero(self, client):
        prods = client.get(f"{API}/products").json()
        p = [x for x in prods if x["name"] == "Es Teh Manis"][0]
        r = client.post(f"{API}/sales", json={
            "items": [{"product_id": p["id"], "name": p["name"], "price": p["price"], "qty": 1}],
            "cash_received": 1000})
        assert r.status_code == 200
        assert r.json()["change"] == 0


# ---------- Finance ----------
class TestFinance:
    def test_summary_structure(self, client):
        r = client.get(f"{API}/finance/summary")
        assert r.status_code == 200
        d = r.json()
        assert d["saldo"] == pytest.approx(d["pemasukan"] - d["pengeluaran"])
        assert len(d["chart"]) == 7
        for c in d["chart"]:
            assert set(["date", "day", "pemasukan", "pengeluaran"]).issubset(c)

    def _saldo_from_txs(self, client):
        txs = client.get(f"{API}/finance/transactions?limit=5000").json()
        return sum(t["amount"] if t["type"] == "pemasukan" else -t["amount"] for t in txs), txs

    def test_transaction_crud_and_saldo(self, client):
        r = client.post(f"{API}/finance/transactions", json={
            "type": "pengeluaran", "amount": 12345, "category": "operasional", "note": "TEST_tx"})
        assert r.status_code == 200, r.text
        tx = r.json()
        assert tx["source"] == "manual" and tx["amount"] == 12345
        expected, txs = self._saldo_from_txs(client)
        assert any(t["id"] == tx["id"] for t in txs)
        # summary saldo must be consistent with transaction ledger
        assert client.get(f"{API}/finance/summary").json()["saldo"] == pytest.approx(expected)

        r = client.delete(f"{API}/finance/transactions/{tx['id']}")
        assert r.status_code == 200
        expected2, txs = self._saldo_from_txs(client)
        assert not any(t["id"] == tx["id"] for t in txs)
        assert client.get(f"{API}/finance/summary").json()["saldo"] == pytest.approx(expected2)
        assert expected2 == pytest.approx(expected + 12345)

    def test_transaction_validation(self, client):
        r = client.post(f"{API}/finance/transactions", json={"type": "pemasukan"})
        assert r.status_code == 422


# ---------- Dashboard ----------
class TestDashboard:
    def test_dashboard_summary(self, client):
        r = client.get(f"{API}/dashboard/summary")
        assert r.status_code == 200
        d = r.json()
        for k in ["sales_today", "saldo", "low_stock", "low_stock_count",
                  "total_products", "total_supplies", "products", "recent_sales", "profile"]:
            assert k in d
        assert d["low_stock_count"] == len(d["low_stock"])
        assert all(s["stock"] <= s["min_stock"] for s in d["low_stock"])
        assert d["profile"]["business_name"]


# ---------- Profile ----------
class TestProfile:
    def test_get_and_update_profile(self, client):
        r = client.get(f"{API}/profile")
        assert r.status_code == 200
        orig = r.json()
        assert orig["business_name"]

        upd = {**orig, "business_name": "TEST_Warung", "vendor_type": "menetap",
               "lat": -6.9, "lng": 107.6}
        r = client.put(f"{API}/profile", json=upd)
        assert r.status_code == 200
        got = client.get(f"{API}/profile").json()
        assert got["business_name"] == "TEST_Warung"
        assert got["vendor_type"] == "menetap"
        assert got["lat"] == pytest.approx(-6.9)

        # restore
        client.put(f"{API}/profile", json=orig)
        assert client.get(f"{API}/profile").json()["business_name"] == orig["business_name"]


# ---------- Seed ----------
class TestSeed:
    def test_seed_resets_data(self, client):
        r = client.post(f"{API}/seed")
        assert r.status_code == 200
        assert r.json()["seeded"] is True
        supplies = client.get(f"{API}/supplies").json()
        assert len(supplies) == 12
        prods = client.get(f"{API}/products").json()
        assert len(prods) == 4
        assert client.get(f"{API}/profile").json()["business_name"] == "Bakso & Mie Ayam Pak Darling"
