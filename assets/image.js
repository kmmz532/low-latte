const supported = new Set(['image/jpeg', 'image/png', 'image/webp']);
const inputs = new Set([...supported, 'image/bmp', 'image/x-ms-bmp', 'image/gif', 'image/x-icon', 'image/vnd.microsoft.icon', 'image/avif', 'image/apng']);
const extensions = /\.(?:jpe?g|jfif|png|webp|bmp|gif|ico|avif|apng)$/i;
export const limits = { count: 50, fileBytes: 20_000_000, totalBytes: 100_000_000, pixels: 40_000_000 };
export const accepts = file => (inputs.has(file.type) || ((!file.type || file.type === 'application/octet-stream') && extensions.test(file.name))) && file.size > 0 && file.size <= limits.fileBytes;
export function settingsValid({format, edge, target, quality}) {
  return supported.has(format) && Number.isInteger(edge) && edge >= 1 && edge <= 8192 &&
    Number.isInteger(target) && target >= 0 && target <= 20000 &&
    Number.isFinite(quality) && quality >= .1 && quality <= 1;
}
function encode(canvas, type, quality) {
  return new Promise((resolve, reject) => canvas.toBlob(blob => {
    if (!blob || !blob.size || blob.type !== type) reject(new Error('指定形式で出力できません'));
    else resolve(blob);
  }, type, quality));
}
export async function processImage(file, options, signal) {
  if (!accepts(file) || !settingsValid(options)) throw new Error('画像または加工設定が不正です');
  signal?.throwIfAborted();
  const image = await createImageBitmap(file, {imageOrientation: 'from-image'}).catch(() => { throw new Error('このブラウザでは画像を読み込めません（未対応形式または破損）'); });
  const canvas = document.createElement('canvas');
  try {
    if (!image.width || !image.height || image.width * image.height > limits.pixels)
      throw new Error('画像の解像度が大きすぎます（最大4000万画素）');
    const {format, edge, target, quality, shrink} = options;
    const cap = target * 1000;
    const scale = Math.min(1, edge / Math.max(image.width, image.height));
    let width = Math.max(1, Math.round(image.width * scale));
    let height = Math.max(1, Math.round(image.height * scale));
    const context = canvas.getContext('2d');
    if (!context) throw new Error('Canvasを利用できません');
    const render = () => {
      signal?.throwIfAborted();
      canvas.width = width; canvas.height = height;
      context.imageSmoothingQuality = 'high';
      if (format === 'image/jpeg') { context.fillStyle = '#fff'; context.fillRect(0, 0, width, height); }
      context.drawImage(image, 0, 0, width, height);
    };
    const make = async q => {
      signal?.throwIfAborted();
      const blob = await encode(canvas, format, q);
      signal?.throwIfAborted();
      return blob;
    };
    const fits = blob => !cap || blob.size <= cap;
    for (let pass = 0; pass < 10; pass++) {
      render();
      let blob = await make(quality);
      if (fits(blob)) return {blob, width, height};
      if (format !== 'image/png' && quality > .1) {
        let low = .1, high = quality;
        let best = await make(low);
        if (fits(best)) {
          for (let step = 0; step < 7; step++) {
            const q = (low + high) / 2;
            const trial = await make(q);
            if (fits(trial)) { best = trial; low = q; } else high = q;
          }
          return {blob: best, width, height};
        }
        blob = best;
      }
      if (!shrink || (width === 1 && height === 1)) break;
      const factor = Math.max(.25, Math.min(.75, Math.sqrt(cap / blob.size) * .9));
      width = Math.max(1, Math.floor(width * factor));
      height = Math.max(1, Math.floor(height * factor));
    }
    throw new Error('指定容量に収まりません。容量上限・解像度の設定を見直してください');
  } finally {
    image.close(); canvas.width = canvas.height = 1;
  }
}
export function outputName(name, format, used) {
  const stem = name.replace(/\.[^.]*$/, '').replace(/[\\/:*?"<>|\u0000-\u001f]/g, '_').replace(/^[. ]+|[. ]+$/g, '').slice(0, 120) || 'image';
  const ext = {'image/jpeg':'jpg','image/png':'png','image/webp':'webp'}[format];
  let result = stem + '.' + ext, suffix = 2;
  while (used.has(result.toLowerCase())) result = stem + '-' + suffix++ + '.' + ext;
  used.add(result.toLowerCase());
  return result;
}
