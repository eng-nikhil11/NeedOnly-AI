const { test } = require('node:test')
const assert = require('node:assert/strict')
global.Papa = require('../dist/vendor/papaparse.min.js')
const fflate = require('../dist/vendor/fflate.js')
require('../dist/vendor/vectors.js')
require('../dist/planner.js')
const { sample, plan, parseCSV, sheet, csv, interpret } = Need
const demo = 'Check guests in at the gate, serve sandwiches, and hand out event T-shirts.'
test('built-in demo uses a real word-vector classification', () => {
  const guessed = interpret(demo)
  assert.deepEqual(
    guessed.map((r) => r.k),
    ['entry', 'food', 'merch'],
  )
  assert.equal(guessed[1].exact, false)
  assert.ok(guessed[1].sim >= 0.6)
})
test('use only detected duties and avoid ambiguous parking match', () => {
  assert.deepEqual(
    interpret('Food and parking').map((r) => r.k),
    ['food'],
  )
  assert.deepEqual(
    interpret('Check-in, lunch and shirt pickup').map((r) => r.k),
    ['entry', 'food', 'merch'],
  )
  assert.throws(() => interpret('Parking'))
  assert.throws(() => interpret('entry but no lunch'))
})
test('500 x 15 x 3 comparison counts only populated CSV fields', () => {
  const p = plan(sample(), demo)
  assert.equal(p.ready.length, 3)
  assert.equal(p.base, 22500)
  assert.equal(p.count, 2002)
  assert.equal(p.ratio.toFixed(1), '91.1')
  assert.deepEqual(
    p.plans.map((x) => x.count),
    [502, 500, 1000],
  )
})
test('unique name lookup omits registration column', () => {
  const s = sample()
  s.rows.pop()
  s.rows[1][1] = 'Kiran Patel'
  const p = plan(s, 'entry').plans[0]
  assert.deepEqual(p.fields, ['name'])
  assert.ok(p.ok)
})
test('case and whitespace variants trigger repair only on matching rows', () => {
  const s = sample()
  s.rows[1][1] = ' ANANYA   sharma '
  const p = plan(s, 'entry').plans[0]
  assert.deepEqual(
    p.rows
      .filter((r) => r[1])
      .map((r) => r[1])
      .sort(),
    ['FST-1002', 'FST-1005'],
  )
  assert.equal(p.trace.filter((t) => t.state === 'repair').length, 1)
})
test('same ID and name fail a second lookup', () => {
  const s = sample()
  s.rows[1][0] = s.rows[4][0]
  assert.equal(plan(s, 'entry').ready.length, 0)
})
test('blocked tasks cannot be exported and do not inflate savings', () => {
  const s = sample()
  s.map.id = -1
  const r = plan(s, demo)
  assert.deepEqual(
    r.ready.map((p) => p.k),
    ['food'],
  )
  assert.equal(r.base, 7500)
  assert.throws(() => sheet(r.plans[0]))
})
test('duplicate tokens fail and blank shirt sizes fail', () => {
  const s = sample()
  s.rows[0][6] = s.rows[1][6]
  s.rows[1][7] = ''
  assert.equal(plan(s, demo).ready.length, 1)
})
test('unexpected values are not released', () => {
  for (const value of ['=A1', '+SUM(A2)', 'a@example.org', '9876543210', '@id', '-222', '']) {
    const s = sample()
    s.rows[1][6] = value
    assert.equal(plan(s, 'lunch').ready.length, 0)
  }
})
test('properly detect quoted CSV, Hindi names and newlines in excluded fields', () => {
  const s = parseCSV(
    'Full name,Reg ID,Notes\r\nरीमा,G-1,"Line 1\nLine,2"\r\nरीमा,G-2,Example',
    'test.csv',
  )
  const p = plan(s, 'gate').ready[0]
  assert.equal(p.ties, 2)
  assert.ok(!sheet(p).includes('Example'))
})
test('reject ragged CSV or overlapping assignments', () => {
  assert.throws(() => parseCSV('a,b\n1,2,3', 'bad.csv'))
  assert.throws(() => parseCSV('id,Id\n1,2', 'bad.csv'))
  const s = sample()
  s.map.name = s.map.id
  assert.throws(() => plan(s, demo))
})
test('round-trip synthetic download and role ZIP', () => {
  const s = sample(),
    raw = csv([s.headers, ...s.rows])
  const result = plan(parseCSV(raw, 'demo.csv'), demo)
  assert.equal(result.count, 2002)
  const zip = fflate.zipSync(
    Object.fromEntries(result.ready.map((p) => [p.k + '.csv', fflate.strToU8(sheet(p))])),
  )
  const files = fflate.unzipSync(zip)
  assert.equal(Object.keys(files).length, 3)
  for (const [name, data] of Object.entries(files)) {
    const value = fflate.strFromU8(data)
    assert.doesNotMatch(value, /PAY-|@example|00000-|2005-|Sample Block/)
    const table = Papa.parse(value, { delimiter: ',' }).data
    assert.equal(table.length, 501)
    if (name === 'food.csv') assert.deepEqual(table[0], ['Meal token'])
  }
})
test('a clean demo roster passes all checks and does not export entry IDs', () => {
  const clean = plan(sample('clean'), demo)
  assert.equal(clean.ready.length, 3)
  assert.equal(clean.count, 2000)
  assert.deepEqual(clean.plans[0].fields, ['name'])
  assert.doesNotMatch(sheet(clean.plans[0]), /FST-/)
})
test('the broken demo blocks just the two affected teams', () => {
  const broken = plan(sample('broken'), demo)
  assert.equal(broken.base, 7499)
  assert.deepEqual(
    broken.ready.map((p) => p.k),
    ['entry'],
  )
  assert.match(broken.plans[1].why, /same meal token/)
  assert.match(broken.plans[2].why, /1 row\./)
  for (const team of broken.plans.slice(1)) assert.throws(() => sheet(team))
})
test('field removal rehearsals fail without mutating any output or source mappings', () => {
  for (const scenario of ['duplicate', 'clean']) {
    const roster = sample(scenario)
    const before = JSON.stringify(roster)
    const result = plan(roster, demo)
    for (const team of result.ready) {
      const original = sheet(team)
      const trial = Need.simulateRemoval(roster, team)
      assert.equal(trial.ok, false)
      assert.equal(trial.ties, team.k === 'entry' && scenario === 'duplicate' ? 2 : 0)
      assert.equal(original, sheet(team))
    }
    assert.equal(before, JSON.stringify(roster))
  }
})
test('mega fest fixture survives CSV import and matches the ten-team totals', () => {
  const fs = require('node:fs')
  const data = Need.festival()
  const encoded = fs.readFileSync(
    require('node:path').join(__dirname, '../examples/DTU-Mega-Fest.csv'),
    'utf8',
  )
  assert.equal(encoded, csv([data.headers, ...data.rows]))
  const roster = parseCSV(encoded, 'festival.csv')
  assert.equal(roster.rows.length, 10000)
  assert.equal(roster.headers.length, 50)
  assert.ok(Object.values(roster.map).every((i) => i >= 0))
  const result = plan(roster, Need.fullBrief)
  assert.equal(result.ready.length, 10)
  assert.equal(result.base, 4590000)
  assert.equal(result.count, 139002)
  assert.equal(result.ratio.toFixed(1), '97.0')
  assert.deepEqual(Object.fromEntries(result.ready.map((p) => [p.k, p.rows.length])), {
    entry: 10000,
    food: 10000,
    merch: 10000,
    stay: 2500,
    wifi: 10000,
    shuttle: 4000,
    workshop: 5000,
    stage: 8000,
    kit: 10000,
    cert: 10000,
  })
  for (const p of result.ready) {
    assert.equal(new Set(p.indices).size, p.rows.length)
    assert.ok(
      p.rows.every((row, i) =>
        row.every(
          (value, j) =>
            value === roster.rows[p.indices[i]][roster.map[p.fields[j]]] ||
            (p.sparse && j === 1 && !value),
        ),
      ),
    )
    assert.doesNotMatch(sheet(p), /PAY-|@example|00000-|Sample Block/)
    assert.equal(Need.simulateRemoval(roster, p).ok, false)
  }
  const pack = fflate.zipSync(
    Object.fromEntries(result.ready.map((p) => [p.k + '.csv', fflate.strToU8(sheet(p))])),
  )
  const files = fflate.unzipSync(pack)
  assert.equal(Object.keys(files).length, 10)
  assert.deepEqual(Papa.parse(fflate.strFromU8(files['wifi.csv'])).data[0], [
    'Voucher ref',
    'Access tier',
  ])
})
test('empty booking pairs skip guests, partial or duplicate pairs block only the affected desk', () => {
  const s = parseCSV('Stay pass,Room code,Voucher ref,Access tier\nA,B-1,X,Day\n,,Y,Plus', 'hotel.csv')
  assert.deepEqual(
    plan(s, 'accommodation and Wi-Fi').ready.map((p) => p.rows.length),
    [1, 2],
  )
  s.rows[1][0] = 'A'
  assert.deepEqual(
    plan(s, 'accommodation and Wi-Fi').ready.map((p) => p.k),
    ['wifi'],
  )
  s.rows[1][1] = 'B-2'
  assert.equal(plan(s, 'accommodation').ready.length, 0)
})
test('contact requests are separated from duties and sensitive headers cannot be mapped', () => {
  const brief = 'Give registration everyone’s phone numbers and email addresses.'
  assert.deepEqual(Need.requestedFields(brief), ['Phone', 'Email'])
  assert.deepEqual(
    interpret(brief).map((x) => x.k),
    ['entry'],
  )
  assert.deepEqual(
    interpret('Registration person food person accomodation person WiFi').map((x) => x.k),
    ['entry', 'food', 'stay', 'wifi'],
  )
  const s = sample()
  s.map.id = 2
  assert.throws(() => plan(s, 'registration'), /unmapped/)
})
test('the larger challenge scenarios recompute the correct teams', () => {
  assert.deepEqual(
    plan(Need.festival('broken'), Need.fullBrief)
      .plans.filter((x) => !x.ok)
      .map((x) => x.k),
    ['food', 'merch'],
  )
  assert.deepEqual(plan(Need.festival('clean'), 'registration').ready[0].fields, ['name'])
})

