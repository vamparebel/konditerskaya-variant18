#!/bin/zsh
# Перейти в папку проекта независимо от места запуска.
cd -- "${0:A:h}" || exit 1

if [[ ! -x /usr/bin/python3 ]]; then
  print 'Python 3 не найден. Можно открыть index.html двойным щелчком.'
  read '?Нажмите Enter, чтобы закрыть окно.'
  exit 1
fi

# Свободный порт не мешает другим приложениям.
/usr/bin/python3 - <<'PY'
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
import subprocess

handler = partial(SimpleHTTPRequestHandler, directory=str(Path.cwd()))
server = ThreadingHTTPServer(('127.0.0.1', 0), handler)
url = f'http://127.0.0.1:{server.server_port}/index.html'
print(f'Сайт запущен: {url}', flush=True)
print('Оставьте это окно открытым. Для остановки нажмите Ctrl+C.', flush=True)
subprocess.run(['/usr/bin/open', url], check=False)
try:
    server.serve_forever()
except KeyboardInterrupt:
    print('\nСайт остановлен.')
finally:
    server.server_close()
PY
