// The transparent corner crops come from the supplied campaign originals.
// Size them against the short edge so landscape signs keep room for the text.
const ribbon = new URL('./gift-ribbon.png', import.meta.url).href;
const banner = new URL('./gift-tips-banner.png', import.meta.url).href;
const parcels = new URL('./gift-parcels.png', import.meta.url).href;

export function giftCorners(x, y, width, height, mode) {
  const unit = Math.min(width, height) / 945;
  const bannerWidth = 540 * unit;
  const bannerHeight = 600 * unit;
  const bowSize = 345 * unit;
  const priceSign = mode === 'standard' || mode === 'ad';
  const parcelWidth = (priceSign ? 325 : 600) * unit;
  const parcelHeight = parcelWidth * 966 / 1062;
  return [
    {image: ribbon, x, y, width: bowSize, height: bowSize},
    {image: banner, x: x + width - bannerWidth, y, width: bannerWidth, height: bannerHeight},
    {image: parcels, x: x + width - parcelWidth, y: y + height - parcelHeight,
      width: parcelWidth, height: parcelHeight}
  ];
}

export function imageSVG({image, x, y, width, height}) {
  return `<image href="${image}" x="${x}" y="${y}" width="${width}" height="${height}"/>`;
}

export async function drawPDFImage(doc, page, shape, pointsPerMM, cache) {
  if (!cache.has(shape.image)) {
    const response = await fetch(shape.image);
    if (!response.ok) throw Error('Kampanjbilden kunde inte hämtas.');
    cache.set(shape.image, await doc.embedPng(await response.arrayBuffer()));
  }
  page.drawImage(cache.get(shape.image), {
    x: shape.x * pointsPerMM, y: page.getHeight() - (shape.y + shape.height) * pointsPerMM,
    width: shape.width * pointsPerMM, height: shape.height * pointsPerMM
  });
}