test('Name requests require a purpose and explicit team approval', () => {
  for (const text of [
    'add names',
    'share phone and verify name',
    'do not check name',
    'verify name for marketing',
    'नाम और फोन चेक करो',
  ]) {
    assert.equal(Need.analysePurpose('food', text).ok, false, text)
  }
  for (const text of [
    'Verify full names for food tokens',
    'token se naam match karo',
    'टोकन से नाम का मिलान करो',
    'Check identity',
  ]) {
    assert.ok(Need.analysePurpose('food', text).ok, text)
  }
  const s = sample(),
    text = 'Check the guest name'
  for (const approval of [{ text }, { approved: true, text: 'add names' }]) {
    assert.deepEqual(plan(s, 'food', { food: approval }).plans[0].fields, ['token'])
  }
})
test('Named tokens stay paired through sorting and CSV export, blank tokens are omitted', () => {
  const s = sample(),
    decision = { approved: true, text: 'Verify names against meal tokens' }
  s.rows[0][s.map.token] = ''
  const p = plan(s, 'food', { food: decision }).plans[0]
  assert.ok(p.ok, p.why)
  assert.equal(p.rows.length, s.rows.length - 1)
  assert.deepEqual(p.fields, ['token', 'name'])
  p.rows.forEach((row, i) =>
    assert.deepEqual(
      row,
      [s.map.token, s.map.name].map((j) => s.rows[p.indices[i]][j]),
    ),
  )
  assert.ok(!Need.simulateRemoval(s, p).ok)
  assert.equal(Papa.parse(sheet(p)).data[0].length, 2)
  s.rows[1][s.map.token] = s.rows[2][s.map.token]
  assert.equal(plan(s, 'food', { food: decision }).plans[0].ok, false)
})
test('Approval applies per team, honours booking filters and expires on rerun', () => {
  const s = Need.festival(),
    decision = { approved: true, text: 'Match names against badges' }
  const base = plan(s, Need.fullBrief)
  const scoped = plan(s, Need.fullBrief, { food: decision })
  assert.equal(scoped.count - base.count, 10000)
  for (const p of base.ready) {
    if (p.fields.includes('name')) continue
    const named = Need.rehearse(p.k, s, { word: 'check', exact: true }, decision)
    assert.ok(named.ok, named.why)
    assert.equal(named.rows.length, p.rows.length)
    assert.deepEqual(named.indices, p.indices)
  }
  assert.equal(plan(s, Need.fullBrief).count, base.count)
})

