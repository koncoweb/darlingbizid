"""Buyer-side backend tests: /api/vendors/nearby, /api/vendors/{id}, /api/summons.

Run serially: pytest tests/test_buyer.py -n 0
"""
import math
import os
import time

import pytest
import requests
from dotenv import dotenv_values

frontend_env = dotenv_values("/app/frontend/.env")
base_url = os.environ.get("REACT_APP_BACKEND_URL") or frontend_env.get("REACT_APP_BACKEND_URL")
if not base_url:
    raise RuntimeError("REACT_APP_BACKEND_URL missing")
API = f"{base_url.rstrip('/')}/api"

JKT = (-6.2088, 106.8456)


def haversine_km(lat1, lng1, lat2, lng2):
    R = 6371.0
    p1, p2 = math.radians(lat1), math.radians(lat2)
    dp = math.radians(lat2 - lat1)
    dl = math.radians(lng2 - lng1)
    a = math.sin(dp / 2) ** 2 + math.cos(p1) * math.cos(p2) * math.sin(dl / 2) ** 2
    return round(R * 2 * math.asin(math.sqrt(a)), 2)


@pytest.fixture(scope="module")
def client():
    s = requests.Session()
    s.headers.update({"Content-Type": "application/json"})
    return s


@pytest.fixture(scope="module")
def vendors(client):
    r = client.get(f"{API}/vendors/nearby", params={"lat": JKT[0], "lng": JKT[1]})
    assert r.status_code == 200, r.text
    return r.json()


# ---------- GET /api/vendors/nearby ----------
class TestVendorsNearby:
    def test_seeded_eight_vendors(self, vendors):
        assert len(vendors) == 8, [v["name"] for v in vendors]
        kel = [v for v in vendors if v["type"] == "keliling"]
        men = [v for v in vendors if v["type"] == "menetap"]
        assert len(kel) == 4 and len(men) == 4
        assert len([v for v in kel if v["is_online"]]) == 3
        offline = [v for v in kel if not v["is_online"]]
        assert len(offline) == 1
        assert offline[0]["name"] == "Sate Ayam Madura Cak Kar"

    def test_fields_and_no_objectid(self, vendors):
        for v in vendors:
            assert "_id" not in v
            for k in ["id", "name", "type", "category", "rating", "price_from",
                      "phone", "is_online", "eta_min", "lat", "lng", "photo_url",
                      "desc", "distance_km"]:
                assert k in v, f"{k} missing on {v['name']}"
            assert v["type"] in ("keliling", "menetap")
            assert v["photo_url"].startswith("http")

    def test_sorted_by_distance_and_math(self, vendors):
        dists = [v["distance_km"] for v in vendors]
        assert dists == sorted(dists)
        for v in vendors:
            assert v["distance_km"] == pytest.approx(
                haversine_km(JKT[0], JKT[1], v["lat"], v["lng"]), abs=0.01)

    def test_distance_recomputed_for_other_origin(self, client, vendors):
        # Bandung origin -> all distances should be large and re-sorted
        r = client.get(f"{API}/vendors/nearby", params={"lat": -6.9147, "lng": 107.6098})
        assert r.status_code == 200
        far = r.json()
        assert all(v["distance_km"] > 100 for v in far)
        assert [v["distance_km"] for v in far] == sorted(v["distance_km"] for v in far)

    def test_defaults_when_no_params(self, client, vendors):
        r = client.get(f"{API}/vendors/nearby")
        assert r.status_code == 200
        assert [v["id"] for v in r.json()] == [v["id"] for v in vendors]

    def test_invalid_lat_returns_422(self, client):
        r = client.get(f"{API}/vendors/nearby", params={"lat": "abc", "lng": "x"})
        assert r.status_code == 422


# ---------- GET /api/vendors/{id} ----------
class TestVendorDetail:
    def test_get_vendor_by_id(self, client, vendors):
        v = vendors[0]
        r = client.get(f"{API}/vendors/{v['id']}")
        assert r.status_code == 200
        got = r.json()
        assert got["id"] == v["id"] and got["name"] == v["name"]
        assert "_id" not in got

    def test_get_vendor_404(self, client):
        r = client.get(f"{API}/vendors/nope-123")
        assert r.status_code == 404
        assert "detail" in r.json()


