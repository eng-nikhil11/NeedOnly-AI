// Build a small slice of the public GloVe vectors from wink-embeddings-sg-100d@1.1.0.
// Optional. The quantized result is checked in, so the app needs no server.
const fs = require('node:fs'),
  m = require('wink-embeddings-sg-100d')
const seeds =
  'entry gate entrance admission tickets ticket admit check registration arrival arrivals visitors guests reception passes checkin attendee welcome attendees door security lunch food meal dinner meals token breakfast catering snacks coupon coupons buffet refreshments meal refreshments beverage distribution dining food cafeteria merchandise clothes hoodies shirts kit kits shirt tshirt apparel clothing garments uniform souvenir uniforms merchandise merch sizing sizes pickup tees jersey jerseys distribute verify validate canteen tees handout hospitality badges collect register issue codes'.split(
    ' ',
  )
const words = new Set([...m.words.slice(0, 12000), ...seeds])
for (let s of seeds) {
  const v = m.vectors[s]
  if (!Array.isArray(v)) continue
  let best = []
  for (let t of m.words.slice(0, 55000)) {
    const w = m.vectors[t]
    if (!Array.isArray(w)) continue
    let score = 0
    for (let j = 0; j < 100; j++) score += w[j] * v[j]
    best.push([t, score / (w[100] * v[100])])
  }
  best
    .sort((a, b) => b[1] - a[1])
    .slice(0, 90)
    .forEach(([t]) => words.add(t))
}
const packed = []
for (let t of words) {
  const v = m.vectors[t]
  if (!/^[a-z]{3,}$/.test(t) || !Array.isArray(v)) continue
  const k = 125 / Math.max(...v.slice(0, 100).map(Math.abs))
  packed.push([
    t,
    Buffer.from(Int8Array.from(v.slice(0, 100), (x) => Math.round(x * k))).toString('base64'),
  ])
}
console.log(packed.length)
fs.writeFileSync(
  'dist/vendor/vectors.js',
  "/* Quantized GloVe subset. See vendor/NOTICE.txt. */\nglobalThis.NEED_VECTORS=JSON.parse('" +
    JSON.stringify(Object.fromEntries(packed)) +
    "');",
)