test('photo permission is a filter only, missing or conflicting headers block the sheet', () => {
  const s = Need.festival()
  const get = () => Need.customPlan(s, 'Photography', 'Find consenting guests')
  const p = get()
  assert.equal(p.count, 6666)
  assert.equal(p.rows.length, 6666)
  assert.deepEqual(p.fields, ['id'])
  assert.ok(p.indices.every((i, j) => s.rows[i][48] === 'Yes' && s.rows[i][0] === p.rows[j][0]))
  assert.equal(Papa.parse(sheet(p)).data[0].length, 1)
  s.rows[1][48] = 'uncertain'
  s.rows[2][48] = ''
  assert.equal(get().count, 6664)
  s.headers.push('Photography consent')
  assert.equal(get().ok, false)
  s.headers.pop()
  s.headers[48] = 'Newsletter'
  assert.equal(get().ok, false)
})
test('custom teams reject invalid inputs and ambiguous tasks', () => {
  const s = Need.festival()
  for (const [name, task] of [
    ['<img>', 'match language'],
    ['Test', 'Find phone numbers'],
    ['Camera', 'Find guests who declined'],
    ['Test', 'badge colour and language'],
  ]) {
    assert.equal(Need.customPlan(s, name, task).ok, false)
  }
  s.rows[1][0] = s.rows[0][0]
  assert.equal(Need.customPlan(s, 'Photo', 'Photo consent').ok, false)
})
test('department lookup projections and privacy negotiation', () => {
  const s = Need.festival()
  for (const task of [
    'badge colour',
    'language',
    'pass type',
    'volunteer group',
    'team code',
    'event track',
  ]) {
    const p = Need.customPlan(s, 'Support', task)
    assert.ok(p.ok, p.why)
    assert.deepEqual(
      p.rows[0],
      p.cols.map((i) => s.rows[0][i]),
    )
    assert.equal(Papa.parse(sheet(p)).data[0].length, 2)
  }
  const n = Need.negotiate('Need name, mobile and email for meals', ['token'])
  assert.deepEqual(n.denied, ['Phone', 'Email'])
  assert.ok(n.ask)
  assert.deepEqual(n.required, ['Meal token'])
})
test('simulation counts nonblank extra cells without mutating exports', () => {
  const s = Need.festival(),
    p = Need.customPlan(s, 'Photography', 'Check photo consent')
  const original = sheet(p)
  assert.equal(Need.exposure(s, p, [0, 2, 2, 3]).extra, 13332)
  assert.equal(Need.exposure(s, p, [], true).total, 459000)
  assert.equal(sheet(p), original)
})
test('separate withdrawal fields require review and ID is not confused with team code', () => {
  const s = Need.festival()
  s.headers.push('Photo opt-out')
  assert.equal(Need.customPlan(s, 'Photography', 'Photo consent').ok, false)
  assert.ok(Need.customPlan(s, 'Help desk', 'Match each registration ID to a preferred language').ok)
})
