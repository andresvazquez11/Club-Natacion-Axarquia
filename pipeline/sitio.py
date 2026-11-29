"""Dirección pública de la web (sitio.json): la única que hay que cambiar cuando se ponga un dominio propio (docs/DOMINIO.md).
  from sitio import url_sitio      → 'https://…/' (con barra final; la variable SITIO_URL la sustituye, útil para probar)
  python3 pipeline/sitio.py        → muestra la dirección configurada
  python3 pipeline/sitio.py --revisar  → lista dónde queda escrita la dirección ANTIGUA (para repasar tras cambiar de dominio)"""
import json, os, re, subprocess, sys

RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ANTIGUA = 'andresvazquez11.github.io'


def _config():
    try:
        return json.load(open(os.path.join(RAIZ, 'sitio.json'), encoding='utf-8'))
    except (OSError, ValueError):
        return {'url': f'https://{ANTIGUA}/Club-Natacion-Axarquia/', 'origenes': [f'https://{ANTIGUA}']}


def url_sitio():
    u = os.environ.get('SITIO_URL') or _config().get('url') or ''
    return u if u.endswith('/') else u + '/'


def origenes():
    return list(_config().get('origenes') or [])


def sin_protocolo(u=None):
    return re.sub(r'^https?://', '', (u or url_sitio())).rstrip('/')


def revisar():
    """Archivos que aún escriben la dirección antigua (sin contar el historial de docs/ ni los .ics, que se regeneran solos)."""
    out = subprocess.run(['git', 'grep', '-In', ANTIGUA, '--', ':!docs/superpowers', ':!ics', ':!*.pdf', ':!sitio.json'], cwd=RAIZ, capture_output=True, text=True).stdout
    return [l for l in out.splitlines() if l]


if __name__ == '__main__':
    if '--revisar' in sys.argv:
        L = revisar(); print(f'{len(L)} líneas con {ANTIGUA}:'); print('\n'.join(L))
    else:
        print(url_sitio())
