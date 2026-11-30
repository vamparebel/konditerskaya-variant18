"""API и раздача страниц кондитерской: python -m uvicorn server.main:app."""
import hashlib
import os
import re
import secrets
import sqlite3
import time
from contextlib import asynccontextmanager
from datetime import date
from pathlib import Path
from urllib.parse import urlparse

from fastapi import Depends, FastAPI, HTTPException, Request, Response
from fastapi.exceptions import RequestValidationError
from fastapi.responses import FileResponse, JSONResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, ConfigDict, Field, field_validator
from pwdlib import PasswordHash

from .database import connect, initialize

ROOT = Path(__file__).resolve().parent.parent
PASSWORDS = PasswordHash.recommended()
COOKIE = "kroshka_session"
SESSION_SECONDS = 7 * 24 * 60 * 60


class Form(BaseModel):
    model_config = ConfigDict(str_strip_whitespace=True, extra="forbid")


class Login(Form):
    email: str = Field(min_length=3, max_length=254)
    password: str = Field(min_length=8, max_length=128)

    @field_validator("email")
    @classmethod
    def valid_email(cls, value):
        if not re.fullmatch(r"[^\s@]+@[^\s@]+\.[^\s@]+", value):
            raise ValueError("Укажите корректную электронную почту.")
        return value.lower()

    model_config = ConfigDict(str_strip_whitespace=False, extra="forbid")


class Registration(Login):
    name: str = Field(min_length=2, max_length=60)

    @field_validator("name")
    @classmethod
    def valid_name(cls, value):
        value = value.strip()
        if len(value) < 2:
            raise ValueError("Имя должно содержать хотя бы два символа.")
        return value


class Order(Form):
    cake_id: str = Field(min_length=1, max_length=60)
    filling: int
    weight: float
    inscription: str = Field(default="", max_length=40)
    name: str = Field(min_length=2, max_length=60)
    phone: str = Field(min_length=11, max_length=30)
    pickup_date: date

    @field_validator("filling")
    @classmethod
    def valid_filling(cls, value):
        if value not in (0, 150, 250):
            raise ValueError("Неизвестная начинка.")
        return value

    @field_validator("weight")
    @classmethod
    def valid_weight(cls, value):
        if value not in (1, 1.5, 2, 3):
            raise ValueError("Выберите размер 1, 1,5, 2 или 3 кг.")
        return value

    @field_validator("phone")
    @classmethod
    def valid_phone(cls, value):
        if not re.fullmatch(r"[+\d\s()-]+", value) or not re.fullmatch(r"[78]\d{10}", re.sub(r"\D", "", value)):
            raise ValueError("Укажите российский номер телефона.")
        return value

    @field_validator("pickup_date")
    @classmethod
    def future_date(cls, value):
        if value <= date.today():
            raise ValueError("Выберите дату не раньше завтрашнего дня.")
        return value


class Feedback(Form):
    name: str = Field(min_length=2, max_length=60)
    email: str = Field(min_length=3, max_length=254)
    message: str = Field(min_length=10, max_length=1000)

    @field_validator("email")
    @classmethod
    def valid_email(cls, value):
        return Login.valid_email(value)


def seed_demo_user():
    email = os.getenv("DEMO_EMAIL")
    password = os.getenv("DEMO_PASSWORD")
    if email and password:
        user = Registration(name=os.getenv("DEMO_NAME", "Тестовый пользователь"), email=email, password=password)
        with connect() as db:
            if not db.execute("SELECT id FROM users WHERE email = ?", (user.email,)).fetchone():
                db.execute("INSERT INTO users (name, email, password_hash) VALUES (?, ?, ?)",
                           (user.name, user.email, PASSWORDS.hash(user.password)))


@asynccontextmanager
async def lifespan(app):
    initialize()
    seed_demo_user()
    yield


app = FastAPI(title="Кондитерская Крошка", lifespan=lifespan)


@app.middleware("http")
async def same_origin(request: Request, call_next):
    # Запросы форм с чужого сайта не принимаем; собственный fetch работает.
    origin = request.headers.get("origin")
    if request.method in ("POST", "PUT", "PATCH", "DELETE") and origin:
        if urlparse(origin).netloc != request.headers.get("host"):
            return JSONResponse({"detail": "Запрос с другого сайта запрещён."}, status_code=403)
    response = await call_next(request)
    if request.url.path.startswith("/api/"):
        response.headers["Cache-Control"] = "no-store"
    return response


@app.exception_handler(RequestValidationError)
async def validation_error(request, exc):
    return JSONResponse({"detail": "Проверьте заполнение полей формы."}, status_code=422)


def current_user(request: Request):
    token = request.cookies.get(COOKIE)
    if not token:
        raise HTTPException(401, "Сначала войдите в аккаунт.")
    with connect() as db:
        row = db.execute("""SELECT users.id, users.name, users.email FROM sessions
            JOIN users ON users.id = sessions.user_id
            WHERE sessions.token_hash = ? AND sessions.expires_at > ?""",
                         (hashlib.sha256(token.encode()).hexdigest(), int(time.time()))).fetchone()
    if not row:
        raise HTTPException(401, "Сессия завершена. Войдите снова.")
    return dict(row)


