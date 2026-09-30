"""Migrasi data student_dataset Supabase -> MySQL lokal (ews).
Kredensial via env (jangan hardcode): SUPABASE_URL, SUPABASE_ANON_KEY,
DB_HOST, DB_PORT, DB_USER, DB_PASSWORD, DB_NAME.
"""
import os
import urllib.request
import json
from datetime import datetime
import pymysql

SUPABASE_URL = os.environ.get('SUPABASE_URL', 'https://your-project.supabase.co')
ANON_KEY = os.environ.get('SUPABASE_ANON_KEY', '')

MYSQL = dict(
    host=os.environ.get('DB_HOST', '127.0.0.1'),
    port=int(os.environ.get('DB_PORT', '3306')),
    user=os.environ.get('DB_USER', 'root'),
    password=os.environ.get('DB_PASSWORD', ''),
    database=os.environ.get('DB_NAME', 'ews'),
)


def fetch_page(start, size=1000):
    url = f'{SUPABASE_URL}/rest/v1/student_dataset?select=*&order=created_at&offset={start}&limit={size}'
    req = urllib.request.Request(url, headers={'apikey': ANON_KEY, 'Authorization': f'Bearer {ANON_KEY}'})
    with urllib.request.urlopen(req, timeout=60) as r:
        return json.loads(r.read().decode())


def to_mysql_ts(v):
    if not v:
        return None
    try:
        dt = datetime.fromisoformat(str(v).replace('Z', '+00:00'))
        return dt.strftime('%Y-%m-%d %H:%M:%S')
    except ValueError:
        return None


def main():
    all_rows = []
    start = 0
    while True:
        page = fetch_page(start)
        if not page:
            break
        all_rows.extend(page)
        print(f'fetched {len(all_rows)}...', flush=True)
        if len(page) < 1000:
            break
        start += 1000

    print(f'total dari Supabase: {len(all_rows)}')
    if not all_rows:
        return

    cols = [k for k in all_rows[0].keys()]
    placeholders = ', '.join(['%s'] * len(cols))
    col_list = ', '.join(f'`{c}`' for c in cols)
    sql = f'INSERT INTO `student_dataset` ({col_list}) VALUES ({placeholders})'

    conn = pymysql.connect(**MYSQL)
    try:
        with conn.cursor() as cur:
            cur.execute('SELECT COUNT(*) FROM `student_dataset`')
            existing = cur.fetchone()[0]
            if existing > 0:
                print(f'MySQL sudah berisi {existing} baris — lewati (kosongkan dulu untuk re-import)')
                return
            batch = []
            for row in all_rows:
                vals = []
                for c in cols:
                    v = row.get(c)
                    if c == 'created_at':
                        v = to_mysql_ts(v)
                    vals.append(v)
                batch.append(tuple(vals))
                if len(batch) >= 500:
                    cur.executemany(sql, batch)
                    batch = []
            if batch:
                cur.executemany(sql, batch)
        conn.commit()
        print('import selesai')
    finally:
        conn.close()


if __name__ == '__main__':
    main()