# ---------- POST /api/summons guards ----------
class TestSummonGuards:
    def test_menetap_rejected_400(self, client, vendors):
        v = [x for x in vendors if x["type"] == "menetap"][0]
        r = client.post(f"{API}/summons", json={
            "vendor_id": v["id"], "buyer_lat": JKT[0], "buyer_lng": JKT[1]})
        assert r.status_code == 400, r.text
        assert "keliling" in r.json()["detail"].lower()

    def test_offline_keliling_rejected_400(self, client, vendors):
        v = [x for x in vendors if x["type"] == "keliling" and not x["is_online"]][0]
        r = client.post(f"{API}/summons", json={
            "vendor_id": v["id"], "buyer_lat": JKT[0], "buyer_lng": JKT[1]})
        assert r.status_code == 400, r.text
        assert "tidak aktif" in r.json()["detail"].lower()

    def test_unknown_vendor_404(self, client):
        r = client.post(f"{API}/summons", json={
            "vendor_id": "ghost", "buyer_lat": JKT[0], "buyer_lng": JKT[1]})
        assert r.status_code == 404

    def test_missing_payload_422(self, client):
        r = client.post(f"{API}/summons", json={"vendor_id": "x"})
        assert r.status_code == 422


# ---------- Summon lifecycle ----------
class TestSummonLifecycle:
    @pytest.fixture(scope="class")
    def online_keliling(self, client):
        vs = client.get(f"{API}/vendors/nearby", params={"lat": JKT[0], "lng": JKT[1]}).json()
        return [v for v in vs if v["type"] == "keliling" and v["is_online"]][0]

    def test_create_and_fetch_summon(self, client, online_keliling):
        v = online_keliling
        r = client.post(f"{API}/summons", json={
            "vendor_id": v["id"], "buyer_lat": JKT[0], "buyer_lng": JKT[1], "note": "TEST_summon"})
        assert r.status_code == 200, r.text
        s = r.json()
        assert "_id" not in s
        assert s["vendor_id"] == v["id"]
        assert s["vendor"]["id"] == v["id"]
        assert s["cancelled"] is False
        assert s["status"]["stage"] == "menunggu"
        assert s["status"]["label"].startswith("Menunggu")
        assert s["status"]["progress"] == 0
        assert s["status"]["eta_remaining_min"] == v["eta_min"]

        got = client.get(f"{API}/summons/{s['id']}")
        assert got.status_code == 200
        g = got.json()
        assert g["id"] == s["id"] and g["note"] == "TEST_summon"
        assert g["vendor"]["name"] == v["name"]
        assert "_id" not in g

    def test_status_progresses_to_menuju(self, client, online_keliling):
        v = online_keliling
        s = client.post(f"{API}/summons", json={
            "vendor_id": v["id"], "buyer_lat": JKT[0], "buyer_lng": JKT[1]}).json()
        assert s["status"]["stage"] == "menunggu"
        time.sleep(8)
        st1 = client.get(f"{API}/summons/{s['id']}").json()["status"]
        assert st1["stage"] == "menuju", st1
        assert st1["label"] == "Pedagang sedang menuju lokasimu"
        assert 0 < st1["progress"] < 1
        assert st1["eta_remaining_min"] >= 1
        time.sleep(5)
        st2 = client.get(f"{API}/summons/{s['id']}").json()["status"]
        assert st2["progress"] > st1["progress"]
        assert st2["eta_remaining_min"] <= st1["eta_remaining_min"]

    def test_cancel_summon(self, client, online_keliling):
        v = online_keliling
        s = client.post(f"{API}/summons", json={
            "vendor_id": v["id"], "buyer_lat": JKT[0], "buyer_lng": JKT[1]}).json()
        r = client.post(f"{API}/summons/{s['id']}/cancel")
        assert r.status_code == 200 and r.json()["ok"] is True
        g = client.get(f"{API}/summons/{s['id']}").json()
        assert g["cancelled"] is True
        assert g["status"]["stage"] == "batal"
        assert g["status"]["label"] == "Panggilan dibatalkan"

    def test_get_summon_404(self, client):
        r = client.get(f"{API}/summons/nope")
        assert r.status_code == 404

    def test_cancel_unknown_summon(self, client):
        # documents current behaviour: no 404 for unknown summon
        r = client.post(f"{API}/summons/nope/cancel")
        assert r.status_code == 200
