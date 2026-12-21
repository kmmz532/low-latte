import initSqlJs from 'https://cdn.jsdelivr.net/npm/sql.js@1.13.0/+esm';
let SQL;
let db;
async function ready() {
  if (!SQL) SQL = await initSqlJs({locateFile: file => 'https://cdn.jsdelivr.net/npm/sql.js@1.13.0/dist/' + file});
}
function results(rows) {
  return rows.map(item => ({columns:item.columns, values:item.values.map(row => row.map(value => value instanceof Uint8Array ? new Uint8Array(value) : value))}));
}
self.onmessage = async ({data}) => {
  const {id, type, payload={}} = data;
  try {
    await ready();
    let result;
    if (type === 'create') { if (db) db.close(); db = new SQL.Database(); result = db.export(); }
    else if (type === 'open') { const next = new SQL.Database(new Uint8Array(payload.bytes)); if (db) db.close(); db = next; result = true; }
    else if (type === 'exec') result = results(db.exec(payload.sql));
    else if (type === 'schema') {
      const rows = db.exec("SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%' ORDER BY name");
      result = rows[0]?.values.map(row => row[0]) || [];
    } else if (type === 'table') {
      const name = '"' + String(payload.name).replaceAll('"', '""') + '"';
      result = {rows:results(db.exec('SELECT * FROM ' + name + ' LIMIT 200'))[0] || null, count:db.exec('SELECT COUNT(*) FROM ' + name)[0]?.values[0]?.[0] ?? 0};
    } else if (type === 'export') result = db.export();
    else if (type === 'importRows') {
      const quote = value => '"' + String(value).replaceAll('"', '""') + '"';
      const table = quote(payload.tableName);
      db.run('CREATE TABLE ' + table + ' (' + payload.columns.map((c,i) => quote(c) + ' ' + payload.types[i]).join(', ') + ')');
      const stmt = db.prepare('INSERT INTO ' + table + ' VALUES (' + payload.columns.map(() => '?').join(', ') + ')');
      try {
        db.run('BEGIN');
        for (const row of payload.rows) stmt.run(row.map(value => value === '' ? null : typeof value === 'boolean' ? Number(value) : value));
        db.run('COMMIT');
      } catch (error) {
        try { db.run('ROLLBACK'); } catch {}
        db.run('DROP TABLE IF EXISTS ' + table);
        throw error;
      } finally { stmt.free(); }
      result = true;
    } else throw new Error('Unsupported worker request: ' + type);
    self.postMessage({id, result}, result instanceof Uint8Array ? [result.buffer] : []);
  } catch (error) {
    self.postMessage({id, error:{message:error.message, name:error.name}});
  }
};
