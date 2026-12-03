const band = new URL('./gift-middle-band.png', import.meta.url).href;
const parcels = new URL('./gift-parcels.png', import.meta.url).href;

// Coordinates refer to the full transparent artwork. The woven strip runs
// from y=205 to 493 in the 2480-pixel-wide original, with the bow below it.
export function giftBandLayout(width, height) {
  const landscape = width > height;
  const y = height * (landscape ? .40 : .45) - width * 350 / 2480;
  return {y, top: y + width * 90 / 2480, stripBottom: y + width * 493 / 2480,
    bowBottom: y + width * 984 / 2480};
}

export function giftArtwork(x, y, width, height) {
  const layout = giftBandLayout(width, height);
  const parcelWidth = .4 * Math.min(width, height);
  const parcelHeight = parcelWidth * 966 / 1062;
  return [
    {image: parcels, x: x + width - parcelWidth, y: y + height - parcelHeight,
      width: parcelWidth, height: parcelHeight},
    {image: band, x, y: y + layout.y, width, height: width * 1063 / 2480}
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
