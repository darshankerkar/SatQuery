import sqlite3
conn = sqlite3.connect('satquery_users.db')
cursor = conn.cursor()
cursor.execute("SELECT id, query, task, input_mode, models_used, created_at FROM analyses ORDER BY rowid DESC LIMIT 10")
for r in cursor.fetchall():
    print(r)
