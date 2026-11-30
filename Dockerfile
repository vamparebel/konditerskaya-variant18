FROM python:3.12-slim

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    DATABASE_PATH=/app/data/konditerskaya.sqlite3 \
    COOKIE_SECURE=0 \
    PORT=8000

WORKDIR /app
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt \
    && useradd --create-home --uid 10001 bakery \
    && mkdir /app/data \
    && chown bakery:bakery /app/data

# В образ попадают только файлы, необходимые работающему сайту.
COPY server/ ./server/
COPY assets/ ./assets/
COPY js/ ./js/
COPY *.html style.css ./

USER bakery
EXPOSE 8000
HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \
    CMD python -c "import os, urllib.request; urllib.request.urlopen('http://127.0.0.1:' + os.getenv('PORT', '8000') + '/api/cakes', timeout=4)"

# PORT задаёт хостинг; exec передаёт серверу сигнал остановки контейнера.
CMD ["sh", "-c", "exec uvicorn server.main:app --host 0.0.0.0 --port ${PORT}"]
