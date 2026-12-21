const $ = id => document.getElementById(id);
const DB_NAME = 'database-studio';
const STORE = 'databases';
const SAMPLE_SQL = [
  'CREATE TABLE IF NOT EXISTS users (',
  '  id INTEGER PRIMARY KEY,',
  '  name TEXT NOT NULL,',
  '  email TEXT UNIQUE,',
  '  created_at TEXT DEFAULT CURRENT_TIMESTAMP',
  ');',
  '',
  'INSERT OR IGNORE INTO users (name, email) VALUES',
  "  ('Alice', 'alice@example.com'),",
  "  ('Bob', 'bob@example.com');",
  '',
  'SELECT * FROM users;'
].join('\n');

let SQL;
let databases = [];
let activeId = null;
let db = null;
let selectedTable = null;
let busy = false;

function openStore() {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, 1);
    request.onupgradeneeded = () => {
      request.result.createObjectStore(STORE, { keyPath: 'id' });
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

async function storeRequest(mode, action) {
  const handle = await openStore();
  try {
    return await new Promise((resolve, reject) => {
      const transaction = handle.transaction(STORE, mode);
      const request = action(transaction.objectStore(STORE));
      let result;
      request.onsuccess = () => { result = request.result; };
      request.onerror = () => reject(request.error);
      transaction.oncomplete = () => resolve(result);
      transaction.onabort = () => reject(transaction.error);
      transaction.onerror = () => reject(transaction.error);
    });
  } finally {
    handle.close();
  }
}

const getAll = () => storeRequest('readonly', store => store.getAll());
const putRecord = record => storeRequest('readwrite', store => store.put(record));
const removeRecord = id => storeRequest('readwrite', store => store.delete(id));
const quoteId = name => '"' + String(name).replaceAll('"', '""') + '"';

async function persist() {
  if (!db || !activeId) return;
  const record = databases.find(item => item.id === activeId);
  if (!record) return;

  record.bytes = db.export();
  record.updatedAt = Date.now();
  await putRecord(record);

  $('save-status').textContent = '保存済み · ' + new Date(record.updatedAt).toLocaleTimeString('ja-JP');
  $('db-meta').textContent = '最終保存 ' + new Date(record.updatedAt).toLocaleString('ja-JP');
}

function setStatus(message) {
  $('query-status').textContent = message;
}

function renderDatabases() {
  const list = $('database-list');
  list.replaceChildren();

  for (const item of databases) {
    const li = document.createElement('li');
    const button = document.createElement('button');
    const glyph = document.createElement('span');
    const name = document.createElement('span');

    button.type = 'button';
    button.className = 'database-item';
    button.setAttribute('aria-current', String(item.id === activeId));
    glyph.className = 'db-symbol';
    glyph.textContent = '▤';
    name.textContent = item.name;

    button.append(glyph, name);
    button.addEventListener('click', () => activate(item.id));
    li.append(button);
    list.append(li);
  }
}

function renderTableEmpty() {
  $('data-title').textContent = 'データ';
  $('data-meta').textContent = 'テーブルを選択してください';

  const target = $('table-data');
  const empty = document.createElement('div');
  const glyph = document.createElement('span');
  const message = document.createElement('p');

  empty.className = 'empty-result';
  glyph.textContent = '▤';
  message.textContent = '左のテーブル名を選択するとレコードを表示します。';
  empty.append(glyph, message);
  target.replaceChildren(empty);
}

function renderTableEmptyMessage(message) {
  const target = $('table-data');
  const paragraph = document.createElement('p');
  paragraph.className = 'muted';
  paragraph.textContent = message;
  target.replaceChildren(paragraph);
}

function appendTable(container, columns, values) {
  const wrapper = document.createElement('div');
  const table = document.createElement('table');
  const head = document.createElement('thead');
  const headerRow = document.createElement('tr');

  wrapper.className = 'table-wrap';

  for (const column of columns) {
    const th = document.createElement('th');
    th.textContent = column;
    headerRow.append(th);
  }

  head.append(headerRow);
  table.append(head);

  const body = document.createElement('tbody');
  for (const row of values) {
    const tr = document.createElement('tr');

    for (const value of row) {
      const td = document.createElement('td');

      if (value === null) {
        td.textContent = 'NULL';
        td.className = 'null';
      } else if (value instanceof Uint8Array) {
        td.textContent = 'BLOB (' + value.byteLength + ' bytes)';
      } else {
        td.textContent = String(value);
      }

      tr.append(td);
    }

    body.append(tr);
  }

  table.append(body);
  wrapper.append(table);
  container.append(wrapper);
}

function showTable(name) {
  selectedTable = name;
  const quotedName = quoteId(name);
  const result = db.exec('SELECT * FROM ' + quotedName + ' LIMIT 200');
  const count = db.exec('SELECT COUNT(*) FROM ' + quotedName)[0]?.values[0]?.[0] ?? 0;
  const container = $('table-data');

  $('data-title').textContent = name;
  $('data-meta').textContent = Number(count).toLocaleString('ja-JP') + ' rows · 最大200件表示';
  container.replaceChildren();

  if (result[0]) {
    appendTable(container, result[0].columns, result[0].values);
  } else {
    renderTableEmptyMessage('レコードはありません。');
  }

  for (const button of $('table-list').querySelectorAll('button')) {
    button.setAttribute('aria-pressed', String(button.dataset.table === name));
  }
}

function renderSchema() {
  if (!db) return;

  const result = db.exec(
    "SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%' ORDER BY name"
  );
  const tables = result[0]?.values.map(row => row[0]) || [];
  const list = $('table-list');
  list.replaceChildren();

  if (!tables.length) {
    const paragraph = document.createElement('p');
    paragraph.className = 'muted';
    paragraph.textContent = 'テーブルはまだありません。';
    list.append(paragraph);
  }

  for (const name of tables) {
    const button = document.createElement('button');
    const glyph = document.createElement('span');
    const label = document.createElement('span');

    button.type = 'button';
    button.dataset.table = name;
    button.setAttribute('aria-pressed', String(name === selectedTable));
    glyph.className = 'table-glyph';
    glyph.textContent = '▦';
    label.textContent = name;

    button.append(glyph, label);
    button.addEventListener('click', () => showTable(name));
    list.append(button);
  }

  if (selectedTable && !tables.includes(selectedTable)) {
    selectedTable = null;
    renderTableEmpty();
  }
  if (selectedTable) showTable(selectedTable);
}

function renderResults(results) {
  const target = $('query-results');
  target.replaceChildren();

  if (!results.length) {
    const empty = document.createElement('div');
    const paragraph = document.createElement('p');
    empty.className = 'empty-result';
    paragraph.textContent = '実行しました。表示する行はありません。';
    empty.append(paragraph);
    target.append(empty);
    $('result-count').textContent = '0 rows';
    return;
  }

  let total = 0;
  results.forEach((result, index) => {
    total += result.values.length;

    const section = document.createElement('section');
    const label = document.createElement('div');
    section.className = 'result-set';
    label.className = 'result-set-label';
    label.textContent = 'Result ' + (index + 1) + ' · ' + result.values.length + ' rows';

    section.append(label);
    appendTable(section, result.columns, result.values);
    target.append(section);
  });

  $('result-count').textContent = total.toLocaleString('ja-JP') + ' rows';
}

async function activate(id) {
  const record = databases.find(item => item.id === id);
  if (!record) return;

  if (db) db.close();

  activeId = id;
  db = new SQL.Database(new Uint8Array(record.bytes));
  selectedTable = null;

  $('database-name').textContent = record.name;
  $('db-meta').textContent = 'ブラウザ内に保存 · SQLite';
  $('query-results').replaceChildren();
  $('result-count').textContent = '結果はここに表示されます';

  renderDatabases();
  renderSchema();
  renderTableEmpty();
  setStatus('待機中');
}

async function createDatabase(name) {
  const cleanName = name.trim();
  if (!cleanName) throw new Error('データベース名を入力してください。');

  const emptyDatabase = new SQL.Database();
  const record = {
    id: crypto.randomUUID(),
    name: cleanName,
    bytes: emptyDatabase.export(),
    createdAt: Date.now(),
    updatedAt: Date.now()
  };
  emptyDatabase.close();

  databases.push(record);
  await putRecord(record);
  await activate(record.id);
}

async function runQuery() {
  if (!db || busy) return;

  const sql = $('sql-editor').value.trim();
  if (!sql) return;

  busy = true;
  $('run-query').disabled = true;
  $('query-error').hidden = true;
  $('query-error').textContent = '';
  setStatus('実行中…');

  const startedAt = performance.now();
  let results;

  try {
    results = db.exec(sql);
  } catch (error) {
    $('query-error').textContent = error.message;
    $('query-error').hidden = false;

    try {
      await persist();
      renderSchema();
    } catch (saveError) {
      $('query-error').textContent += '\n保存エラー: ' + saveError.message;
    }

    setStatus('エラー');
    busy = false;
    $('run-query').disabled = false;
    return;
  }

  renderResults(results);
  renderSchema();

  try {
    await persist();
    setStatus('完了 · ' + Math.round(performance.now() - startedAt) + ' ms');
  } catch (error) {
    $('query-error').textContent =
      'SQLは実行されましたが、ブラウザへの保存に失敗しました: ' + error.message;
    $('query-error').hidden = false;
    setStatus('保存エラー');
  } finally {
    busy = false;
    $('run-query').disabled = false;
  }
}

function downloadBlob(blob, name) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
}

