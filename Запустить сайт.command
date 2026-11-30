#!/bin/zsh
# Запуск из Finder: окружение и база остаются в папке проекта.
cd -- "${0:A:h}" || exit 1

if [[ ! -x .venv/bin/python ]]; then
  project_python=''
  for candidate in python3.13 python3.12 python3.11 python3; do
    if command -v "$candidate" >/dev/null 2>&1 && "$candidate" -c 'import sys; sys.exit(sys.version_info < (3, 11))' 2>/dev/null; then
      project_python="$candidate"
      break
    fi
  done
  if [[ -z "$project_python" ]]; then
    print 'Нужен Python 3.11 или новее с python.org. После установки запустите этот файл снова.'
    read '?Нажмите Enter, чтобы закрыть окно.'
    exit 1
  fi
  print 'Первый запуск: создаём отдельное окружение Python в .venv.'
  "$project_python" -m venv .venv || exit 1
fi

# При повторном запуске уже установленные версии не скачиваются заново.
print 'Проверяем библиотеки проекта. Для первой установки нужен интернет.'
.venv/bin/python -m pip install -r requirements.txt || {
  print 'Не удалось установить библиотеки. Проверьте подключение к интернету.'
  read '?Нажмите Enter, чтобы закрыть окно.'
  exit 1
}

print 'Сайт: http://127.0.0.1:8000'
print 'Откройте этот адрес в браузере. Оставьте окно открытым; для остановки нажмите Ctrl+C.'
if [[ -f .env ]]; then
  exec .venv/bin/python -m uvicorn server.main:app --host 127.0.0.1 --port 8000 --env-file .env
else
  exec .venv/bin/python -m uvicorn server.main:app --host 127.0.0.1 --port 8000
fi