def sign_in(response, user):
    token = secrets.token_urlsafe(32)
    with connect() as db:
        db.execute("DELETE FROM sessions WHERE expires_at <= ?", (int(time.time()),))
        db.execute("INSERT INTO sessions (token_hash, user_id, expires_at) VALUES (?, ?, ?)",
                   (hashlib.sha256(token.encode()).hexdigest(), user["id"], int(time.time()) + SESSION_SECONDS))
    response.set_cookie(COOKIE, token, max_age=SESSION_SECONDS, httponly=True,
                        secure=os.getenv("COOKIE_SECURE", "0").lower() in ("1", "true"), samesite="lax")
    return {"id": user["id"], "name": user["name"], "email": user["email"]}


@app.get("/api/cakes")
def list_cakes():
    with connect() as db:
        return [dict(row) for row in db.execute("SELECT * FROM cakes ORDER BY rowid")]


@app.get("/api/cakes/{cake_id}")
def get_cake(cake_id: str):
    with connect() as db:
        row = db.execute("SELECT * FROM cakes WHERE id = ?", (cake_id,)).fetchone()
    if not row:
        raise HTTPException(404, "Торт не найден.")
    return dict(row)


@app.post("/api/register", status_code=201)
def register(data: Registration, response: Response):
    with connect() as db:
        try:
            cursor = db.execute("INSERT INTO users (name, email, password_hash) VALUES (?, ?, ?)",
                                (data.name, data.email, PASSWORDS.hash(data.password)))
        except sqlite3.IntegrityError:
            raise HTTPException(409, "Эта почта уже зарегистрирована.")
        user = {"id": cursor.lastrowid, "name": data.name, "email": data.email}
    return sign_in(response, user)


@app.post("/api/login")
def login(data: Login, response: Response):
    with connect() as db:
        user = db.execute("SELECT * FROM users WHERE email = ?", (data.email,)).fetchone()
    if not user or not PASSWORDS.verify(data.password, user["password_hash"]):
        raise HTTPException(401, "Неверная почта или пароль.")
    return sign_in(response, user)


@app.post("/api/logout")
def logout(request: Request, response: Response):
    token = request.cookies.get(COOKIE, "")
    with connect() as db:
        db.execute("DELETE FROM sessions WHERE token_hash = ?", (hashlib.sha256(token.encode()).hexdigest(),))
    response.delete_cookie(COOKIE)
    return {"message": "Вы вышли из аккаунта."}


@app.get("/api/me")
def me(user=Depends(current_user)):
    return user


@app.get("/api/orders")
def list_orders(user=Depends(current_user)):
    with connect() as db:
        return [dict(row) for row in db.execute("""SELECT orders.*, cakes.name AS cake_name
            FROM orders JOIN cakes ON cakes.id = orders.cake_id
            WHERE orders.user_id = ? ORDER BY orders.id DESC""", (user["id"],))]


@app.post("/api/orders", status_code=201)
def create_order(data: Order, user=Depends(current_user)):
    with connect() as db:
        cake = db.execute("SELECT price, name FROM cakes WHERE id = ?", (data.cake_id,)).fetchone()
        if not cake:
            raise HTTPException(404, "Торт не найден.")
        # Итог считаем на сервере: цена из браузера не принимается.
        total = (cake["price"] + data.filling) * data.weight + (200 if data.inscription else 0)
        cursor = db.execute("""INSERT INTO orders
            (user_id, cake_id, filling, weight, inscription, name, phone, pickup_date, total)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)""",
                            (user["id"], data.cake_id, data.filling, data.weight, data.inscription,
                             data.name, data.phone, data.pickup_date.isoformat(), total))
        row = db.execute("SELECT * FROM orders WHERE id = ?", (cursor.lastrowid,)).fetchone()
        return {**dict(row), "cake_name": cake["name"]}


@app.post("/api/feedback", status_code=201)
def feedback(data: Feedback):
    with connect() as db:
        db.execute("INSERT INTO feedback (name, email, message) VALUES (?, ?, ?)",
                   (data.name, data.email, data.message))
    return {"message": "Сообщение сохранено. Спасибо за обратную связь!"}


# Не раздаём корень проекта целиком: код сервера, база и Git недоступны.
app.mount("/assets", StaticFiles(directory=ROOT / "assets"), name="assets")
app.mount("/js", StaticFiles(directory=ROOT / "js"), name="js")


@app.get("/")
def home():
    return FileResponse(ROOT / "index.html")


@app.get("/{filename}")
def page(filename: str):
    if filename == "style.css" or (filename.endswith(".html") and (ROOT / filename).is_file()):
        return FileResponse(ROOT / filename)
    raise HTTPException(404, "Страница не найдена.")
