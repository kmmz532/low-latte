import initSqlJs from 'https://cdn.jsdelivr.net/npm/sql.js@1.13.0/+esm';

let SQL;
let engine;

async function ready() {
  if (!SQL) {
    SQL = await initSqlJs({
      locateFile: file => 'https://cdn.jsdelivr.net/npm/sql.js@1.13.0/dist/' + file
    });
  }
}

function normalizeResults(items) {
  return items.map(item => ({
    columns: item.columns.map(name => ({ name })),
    rows: item.values.map(row => row.map(value =>
      value instanceof Uint8Array ? new Uint8Array(value) : value
    )),
    affectedRows: undefined,
    command: undefined
  }));
}

function createSqliteAdapter(database) {
  const quote = value => '"' + String(value).replaceAll('"', '""') + '"';

  return {
    id: 'sqlite',
    capabilities: {
      transactions: true,
      synchronousExecution: true,
      snapshotExport: true,
      cancellableByWorkerTermination: true,
      parquetRead: false
    },
    close() {
      database.close();
    },
    execute(sql) {
      return normalizeResults(database.exec(sql));
    },
    listTables() {
      const result = database.exec(
        "SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%' ORDER BY name"
      );
      return result[0]?.values.map(row => row[0]) || [];
    },
    readTable(name) {
      const table = quote(name);
      return {
        result: normalizeResults(database.exec('SELECT * FROM ' + table + ' LIMIT 200'))[0] || null,
        count: database.exec('SELECT COUNT(*) FROM ' + table)[0]?.values[0]?.[0] ?? 0
      };
    },
    export() {
      return database.export();
    },
    importRows(payload) {
      const table = quote(payload.tableName);
      database.run(
        'CREATE TABLE ' + table + ' (' +
        payload.columns.map((column, index) => quote(column) + ' ' + payload.types[index]).join(', ') +
        ')'
      );
      const statement = database.prepare(
        'INSERT INTO ' + table + ' VALUES (' + payload.columns.map(() => '?').join(', ') + ')'
      );
      try {
        database.run('BEGIN');
        for (const row of payload.rows) {
          statement.run(row.map(value =>
            value === '' ? null : typeof value === 'boolean' ? Number(value) : value
          ));
        }
        database.run('COMMIT');
      } catch (error) {
        try { database.run('ROLLBACK'); } catch {}
        database.run('DROP TABLE IF EXISTS ' + table);
        throw error;
      } finally {
        statement.free();
      }
      return true;
    }
  };
}

function replaceEngine(next) {
  const previous = engine;
  engine = next;
  if (previous) previous.close();
}

self.onmessage = async ({ data }) => {
  const { id, type, payload = {} } = data;
  try {
    await ready();
    let result;

    if (type === 'create') {
      const next = createSqliteAdapter(new SQL.Database());
      replaceEngine(next);
      result = true;
    } else if (type === 'open') {
      // sql.js may treat arbitrary bytes as a new empty database; validate the file header first.
      const bytes = new Uint8Array(payload.bytes);
      const signature = 'SQLite format 3\0';
      // SQLite represents a pristine in-memory database as a zero-byte snapshot.
      // It is valid and must be opened as a fresh database, not treated as corruption.
      if (bytes.length > 0 &&
          (bytes.length < 100 || new TextDecoder().decode(bytes.subarray(0, 16)) !== signature)) {
        throw new Error('SQLite形式のファイルではありません。');
      }
      // Construct first so a malformed import never destroys the active session.
      const database = bytes.length === 0 ? new SQL.Database() : new SQL.Database(bytes);
      const next = createSqliteAdapter(database);
      replaceEngine(next);
      result = true;
    } else if (type === 'capabilities') {
      if (!engine) throw new Error('Database is not open');
      result = engine.capabilities;
    } else {
      if (!engine) throw new Error('Database is not open');
      if (type === 'exec') result = engine.execute(payload.sql);
      else if (type === 'schema') result = engine.listTables();
      else if (type === 'table') result = engine.readTable(payload.name);
      else if (type === 'export') result = engine.export();
      else if (type === 'importRows') result = engine.importRows(payload);
      else throw new Error('Unsupported worker request: ' + type);
    }

    // sql.js 1.13 may expose export bytes backed by WASM memory. Never transfer
    // that buffer: transfer detaches it from the Worker and can corrupt later exports.
    const messageResult = result instanceof Uint8Array ? new Uint8Array(result) : result;
    self.postMessage(
      { id, result: messageResult },
      messageResult instanceof Uint8Array ? [messageResult.buffer] : []
    );
  } catch (error) {
    self.postMessage({ id, error: { message: error.message, name: error.name } });
  }
};
