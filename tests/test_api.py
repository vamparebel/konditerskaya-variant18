"""Проверки сохранения, входа и доступа к личным заказам."""
import sqlite3
from datetime import date, timedelta

import pytest
from fastapi.testclient import TestClient
from pwdlib import PasswordHash

from server.main import app


@pytest.fixture
def client(tmp_path, monkeypatch):
    monkeypatch.setenv("DATABASE_PATH", str(tmp_path / "test.sqlite3"))
    monkeypatch.setenv("COOKIE_SECURE", "0")
    monkeypatch.delenv("DEMO_EMAIL", raising=False)
    monkeypatch.delenv("DEMO_PASSWORD", raising=False)
    with TestClient(app) as browser:
        yield browser, tmp_path / "test.sqlite3"


def register(browser, email="anna@example.com", name="Анна"):
    return browser.post("/api/register", json={"name": name, "email": email, "password": "StudentPass18!"})


def order_data():
    return {"cake_id": "strawberry", "filling": 250, "weight": 2, "inscription": "С праздником!",
            "name": "Анна", "phone": "+7 (999) 123-45-67", "pickup_date": str(date.today() + timedelta(days=3))}


def test_catalog_and_detail(client):
    browser, _ = client
    cakes = browser.get("/api/cakes").json()
    assert len(cakes) == 15
    assert len({cake["id"] for cake in cakes}) == 15
    assert browser.get("/api/cakes/strawberry").json()["price"] == 1600
    assert browser.get("/api/cakes/unknown").status_code == 404
    assert browser.get("/api/cakes/%27%20OR%201=1--").status_code == 404


def test_registration_password_session_and_logout(client):
    browser, path = client
    assert browser.get("/api/me").status_code == 401
    response = register(browser)
    assert response.status_code == 201
    assert "HttpOnly" in response.headers["set-cookie"]
    assert "SameSite=lax" in response.headers["set-cookie"]
    assert browser.get("/api/me").json()["name"] == "Анна"
    with sqlite3.connect(path) as db:
        password_hash = db.execute("SELECT password_hash FROM users").fetchone()[0]
        token_hash = db.execute("SELECT token_hash FROM sessions").fetchone()[0]
    assert password_hash.startswith("$argon2id$")
    assert PasswordHash.recommended().verify("StudentPass18!", password_hash)
    assert token_hash != browser.cookies.get("kroshka_session")
    token = browser.cookies.get("kroshka_session")
    browser.post("/api/logout")
    assert browser.get("/api/me").status_code == 401
    browser.cookies.set("kroshka_session", token)
    assert browser.get("/api/me").status_code == 401
    assert browser.post("/api/login", json={"email": "anna@example.com", "password": "incorrect"}).status_code == 401
    assert browser.post("/api/login", json={"email": "anna@example.com", "password": "StudentPass18!"}).status_code == 200
    assert register(browser).status_code == 409


def test_order_auth_price_ownership_and_persistence(client):
    browser, path = client
    assert browser.get("/api/orders").status_code == 401
    assert browser.post("/api/orders", json=order_data()).status_code == 401
    register(browser)
    response = browser.post("/api/orders", json=order_data())
    assert response.status_code == 201
    assert response.json()["total"] == 3900
    assert browser.get("/api/orders").json()[0]["cake_name"] == "Клубничное облако"
    browser.post("/api/logout")
    register(browser, "boris@example.com", "Борис")
    assert browser.get("/api/orders").json() == []
    # Отдельное соединение подтверждает, что запись уже сохранена в SQLite.
    with sqlite3.connect(path) as db:
        assert db.execute("SELECT total FROM orders").fetchone()[0] == 3900
    browser.post("/api/logout")
    browser.post("/api/login", json={"email": "anna@example.com", "password": "StudentPass18!"})
    assert len(browser.get("/api/orders").json()) == 1


@pytest.mark.parametrize("field,value", [("weight", -1), ("weight", 10), ("filling", -200),
    ("pickup_date", "2020-01-01"), ("phone", "12345678901"), ("inscription", "А" * 41), ("name", " ")])
def test_server_validation(client, field, value):
    browser, _ = client
    register(browser)
    data = order_data()
    data[field] = value
    assert browser.post("/api/orders", json=data).status_code == 422
    assert browser.get("/api/orders").json() == []


def test_sql_inputs_and_private_files(client):
    browser, _ = client
    register(browser, name="Анна'); DROP TABLE users; --")
    assert browser.get("/api/me").json()["name"] == "Анна'); DROP TABLE users; --"
    assert len(browser.get("/api/cakes").json()) == 15
    for url in ("/.env", "/.git/config", "/server/main.py", "/data/konditerskaya.sqlite3", "/README.md"):
        assert browser.get(url).status_code == 404
    assert browser.get("/").status_code == 200
    assert browser.get("/style.css").status_code == 200
    assert browser.get("/assets/strawberry.jpg").status_code == 200


def test_feedback_and_csrf(client):
    browser, path = client
    assert browser.post("/api/feedback", json={"name": "А", "email": "bad", "message": "short"}).status_code == 422
    response = browser.post("/api/feedback", json={"name": "Анна", "email": "anna@example.com", "message": "Какие начинки есть в наличии?"})
    assert response.status_code == 201
    with sqlite3.connect(path) as db:
        assert db.execute("SELECT count(*) FROM feedback").fetchone()[0] == 1
    assert browser.post("/api/logout", headers={"Origin": "https://evil.example"}).status_code == 403


def test_seed_is_idempotent_and_demo_password_hashed(tmp_path, monkeypatch):
    path = tmp_path / "demo.sqlite3"
    monkeypatch.setenv("DATABASE_PATH", str(path))
    monkeypatch.setenv("DEMO_EMAIL", "demo@example.com")
    monkeypatch.setenv("DEMO_PASSWORD", "DemoPassword18!")
    for _ in range(2):
        with TestClient(app) as browser:
            assert len(browser.get("/api/cakes").json()) == 15
            assert browser.post("/api/login", json={"email": "demo@example.com", "password": "DemoPassword18!"}).status_code == 200
    with sqlite3.connect(path) as db:
        assert db.execute("SELECT count(*) FROM users").fetchone()[0] == 1
