let SQL;
let engine;

async function readySqlite() {
  if (!SQL) {
    const { default: initSqlJs } = await import('https://cdn.jsdelivr.net/npm/sql.js@1.13.0/+esm');
    SQL = await initSqlJs({
      locateFile: file => 'https://cdn.jsdelivr.net/npm/sql.js@1.13.0/dist/' + file
    });
  }
}

function quoteIdentifier(value) {
  return '"' + String(value).replaceAll('"', '""') + '"';
}

function normalizeSqliteResults(items) {
  return items.map(item => ({
    columns: item.columns.map(name => ({ name })),
    rows: item.values.map(row => row.map(value =>
      value instanceof Uint8Array ? new Uint8Array(value) : value
    ))
  }));
}

function normalizePgValue(value) {
  if (typeof value === 'bigint') return value.toString();
  if (value instanceof Date) return value.toISOString();
  if (value instanceof Uint8Array) return new Uint8Array(value);
  if (value && typeof value === 'object') return JSON.stringify(value);
  return value;
}

function normalizePgResult(result) {
  const fields = result.fields || [];
  return {
    columns: fields.map(field => ({ name: field.name, type: String(field.dataTypeID) })),
    rows: (result.rows || []).map(row => fields.map(field => normalizePgValue(row[field.name]))),
    affectedRows: result.affectedRows,
    rowCount: result.rowCount,
    command: result.command
  };
}

function createSqliteAdapter(database) {
  const quote = quoteIdentifier;
  return {
    id: 'sqlite',
    capabilities: { supportsCancel: true, supportsNativeExport: true, supportsCsvImport: true },
    close() { database.close(); },
    execute(sql) { return normalizeSqliteResults(database.exec(sql)); },
    listTables() {
      const result = database.exec(
        "SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%' ORDER BY name"
      );
      return result[0]?.values.map(row => row[0]) || [];
    },
    readTable(name) {
      const table = quote(name);
      return {
        result: normalizeSqliteResults(database.exec('SELECT * FROM ' + table + ' LIMIT 200'))[0] || null,
        count: database.exec('SELECT COUNT(*) FROM ' + table)[0]?.values[0]?.[0] ?? 0
      };
    },
    export() { return database.export(); },
    importRows(payload) {
      const table = quote(payload.tableName);
      database.run('CREATE TABLE ' + table + ' (' +
        payload.columns.map((column, index) => quote(column) + ' ' + payload.types[index]).join(', ') + ')');
      const statement = database.prepare(
        'INSERT INTO ' + table + ' VALUES (' + payload.columns.map(() => '?').join(', ') + ')'
      );
      try {
        database.run('BEGIN');
        for (const row of payload.rows) {
          statement.run(row.map(value => value === '' ? null : typeof value === 'boolean' ? Number(value) : value));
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

async function createPostgresAdapter(databaseId) {
  const { PGlite } = await import('https://cdn.jsdelivr.net/npm/@electric-sql/pglite@0.6.3/dist/index.js');
  const key = String(databaseId).replace(/[^a-zA-Z0-9_-]/g, '_');
  const database = await PGlite.create('idb://low-latte-pglite-' + key);
  return {
    id: 'postgresql',
    capabilities: { supportsCancel: false, supportsNativeExport: true, supportsCsvImport: true },
    async close() { await database.close(); },
    async execute(sql) {
      const results = await database.exec(sql);
      return results.map(normalizePgResult);
    },
    async listTables() {
      const result = await database.query(
        "SELECT table_name FROM information_schema.tables WHERE table_schema = 'public' AND table_type = 'BASE TABLE' ORDER BY table_name"
      );
      return result.rows.map(row => row.table_name);
    },
    async readTable(name) {
      const table = 'public.' + quoteIdentifier(name);
      const [rows, count] = await Promise.all([
        database.query('SELECT * FROM ' + table + ' LIMIT 200'),
        database.query('SELECT COUNT(*)::text AS count FROM ' + table)
      ]);
      return { result: normalizePgResult(rows), count: count.rows[0].count };
    },
    async export() {
      const dump = await database.dumpDataDir('gzip');
      return new Uint8Array(await dump.arrayBuffer());
    },
    async importRows(payload) {
      const allowedTypes = new Set(['INTEGER', 'REAL', 'TEXT']);
      const types = payload.types.map(type => {
        if (type === 'REAL') return 'DOUBLE PRECISION';
        return allowedTypes.has(type) ? type : 'TEXT';
      });
      const table = 'public.' + quoteIdentifier(payload.tableName);
      await database.exec('BEGIN');
      try {
        await database.exec('CREATE TABLE ' + table + ' (' +
          payload.columns.map((column, index) => quoteIdentifier(column) + ' ' + types[index]).join(', ') + ')');
        const placeholders = payload.columns.map((_, index) => '$' + (index + 1)).join(', ');
        const statement = 'INSERT INTO ' + table + ' VALUES (' + placeholders + ')';
        for (const row of payload.rows) {
          await database.query(statement, row.map(value => value === '' ? null : value));
        }
        await database.exec('COMMIT');
      } catch (error) {
        try { await database.exec('ROLLBACK'); } catch {}
        throw error;
      }
      return true;
    }
  };
}

async function replaceEngine(next) {
  const previous = engine;
  engine = next;
  if (previous) await previous.close();
}

self.onmessage = async ({ data }) => {
  const { id, type, payload = {} } = data;
  try {
    let result;
    if (type === 'create' || type === 'open') {
      const engineId = payload.engineId || 'sqlite';
      let next;
      if (engineId === 'sqlite') {
        await readySqlite();
        if (type === 'create') {
          next = createSqliteAdapter(new SQL.Database());
        } else {
          const bytes = new Uint8Array(payload.bytes);
          const signature = 'SQLite format 3\\0';
          if (bytes.length > 0 &&
              (bytes.length < 100 || new TextDecoder().decode(bytes.subarray(0, 16)) !== signature)) {
            throw new Error('SQLite形式のファイルではありません。');
          }
          const database = bytes.length === 0 ? new SQL.Database() : new SQL.Database(bytes);
          next = createSqliteAdapter(database);
        }
      } else if (engineId === 'postgresql') {
        next = await createPostgresAdapter(payload.databaseId);
      } else {
        throw new Error('未対応のデータベースエンジンです: ' + engineId);
      }
      await replaceEngine(next);
      result = true;
    } else {
      if (!engine) throw new Error('Database is not open');
      if (type === 'capabilities') result = engine.capabilities;
      else if (type === 'exec') result = await engine.execute(payload.sql);
      else if (type === 'schema') result = await engine.listTables();
      else if (type === 'table') result = await engine.readTable(payload.name);
      else if (type === 'export') result = await engine.export();
      else if (type === 'importRows') result = await engine.importRows(payload);
      else if (type === 'close') { await engine.close(); engine = null; result = true; }
      else throw new Error('Unsupported worker request: ' + type);
    }

    const messageResult = result instanceof Uint8Array ? new Uint8Array(result) : result;
    self.postMessage(
      { id, result: messageResult },
      messageResult instanceof Uint8Array ? [messageResult.buffer] : []
    );
  } catch (error) {
    self.postMessage({
      id,
      error: { message: error.message, name: error.name, code: error.code, position: error.position }
    });
  }
};
