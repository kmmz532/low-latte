// Load optional codecs only for their specific formats.
const tiff = async () => (await import('https://cdn.jsdelivr.net/npm/utif@3.1.0/+esm')).default;
export const isTiff = file => file.type === 'image/tiff' || file.type === 'image/x-tiff' || /\.tiff?$/i.test(file.name || '');
export async function decodeTiff(file, pixelLimit) {
  const UTIF = await tiff(), buffer = await file.arrayBuffer();
  const pages = UTIF.decode(buffer), page = pages[0];
  const w = page?.t256?.[0], h = page?.t257?.[0];
  if (!Number.isInteger(w) || !Number.isInteger(h) || w < 1 || h < 1 || w*h > pixelLimit)
    throw new Error('TIFFの寸法が不正、または上限を超えています');
  UTIF.decodeImage(buffer, page);
  const rgba = UTIF.toRGBA8(page);
  if (rgba.length !== w*h*4) throw new Error('TIFFの画素データが不正です');
  return createImageBitmap(new ImageData(new Uint8ClampedArray(rgba.buffer,rgba.byteOffset,rgba.byteLength),w,h));
}
export async function encodeExtra(canvas, type) {
  const {width:w,height:h}=canvas;
  if (w*h > 8_000_000) throw new Error('TIFF・GIF出力は最大800万画素です');
  const rgba=canvas.getContext('2d').getImageData(0,0,w,h).data;
  if (type==='image/tiff') {
    const UTIF=await tiff();
    return new Blob([UTIF.encodeImage(rgba,w,h)],{type});
  }
  const {GIFEncoder,quantize,applyPalette}=await import('https://cdn.jsdelivr.net/npm/gifenc@1.0.3/+esm');
  const palette=quantize(rgba,256);
  const index=applyPalette(rgba,palette);
  const gif=GIFEncoder();
  gif.writeFrame(index,w,h,{palette});
  gif.finish();
  return new Blob([gif.bytes()],{type});
}
