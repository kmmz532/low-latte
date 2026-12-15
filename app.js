const $ = id => document.getElementById(id);
const sample = '月,売上,注文数\n1月,120,24\n2月,160,32\n3月,145,29\n4月,210,42\n5月,190,38\n6月,250,50';
const showError = error => {
  $('error').textContent = error.message || String(error);
  $('error').classList.remove('d-none');
};
const clearError = () => $('error').classList.add('d-none');
let dataset, grid, chart, drawing = Promise.resolve(), chartRevision = 0;

function parseData(text, delimiter) {
  const config = { delimiter, skipEmptyLines: 'greedy' };
  const [headers] = Papa.parse(text, { ...config, preview: 1 }).data;
  const result = Papa.parse(text, { ...config, dynamicTyping: true });
  const rows = result.data.slice(1);
  if (result.errors.length) throw new Error(result.errors[0].message);
  if (!headers?.length || !rows.length || headers.some(header => !header.trim()) || new Set(headers).size !== headers.length) throw new Error('空でない一意の列名とデータ行が必要だ。');
  if (headers.length > 50 || rows.length > 10000 || rows.some(row => row.length !== headers.length)) throw new Error('50列・10,000行以内で、列数が揃ったファイルを選択してほしい。');
  const fields = headers.map((title, index) => {
    const values = rows.map(row => row[index]).filter(value => value !== null);
    return { field: 'c' + index, title, type: values.length && values.every(value => typeof value === 'number' && Number.isFinite(value)) ? 'quantitative' : 'nominal' };
  });
  const values = rows.map(row => Object.fromEntries(fields.map((field, index) => [field.field, row[index] === null || field.type === 'quantitative' ? row[index] : String(row[index])])));
  return { fields, values };
}

function options(select, fields) {
  select.replaceChildren(...fields.map(field => new Option(field.title, field.field)));
}

function updateControls() {
  const histogram = $('mark').value === 'histogram';
  const previousX = $('x').value;
  const fields = histogram ? dataset.fields.filter(field => field.type === 'quantitative') : dataset.fields;
  options($('x'), fields);
  if (fields.some(field => field.field === previousX)) $('x').value = previousX;
  $('y').disabled = histogram;
  $('aggregate').disabled = histogram || $('y').value === 'count';
}

function chartSpec() {
  const mark = $('mark').value;
  const histogram = mark === 'histogram';
  const x = dataset.fields.find(field => field.field === $('x').value);
  const y = dataset.fields.find(field => field.field === $('y').value);
  if (!x) throw new Error('ヒストグラムには数値列が必要だ。');
  const xEncoding = histogram ? { ...x, bin: true } : mark === 'bar' || x.type === 'nominal' ? { ...x, type: 'ordinal', sort: null } : x;
  const yEncoding = histogram || !y ? { aggregate: 'count', type: 'quantitative', title: '件数' } : {
    ...y, ...($('aggregate').value ? { aggregate: $('aggregate').value, title: $('aggregate').selectedOptions[0].text + '：' + y.title } : {})
  };
  return {
    $schema: 'https://vega.github.io/schema/vega-lite/v6.json',
    data: { values: dataset.values },
    width: 'container', height: 250, autosize: { type: 'fit', contains: 'padding' },
    mark: { type: histogram ? 'bar' : mark, tooltip: true },
    encoding: { x: xEncoding, y: yEncoding },
    config: { view: { stroke: null }, axis: { labelLimit: 100, titleLimit: 180 } }
  };
}

function draw() {
  const revision = ++chartRevision;
  let spec;
  try { spec = chartSpec(); } catch (error) {
    $('chart-status').textContent = '設定を確認してほしい。';
    $('chart').setAttribute('aria-busy', 'false');
    showError(error);
    return;
  }
  const title = $('mark').selectedOptions[0].text;
  $('chart-status').textContent = 'グラフを更新中…';
  $('chart').setAttribute('aria-busy', 'true');
  drawing = drawing.then(async () => {
    if (revision !== chartRevision) return;
    clearError();
    chart?.finalize();
    $('chart').replaceChildren();
    chart = await vegaEmbed('#chart', spec, {
      renderer: 'svg', actions: { export: true, source: false, compiled: false, editor: false },
      i18n: { PNG_ACTION: 'PNGで保存', SVG_ACTION: 'SVGで保存', CLICK_TO_VIEW_ACTIONS: '画像を保存' }
    });
    if (revision !== chartRevision) return;
    $('chart-title').textContent = title;
    $('chart-status').textContent = spec.encoding.x.title + ' × ' + spec.encoding.y.title;
    $('chart').setAttribute('aria-busy', 'false');
  }).catch(error => {
    if (revision !== chartRevision) return;
    $('chart-status').textContent = 'グラフの更新に失敗した。';
    $('chart').setAttribute('aria-busy', 'false');
    showError(error);
  });
  return drawing;
}

function load(text, name, delimiter = ',') {
  dataset = parseData(text, delimiter);
  $('mark').value = 'bar';
  options($('x'), dataset.fields);
  $('x').value = (dataset.fields.find(field => field.type === 'nominal') || dataset.fields[0]).field;
  options($('y'), [...dataset.fields.filter(field => field.type === 'quantitative'), { field: 'count', title: '件数' }]);
  $('aggregate').value = 'mean';
  updateControls();
  grid?.destroy();
  grid = new gridjs.Grid({
    columns: dataset.fields.map(field => field.title),
    data: dataset.values.map(row => dataset.fields.map(field => row[field.field])),
    search: true, sort: true, pagination: { limit: 10 }, resizable: true,
    language: { search: { placeholder: 'データを検索' }, pagination: { previous: '前へ', next: '次へ', showing: '表示', results: '件', of: '/' }, noRecordsFound: '該当データなし' }
  }).render($('table'));
  $('summary').textContent = name + ' · ' + dataset.values.length + ' 行 / ' + dataset.fields.length + ' 列';
  return draw();
}

try {
  if (!window.Papa || !window.gridjs || !window.vegaEmbed) throw new Error('必要なライブラリを読み込めなかった。');
  $('settings').onsubmit = event => event.preventDefault();
  $('settings').onchange = event => {
    if (event.target.id === 'mark' || event.target.id === 'y') updateControls();
    draw();
  };
  $('open-file').onclick = () => $('file').click();
  $('sample').onclick = () => { $('file').value = ''; try { load(sample, 'サンプル'); } catch (error) { showError(error); } };
  $('file').onchange = async () => {
    const [file] = $('file').files;
    if (!file) return;
    try {
      if (file.size > 1024 * 1024) throw new Error('1 MB以下のファイルを選択してほしい。');
      const text = await file.text();
      if ($('file').files[0] !== file) return;
      load(text, file.name, /\.tsv$/i.test(file.name) ? '\t' : ',');
    } catch (error) { showError(error); }
  };
  load(sample, 'サンプル');
} catch (error) { showError(error); }