function exportDatabase() {
  if (!db) return;

  const record = databases.find(item => item.id === activeId);
  const name = (record?.name || 'database').replace(/[\\/:*?"<>|]/g, '_');
  downloadBlob(
    new Blob([db.export()], { type: 'application/vnd.sqlite3' }),
    name + '.sqlite'
  );
}

async function importDatabase(file) {
  const input = new Uint8Array(await file.arrayBuffer());
  const imported = new SQL.Database(input);
  const name = file.name.replace(/\.(sqlite3?|db)$/i, '') || 'Imported database';
  const record = {
    id: crypto.randomUUID(),
    name,
    bytes: imported.export(),
    createdAt: Date.now(),
    updatedAt: Date.now()
  };

  imported.close();
  databases.push(record);
  await putRecord(record);
  await activate(record.id);
}

async function deleteDatabase() {
  const record = databases.find(item => item.id === activeId);
  if (!record) return;

  if (!confirm('「' + record.name + '」を削除します。この操作は取り消せません。')) return;

  const id = activeId;
  db.close();
  db = null;
  await removeRecord(id);
  databases = databases.filter(item => item.id !== id);

  if (databases.length) {
    await activate(databases[0].id);
  } else {
    await createDatabase('My database');
  }
}

function bind() {
  $('new-database').addEventListener('click', () => {
    $('new-name').value = 'My database';
    $('new-dialog').showModal();
    $('new-name').focus();
  });
  $('sidebar-new').addEventListener('click', () => $('new-database').click());

  $('new-form').addEventListener('submit', async event => {
    event.preventDefault();
    try {
      await createDatabase($('new-name').value);
      $('new-dialog').close();
    } catch (error) {
      alert(error.message);
    }
  });
  $('new-form').querySelectorAll('[data-close]').forEach(button => {
    button.addEventListener('click', () => $('new-dialog').close());
  });

  $('run-query').addEventListener('click', runQuery);
  $('sql-editor').addEventListener('keydown', event => {
    if ((event.ctrlKey || event.metaKey) && event.key === 'Enter') {
      event.preventDefault();
      runQuery();
    }
  });
  $('sample-query').addEventListener('click', () => {
    $('sql-editor').value = SAMPLE_SQL;
    $('sql-editor').focus();
  });
  $('refresh-schema').addEventListener('click', renderSchema);
  $('export-db').addEventListener('click', exportDatabase);
  $('delete-db').addEventListener('click', deleteDatabase);
  $('import-button').addEventListener('click', () => $('import-file').click());

  $('import-file').addEventListener('change', async event => {
    const file = event.target.files?.[0];
    if (!file) return;

    try {
      await importDatabase(file);
    } catch (error) {
      alert('SQLiteデータベースを開けませんでした: ' + error.message);
    } finally {
      event.target.value = '';
    }
  });
}

async function start() {
  bind();

  const { default: initSqlJs } = await import(
    'https://cdn.jsdelivr.net/npm/sql.js@1.13.0/+esm'
  );
  SQL = await initSqlJs({
    locateFile: file => 'https://cdn.jsdelivr.net/npm/sql.js@1.13.0/dist/' + file
  });

  databases = await getAll();
  if (databases.length) {
    await activate(databases[0].id);
  } else {
    await createDatabase('My database');
  }

  $('startup').hidden = true;
  $('app').hidden = false;
}

start().catch(error => {
  $('startup').textContent = '起動できませんでした: ' + error.message;
  console.error(error);
});
