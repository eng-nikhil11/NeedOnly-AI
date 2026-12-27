/* NeedOnly's browser agent. Pure functions, no persistence or external services. */
;(function (root) {
  'use strict'
  const ROLE = {
    entry: {
      name: 'Entry desk',
      icon: 'ticket-check',
      intent: 'Find each guest by name and resolve ties using the ID on their pass.',
      terms: 'entry admission tickets checkin arrivals passes gate ticket entrance reception',
      direct:
        'entry admission entrance checkin admit ticket tickets gate gates registrations registration reception arrivals ticketing arrival welcome verify passes badges door',
    },
    food: {
      name: 'Food counter',
      icon: 'utensils',
      intent: 'Find one valid meal token per guest for a single meal service.',
      terms: 'food lunch catering meal snacks breakfast buffet dining dinner meals refreshments',
      direct:
        'meal meals food dinner lunch breakfast canteen snacks pizza catering refreshment refreshments buffet khana khaana canteen dining',
    },
    merch: {
      name: 'Merchandise',
      icon: 'shirt',
      intent: 'Look up a registration ID and hand out the correct shirt size.',
      terms: 'shirts shirt tshirt apparel clothing merchandise jerseys hoodies garments uniform',
      direct:
        'merch merchandise shirts shirt tshirts tshirt tees hoodies hoodie apparel jersey jerseys clothing garments uniforms uniform',
    },
  }
  const FIELDS = {
    name: {
      title: 'Full name',
      aliases: [
        'fullname',
        'name',
        'guestname',
        'studentname',
        'participantname',
        'attendeename',
        'registrantname',
      ],
    },
    id: {
      title: 'Registration ID',
      aliases: [
        'registrationid',
        'regid',
        'attendeeid',
        'ticketid',
        'registrationcode',
        'registrationnumber',
        'registrationno',
        'passid',
        'participantid',
        'ticketnumber',
        'eventidcode',
      ],
    },
    token: {
      title: 'Meal token',
      aliases: [
        'mealtoken',
        'foodtoken',
        'mealcode',
        'foodcode',
        'mealcoupon',
        'mealid',
        'lunchcode',
        'foodcoupon',
        'lunchtoken',
      ],
    },
    size: {
      title: 'T-shirt size',
      aliases: ['tshirtsize', 'shirtsize', 'merchsize', 'teesize', 'tsize', 'jerseysize'],
    },
  }
  const normal = (s) =>
    String(s ?? '')
      .normalize('NFKC')
      .trim()
      .toLowerCase()
      .replace(/\s+/gu, ' ')
  ROLE.entry.name = 'Registration'
  ROLE.entry.direct += ' attendance register enrolment enrollment reception'
  const desks = [
    [
      'stay',
      'Accommodation',
      'bed-double',
      'accommodation accomodation accommodations lodging hostel housing rooms room hotel dorm stay',
      'Stay pass',
      'Room code',
      'Match a stay pass to a room code for overnight guests.',
    ],
    [
      'wifi',
      'Wi-Fi',
      'wifi',
      'wifi wireless internet connectivity network vouchers',
      'Voucher ref',
      'Access tier',
      'Look up the access tier on a voucher reference. No passwords are issued here.',
    ],
    [
      'shuttle',
      'Transport',
      'bus',
      'bus buses shuttle shuttles transport transit transportation cab pickupzone',
      'Boarding pass',
      'Bus route',
      'Use a boarding pass to direct a rider to their shuttle route.',
    ],
    [
      'workshop',
      'Workshops',
      'graduation-cap',
      'workshop workshops training seminar seminars sessions session masterclass',
      'Workshop pass',
      'Session code',
      'Match a workshop pass to the booked session.',
    ],
    [
      'stage',
      'Seating',
      'armchair',
      'seating seats seat concert auditorium stage',
      'Seat pass',
      'Seat number',
      'Find the assigned seat for a concert pass.',
    ],
    [
      'kit',
      'Welcome kits',
      'package',
      'kits kit goodies swag hampers hamper',
      'Kit token',
      'Kit type',
      'Check a collection token and hand out the correct kit.',
    ],
    [
      'cert',
      'Certificates',
      'badge-check',
      'certificate certificates certification diploma',
      'Certificate ref',
      'Full name',
      'Match a certificate reference to the name to print.',
    ],
  ]
  for (const [k, name, icon, direct, lookup, value, intent] of desks) {
    const fields = [k + 'Key', k === 'cert' ? 'name' : k + 'Value']
    ROLE[k] = { name, icon, direct, terms: direct, intent, fields }
    for (const [i, title] of [lookup, value].entries()) {
      const f = fields[i]
      if (!FIELDS[f]) FIELDS[f] = { title, aliases: [title.toLowerCase().replace(/ /g, '')] }
    }
  }
  const fullBrief =
    'Register guests, serve sandwiches, arrange accommodation, Wi-Fi, T-shirts, transport, workshops, seating, kits and certificates.'
  // Keep one ambiguous pair in the entire 10,000-person demo. Each subsequent group adds a distinct middle initial.
  function festival(scenario = 'duplicate') {
    const base = sample(scenario)
    const headers = [
      ...base.headers,
      ...desks.flatMap((d) => (d[0] === 'cert' ? [d[4]] : d.slice(4, 6))),
      'City',
      'State',
      'Country',
      'Postal code',
      'College',
      'Degree',
      'Study year',
      'Graduation year',
      'Society',
      'Team code',
      'Event track',
      'Pass type',
      'Registration date',
      'Payment mode',
      'Fee paid',
      'Discount code',
      'Receipt no',
      'Volunteer group',
      'Badge colour',
      'Language',
      'Photo consent',
      'Newsletter',
    ]
    const middle = 'A B C D E F G H I J K L M N O P Q R S'.split(' ')
    const cities = [
      ['Delhi', 'Delhi'],
      ['Jaipur', 'Rajasthan'],
      ['Noida', 'UP'],
      ['Pune', 'Maharashtra'],
      ['Surat', 'Gujarat'],
    ]
    const rows = Array.from({ length: 10000 }, (_, i) => {
      const j = i % 500,
        b = Math.floor(i / 500),
        r = base.rows[j].slice(),
        id = 10001 + i
      if (b) r[1] = (j === 4 ? 'Meera Das' : r[1]).replace(' ', ' ' + middle[b - 1] + '. ')
      const code = (prefix, m) => prefix + '-' + (10000 + ((i * m + 37) % 10000))
      const stay = i % 4 === 0,
        bus = i % 5 < 2,
        w = i % 2 === 0,
        concert = i % 5 !== 0
      r[0] = 'FST-' + id
      r[2] = '00000-' + id
      r[3] = 'guest' + id + '@example.invalid'
      r[4] = 'STU' + id
      r[6] = code('M', 107)
      r[8] = 'PAY-' + id
      r[9] = 'Sample Block ' + ((i % 87) + 1)
      r[10] = '200' + (i % 7) + '-04-01'
      r[11] = 'Demo ' + id
      r[12] = stay ? 'Overnight' : 'Day visitor'
      r[13] = 9 + (i % 9) + ':00'
      if (scenario === 'broken' && i === 1) r[6] = 'M-10037'
      if (scenario === 'broken' && b && j === 2) r[7] = 'M'
      return [
        ...r,
        stay ? code('H', 137) : '',
        stay ? 'Block-' + String.fromCharCode(65 + (i % 7)) + '-' + (101 + Math.floor(i / 14)) : '',
        code('V', 213),
        ['Day', 'Weekend', 'Campus'][i % 3],
        bus ? code('B', 307) : '',
        bus ? 'Line-' + ((i % 9) + 1) : '',
        w ? code('W', 331) : '',
        w ? 'LAB-' + (1 + (i % 11)) : '',
        concert ? code('T', 417) : '',
        concert ? 'S-' + id : '',
        code('K', 453),
        ['Basic', 'Plus', 'Speaker', 'Student'][i % 4],
        code('C', 503),
        ...cities[i % 5],
        'India',
        String(110000 + (i % 80)),
        'Demo Institute ' + (1 + (i % 54)),
        'BTech',
        1 + (i % 4),
        2030 - (i % 4),
        ['Music', 'Robotics', 'Art', 'Sports'][i % 4],
        'G-' + Math.floor(i / 5),
        ['AI', 'Design', 'Games'][i % 3],
        i % 7 ? 'Standard' : 'Guest',
        '2026-12-' + String(1 + (i % 20)).padStart(2, '0'),
        i % 2 ? 'Card' : 'UPI',
        250 + (i % 3) * 50,
        'D-' + (i % 8),
        'R-' + id,
        'Group ' + (i % 6),
        ['Mint', 'Blue', 'Red'][i % 3],
        i % 2 ? 'Hindi' : 'English',
        i % 3 ? 'Yes' : 'No',
        i % 4 ? 'No' : 'Yes',
      ].map(String)
    })
    return {
      headers,
      rows,
      map: match(headers),
      demo: true,
      file: scenario === 'duplicate' ? 'DTU Mega Fest.csv' : base.file,
    }
  }
  const key = (s) => normal(s).replace(/[^a-z0-9]/g, '')
  function match(headers) {
    const map = {}
    for (let f in FIELDS) {
      const found = headers
        .map((h, i) => (FIELDS[f].aliases.includes(key(h)) ? i : -1))
        .filter((i) => i >= 0)
      map[f] = found.length === 1 ? found[0] : -1
    }
    return map
  }
  function vec(word) {
    const v = root.NEED_VECTORS
    if (!v || !Object.hasOwn(v, word)) return null
    const b = atob(v[word]),
      a = Array.from(b, (c) => (c.charCodeAt(0) > 127 ? c.charCodeAt(0) - 256 : c.charCodeAt(0)))
    const norm = Math.hypot(...a) || 1
    return a.map((x) => x / norm)
  }
  function similarity(a, b) {
    return a.reduce((sum, x, i) => sum + x * b[i], 0)
  }
  const lexicon = Object.fromEntries(
    Object.entries(ROLE).map(([k, r]) => [k, r.terms.split(' ').map(vec).filter(Boolean)]),
  )
  const stop = new Set(
    'and phone phones mobile mobiles tel telephone number numbers contact contacts email emails mail postal address addresses payment payments password passwords dob birth date details information personal send give everyone share data volunteers volunteer help helping people desk desks team crew station counter hand out issue distribute distribution doing staff manage run the our for this some with one two three four five six seven eight nine ten need set handle guests handing guest please distribute assign teams on we also man lets only students work person make create sheet sheets distribution serve provide desk plus collect pickup are there event do'.split(
      ' ',
    ),
  )
  function interpret(brief) {
    const txt = normal(brief)
      .replace(/wi[ ‑-]fi/g, 'wifi')
      .replace(/welcome kits?/g, 'kits')
      .replace(/registration ids?\b/g, 'ids')
      .replace(/check[ -]in/g, 'checkin')
      .replace(/t[ -]shirt/g, 'tshirt')
    if (/\b(?:no|not|without|except|exclude|remove|skip|never|dont|don|only if|ignore)\b/.test(txt))
      throw Error(
        'List just the tasks to include. Select or type positive instructions, such as “Entry and meals”.',
      )
    const words = [...new Set(txt.match(/[a-z]+/g) || [])].filter((t) => !stop.has(t))
    const roles = {},
      proposals = []
    for (const word of words) {
      const q = vec(word)
      const scores = Object.keys(ROLE)
        .map((k) => {
          const hits = q ? lexicon[k].map((v) => similarity(v, q)).sort((a, b) => b - a) : []
          const sim = hits.length >= 3 ? (hits[0] + hits[1] + hits[2]) / 3 : 0
          return { k, sim, exact: ROLE[k].direct.split(' ').includes(word) }
        })
        .sort((a, b) => Number(b.exact) - Number(a.exact) || b.sim - a.sim)
      const best = scores[0]
      // Neighbouring concepts allow synonyms that aren't in the direct vocabulary.
      if (best.exact || (best.sim >= 0.6 && best.sim - scores[1].sim >= 0.075)) {
        if (!roles[best.k] || best.exact) roles[best.k] = { word, ...best }
      }
    }
    for (const k of Object.keys(ROLE)) if (roles[k]) proposals.push(roles[k])
    if (!proposals.length) throw Error('No supported duty found. Try entry, lunch or T-shirt pickup.')
    return proposals
  }
  function sample(scenario = 'duplicate') {
    const first =
      'Nikhil Ananya Kabir Aarav Meera Ishaan Aisha Diya Vihaan Tara Aryan Riya Arjun Kavya Advait Rohan Anika Aditya Isha Aman Lakshya Sneha Dev Noor Sara'.split(
        ' ',
      )
    const last =
      'Malhotra Sharma Verma Kapoor Das Iyer Singh Joshi Shah Saxena Jain Agarwal Saha Menon Mishra Rao Bhatia Kumar Suri Chopra'.split(
        ' ',
      )
    const headers = [
      'Registration ID',
      'Full name',
      'Phone',
      'Email',
      'College ID',
      'Department',
      'Meal token',
      'T-shirt size',
      'Payment ref',
      'Address',
      'Date of birth',
      'Emergency contact',
      'Accommodation',
      'Arrival time',
      'Notes',
    ]
    const rows = Array.from({ length: 500 }, (_, i) => {
      const n = String(1001 + i)
      const name = [1, 4].includes(i)
        ? 'Ananya Sharma'
        : first[i % 25] + ' ' + last[(Math.floor(i / 25) + (i % 25)) % 20]
      return [
        'FST-' + n,
        name,
        '00000-' + n,
        'guest' + n + '@example.invalid',
        'STU' + n,
        ['IT', 'CSE', 'EE', 'ME'][i % 4],
        'M-' + (7000 + ((i * 107) % 500)),
        ['L', 'S', 'M', 'XL', 'M', 'XXL'][i % 6],
        'PAY-' + n,
        'Sample Block ' + ((i % 9) + 1),
        '2005-04-01',
        'Demo ' + n,
        'Day visitor',
        '10 AM',
        'Test record',
      ]
    })
    let file = 'DTU Fest Registrations.csv'
    if (scenario === 'clean' || scenario === 'broken') {
      file = scenario === 'clean' ? 'Clean guest list.csv' : 'Broken roster.csv'
      rows[4][1] = 'Maya Sethi'
      if (scenario === 'broken') {
        rows[0][6] = rows[1][6]
        rows[2][7] = ''
      }
    }
    return { headers, rows, map: match(headers), file, demo: true }
  }
  function parseCSV(text, file) {
    if (!text.trim() || text.includes('\0'))
      throw Error('Choose a nonempty UTF-8 CSV with a header row.')
    const p = root.Papa.parse(text.replace(/^\uFEFF/, ''), {
      skipEmptyLines: 'greedy',
      delimitersToGuess: [',', ';', '\t'],
      preview: 15002,
    })
    if (p.errors.some((e) => e.code !== 'UndetectableDelimiter'))
      throw Error('Could not read the CSV. Check quotes and separators.')
    if (p.data.length < 2 || p.data.length > 15001)
      throw Error('The sheet needs 1–15,000 data rows and a header.')
    const [head, ...raw] = p.data,
      headers = head.map((h) => h.trim())
    if (
      headers.length > 80 ||
      headers.some((x) => !x || x.length > 80) ||
      new Set(headers.map(normal)).size !== headers.length
    )
      throw Error('Use at most 80 columns, each with a short, distinct, nonempty header.')
    if (raw.some((r) => r.length !== headers.length))
      throw Error('A row has missing or extra columns. Check your CSV.')
    return {
      headers,
      rows: raw.map((r) => r.map((c) => c.trim())),
      map: match(headers),
      file,
      demo: false,
    }
  }
  function groups(values) {
    const counts = new Map()
    for (const val of values) {
      const s = normal(val)
      counts.set(s, 1 + (counts.get(s) || 0))
    }
    return values.map((x) => counts.get(normal(x)) > 1)
  }
  // Guard against exporting contacts, free text or spreadsheet formula prefixes under a misleading header.
  function valid(field, value) {
    const s = String(value ?? '')
      .normalize('NFKC')
      .trim()
    if (!s || s.length > 80 || /^[=+@\-]|[\p{Cc}\p{Cf}]/u.test(s)) return false
    if (field === 'size')
      return /^(?:[2-6]?x{0,4}[ls]|m|small|medium|large|extra[ -]large|free size|[2-5]\d)$/i.test(s)
    if (field === 'name') return /^[\p{L}\p{M}][\p{L}\p{M}\p{Zs}.'’\-]*$/u.test(s)
    return /^[a-z0-9][a-z0-9_./-]{0,39}$/i.test(s) && !/^\d{10,}$/.test(s.replace(/[.\-_/]/g, ''))
  }
  function validate(plan, rows) {
    const errors = []
    for (const [j, f] of plan.fields.entries()) {
      let bad = 0
      rows.forEach((r) => {
        if (!(f === 'id' && plan.sparse && !r[j]) && !valid(f, r[j])) bad++
      })
      if (bad)
        errors.push(
          FIELDS[f].title +
            ' fails format checks in ' +
            bad +
            (bad === 1 ? ' row.' : ' rows.') +
            ' Check for missing or unexpected values.',
        )
    }
    return errors
  }
  function rehearse(k, source, matchInfo, decision) {
    const role = ROLE[k],
      n = source.rows.length,
      trace = []
    const step = (title, body, state = 'pass') => trace.push({ title, body, state })
    step(
      'Identify the task',
      role.intent +
        ' Matched “' +
        matchInfo.word +
        '”' +
        (matchInfo.exact
          ? ' in the task vocabulary.'
          : ' by word similarity (' +
            matchInfo.sim.toFixed(2) +
            ' cosine score). Review this suggested team.'),
    )
    let fields = role.fields || (k === 'entry' ? ['name'] : k === 'food' ? ['token'] : ['id', 'size']),
      sparse = false,
      mask = [],
      ties = 0
    const named = decision?.approved === true && analysePurpose(k, decision.text).ok
    if (named) {
      fields = [...fields, 'name']
      step(
        'Organiser approved Full name',
        'Compare the badge name against the guest record for this team only. Contact and payment details stay excluded.',
      )
    }
    const blocked = (why) => {
      step('Hold this sheet', why, 'stop')
      return { k, fields, trace, why, ok: false, rows: [], count: 0, ties }
    }
    // Closed-loop planning. A task-specific failed test can request a bounded repair.
    for (let attempt = 0; attempt < 2; attempt++) {
      const missing = fields.filter((f) => !(source.map[f] >= 0))
      if (missing.length)
        return blocked(
          'Map ' + missing.map((f) => FIELDS[f].title).join(' and ') + ' in Source columns, then retry.',
        )
      const origins = new Map()
      let rows = source.rows.map((r, i) => {
        const row = fields.map((f) => (f === 'id' && sparse && !mask[i] ? '' : r[source.map[f]]))
        origins.set(row, i)
        return row
      })
      if (named && k === 'food') {
        rows = rows.filter((r) => String(r[0] ?? '').trim())
        if (!rows.length) return blocked('No meal tokens found.')
        if (rows.length < n)
          step('Token holders only', n - rows.length + ' records without a meal token excluded.')
      }
      if (role.fields && k !== 'cert') {
        rows = rows.filter((r) => r.slice(0, role.fields.length).some(Boolean))
        if (!rows.length) return blocked('No bookings found. Check the two mapped columns.')
        if (rows.length < n)
          step(
            'Select booked guests',
            (n - rows.length).toLocaleString('en-US') +
              ' rows have both booking fields empty and stay out of this sheet.',
          )
      }
      const problems = validate({ fields, sparse }, rows)
      if (problems.length) return blocked(problems.join(' '))
      const duplicate = groups(rows.map((r) => JSON.stringify((k === 'entry' ? r : [r[0]]).map(normal))))
      const bad = duplicate.filter(Boolean).length
      if (bad) {
        if (k === 'entry' && !sparse) {
          ties = bad
          mask = duplicate
          step(
            'Test name lookup',
            bad + ' rows share a name with another guest. Name alone cannot identify these passes.',
            'retry',
          )
          step(
            'Repair ambiguous rows',
            'Add the registration ID only where a name repeats. Leave it blank everywhere else.',
            'repair',
          )
          fields = ['name', 'id']
          sparse = true
          if (source.map.id >= 0 && source.rows.some((r, i) => mask[i] && !r[source.map.id]))
            return blocked(
              'A repeated name is missing a registration ID. Correct the roster and import again.',
            )
          continue
        }
        return blocked(
          bad +
            ' rows share the same ' +
            (role.fields
              ? FIELDS[fields[0]].title.toLowerCase()
              : k === 'food'
                ? 'meal token'
                : k === 'merch'
                  ? 'registration ID'
                  : 'name and registration ID') +
            '. Correct the duplicates and import the roster again.',
        )
      }
      step(
        sparse ? 'Repeat the lookup' : 'Rehearse the task',
        rows.length +
          ' of ' +
          rows.length +
          ' rows passed. ' +
          (k === 'entry'
            ? 'Every guest has a distinct lookup.'
            : k === 'food'
              ? 'Each meal token is unique.'
              : role.fields
                ? 'Each ' + FIELDS[fields[0]].title.toLowerCase() + ' has a unique lookup.'
                : 'Each registration maps to one valid shirt size.'),
      )
      // Order each view by the key that desk actually uses. This avoids preserving
      // a common source row order across CSVs. It does not guarantee unlinkability.
      const order = new Intl.Collator('en', { numeric: true, sensitivity: 'base' })
      rows.sort(
        (a, b) =>
          (sparse ? Number(Boolean(b[1])) - Number(Boolean(a[1])) : 0) ||
          order.compare(a[0], b[0]) ||
          order.compare(a[1] || '', b[1] || ''),
      )
      const count = rows.reduce((s, r) => s + r.filter(Boolean).length, 0)
      step(
        'Check the export',
        count +
          ' populated values retained. ' +
          (source.headers.length - fields.length) +
          ' entire columns excluded. Sorted by ' +
          FIELDS[fields[0]].title.toLowerCase() +
          (sparse ? ', repeated names first.' : '.'),
      )
      return {
        k,
        named,
        indices: rows.map((r) => origins.get(r)),
        ok: true,
        fields,
        rows,
        count,
        ties,
        trace,
        why: '',
        sparse,
      }
    }
    return blocked('No acceptable projection found.')
  }
  const sensitiveHeader = (h) =>
    /phone|mobile|email|contact|password|secret|birth|payment|address|^dob$|^pin$/.test(key(h))
  function requestedFields(text) {
    text = text.replace(/\be-?mail\s+address(?:es)?\b/gi, 'email')
    return [
      ['Phone', /\b(?:phones?|mobile|telephone)\b/i],
      ['Email', /\be-?mails?\b/i],
      ['Address', /\baddress(?:es)?\b/i],
      ['Payment', /\bpayments?\b/i],
      ['Contact', /\bcontacts?\b/i],
      ['Password', /\bpasswords?\b/i],
      ['Date of birth', /\b(?:dob|date of birth)\b/i],
    ]
      .filter(([, pattern]) => pattern.test(text))
      .map(([label]) => label)
  }
  // A language signal can propose one field. Only an explicit per-team decision adds it.
  function analysePurpose(k, input) {
    const text = String(input || '')
      .normalize('NFKC')
      .toLowerCase()
      .trim()
    const deny = (reason) => ({ ok: false, reason })
    if (!Object.hasOwn(ROLE, k)) return deny('Choose a team first.')
    if (k === 'entry' || k === 'cert') return deny('Full name is already required for this task.')
    if (
      requestedFields(text).length ||
      /phonenumber|मोबाइल|फोन|पता|ईमेल|पासवर्ड|aadhaar|aadhar|bank|पैसे|contact|all fields|all columns|everything|address|mobile|password|e-?mail|phone|पूरा डेटा/.test(
        text,
      )
    )
      return deny(
        'This request includes private or unrelated data. Only Full name can be added for a name check. Other fields stay excluded.',
      )
    if (
      /\b(no|not|never|without|exclude|remove|skip|hide|avoid|don.t|nahi|nahin|mat|bina|marketing|promotion|advertising|outreach|sell|spam)\b|नहीं|बिना|मत |हटाओ/.test(
        text,
      )
    )
      return deny(
        'Keep the standard sheet. Only request names when staff need to check a guest against their pass.',
      )
    if (!/\b(names?|naam|nam|identity|identification)\b|नाम|पहचान/.test(text))
      return deny(
        'The standard fields cover the usual lookup. For identity checks, explain how staff will use the guest’s name.',
      )
    const words =
      text
        .replace(
          /\b(verification|verify|verifying|verified|validate|crosscheck)\b|सत्यापन|जांच|जाँच|मिलान|मिलाना|मिलाओ|चेक|milana|milao/g,
          ' check ',
        )
        .match(/[a-z]+/g) || []
    const anchors = ['check', 'match', 'confirm', 'compare', 'identify']
    let score = 0,
      signal = ''
    for (const word of words) {
      if (
        !/^(checks?|checking|checked|match(es|ing|ed)?|confirm(s|ed|ation|ing)?|compar(e|ed|ing|ison)|identif(y|ied|ication))$/.test(
          word,
        )
      )
        continue
      const v = vec(word)
      for (const a of anchors) {
        const ref = vec(a)
        const s = v && ref ? similarity(v, ref) : 0
        if (s > score) {
          score = s
          signal = a
        }
      }
    }
    if (score < 0.4)
      return deny(
        'A request for names alone needs a reason. Describe the check, for example “Match the name on each badge to its booking”.',
      )
    return {
      ok: true,
      signal,
      score,
      reason:
        'Staff can compare the name on a guest’s badge with the name on the same roster row. Keep the original lookup code because names can repeat.',
    }
  }
  function plan(s, brief, approvals = {}) {
    const active = Object.values(s.map).filter((i) => i >= 0)
    if (
      active.some((i) => !Number.isInteger(i) || i >= s.headers.length) ||
      new Set(active).size !== active.length
    )
      throw Error('Assign each source column to at most one field.')
    if (active.some((i) => sensitiveHeader(s.headers[i])))
      throw Error(
        'Leave contact, password, birth date and payment columns unmapped. Use an event code instead.',
      )
    const roles = interpret(brief)
    const plans = roles.map((x) => rehearse(x.k, s, x, approvals[x.k]))
    const ready = plans.filter((t) => t.ok),
      count = ready.reduce((a, b) => a + b.count, 0)
    const base = s.rows.reduce((a, r) => a + r.filter(Boolean).length, 0) * ready.length
    return { plans, ready, base, count, ratio: base ? (100 * (base - count)) / base : 0 }
  }
  function csv(rows) {
    return '\uFEFF' + root.Papa.unparse(rows, { quotes: true, escapeFormulae: true, newline: '\r\n' })
  }
  function sheet(p) {
    if (!p.ok) throw Error('Blocked sheets cannot be exported.')
    return csv([p.fields.map((f) => FIELDS[f]?.title || eventFields[f][0]), ...p.rows])
  }
  // Rerun the lookup on a copy of the mapping. The review never changes the approved fields.
  function simulateRemoval(source, p) {
    const map = { ...source.map, [p.fields.at(-1)]: -1 }
    return rehearse(
      p.k,
      { ...source, map },
      { word: 'simulation', exact: true },
      p.named ? { approved: true, text: 'Check name' } : null,
    )
  }
  const eventFields = {
    colour: [
      'Badge colour',
      'badge colour|badge color|wristband colour|wristband color',
      'colour color wristband',
    ],
    language: ['Language', 'language|preferred language', 'language languages translation interpreter'],
    track: ['Event track', 'event track|track', 'track tracks'],
    group: ['Volunteer group', 'volunteer group|volunteer squad', 'volunteer volunteers'],
    teamcode: ['Team code', 'team code|team id', 'squad'],
    passkind: ['Pass type', 'pass type|ticket type', 'tier'],
  }
  function negotiate(text, fields) {
    const privateFields = requestedFields(text)
    const more = [
      ['Phone', /फोन|मोबाइल|whatsapp|cellphone|मोबाईल/i],
      ['Email', /ईमेल|email/i],
      ['Payment', /bank|upi|card number|fees?/i],
      ['Personal ID', /aadhaar|aadhar|passport|pan card/i],
      ['Full roster', /all (fields|columns|data)|entire (sheet|roster)|everything/i],
    ]
    for (const [label, re] of more)
      if (re.test(text) && !privateFields.includes(label)) privateFields.push(label)
    return {
      required: fields.map((f) => FIELDS[f]?.title || eventFields[f]?.[0]),
      ask: !fields.includes('name') && /\bnames?\b|\bnaam\b|नाम|identity/i.test(text),
      denied: privateFields,
    }
  }
  function customPlan(s, title, task) {
    title = title.trim()
    task = task.trim()
    const trace = []
    const step = (title, body, state = 'pass') => trace.push({ title, body, state })
    const halt = (why) => {
      step('Sheet withheld', why, 'stop')
      return { ok: false, trace, why }
    }
    if (!/^[\p{L}\p{M}\d][\p{L}\p{M}\d .-]{1,30}$/u.test(title) || task.length < 4 || task.length > 320)
      return halt(
        'Enter a team name and a short task. Use letters, numbers, spaces, dots or hyphens for the name.',
      )
    const text = normal(title + ' ' + task)
    const words = normal(task).match(/[a-z]+/g) || []
    const photo = /photo|portrait|camera|photograph|फोटो|तस्वीर/.test(text)
    const consent = photo || /consent|opt[ -]?in|permission/.test(text)
    if (
      /\b(no|not|without|except|denied|refused|withdrawn|declined|negative|non|opt[ -]?out)\b|नहीं|बिना/.test(
        text,
      )
    )
      return halt('Use a positive task. This planner cannot create lists of guests who declined.')
    const fields = ['id'],
      cols = [s.map.id]
    const locate = (aliases) => s.headers.flatMap((h, i) => (aliases.includes(key(h)) ? [i] : []))
    let filter, intent
    if (consent) {
      const hits = s.headers.flatMap((h, i) => {
        const clean = normal(h).replace(/[_-]/g, ' ')
        const m = clean.match(/^([a-z]+(?: [a-z]+)?) (consent|permission|opt in|optin)$/)
        if (photo)
          return [
            'photoconsent',
            'photographyconsent',
            'photopermission',
            'photographypermission',
            'photooptin',
            'portraitconsent',
          ].includes(key(h))
            ? [i]
            : []
        return m &&
          m[1].split(' ').every((w) => new RegExp('\\b' + w + '\\b').test(text)) &&
          !sensitiveHeader(h)
          ? [i]
          : []
      })
      if (
        photo &&
        s.headers.some(
          (h) =>
            /photo|portrait|camera/.test(normal(h)) &&
            /withdraw|revoke|opt.?out|decline|denied/.test(normal(h)),
        )
      )
        return halt('Resolve the separate photo withdrawal or opt-out column before creating this list.')
      if (hits.length !== 1)
        return halt(
          'Expected one ' +
            (photo ? 'Photo consent' : 'matching consent') +
            ' column. Found ' +
            hits.length +
            '. Check the header and import again.',
        )
      filter = hits[0]
      intent = 'Only IDs with explicit consent are listed.'
      step(
        'Match consent',
        s.headers[filter] + ' filters attendance. The answer itself stays out of the file.',
      )
    } else {
      const scores = Object.entries(eventFields)
        .map(([f, [label, aliases, terms]]) => {
          const direct =
            aliases.split('|').some((a) => text.includes(a)) ||
            terms.split(' ').some((t) => words.includes(t))
          let score = direct ? 1 : 0
          if (!direct)
            for (const w of words.filter((w) => !stop.has(w) && w.length > 3)) {
              const v = vec(w)
              if (v)
                for (const a of terms.split(' ')) {
                  const ref = vec(a)
                  if (ref) score = Math.max(score, similarity(v, ref))
                }
            }
          return { f, label, aliases, score }
        })
        .sort((a, b) => b.score - a.score)
      const best = scores[0]
      if (best.score < 0.69 || best.score - scores[1].score < 0.055)
        return halt(
          'Choose one clear lookup. Try badge colour, event track, team code, language, volunteer group, pass type or a consent check.',
        )
      const matches = locate(best.aliases.split('|').map(key))
      if (matches.length !== 1)
        return halt('Expected one ' + best.label + ' column. Found ' + matches.length + '.')
      fields.push(best.f)
      cols.push(matches[0])
      intent = 'Match each registration ID to ' + best.label.toLowerCase() + '.'
      step(
        'Select a lookup',
        intent +
          (best.score < 1
            ? ' Suggested by local word similarity. Confirm the field before approval.'
            : ''),
      )
    }
    if (
      !Number.isInteger(cols[0]) ||
      cols[0] < 0 ||
      !FIELDS.id.aliases.includes(key(s.headers[cols[0]])) ||
      locate(FIELDS.id.aliases).length !== 1
    )
      return halt('Check the Registration ID column. Use one unambiguous registration ID header.')
    const selected = [],
      seen = new Set()
    for (const [i, row] of s.rows.entries()) {
      const id = normal(row[cols[0]] || '')
      if (!id || seen.has(id) || !valid('id', row[cols[0]]))
        return halt(
          'Missing, invalid or duplicate registration IDs. Resolve these before creating a list.',
        )
      seen.add(id)
      if (
        consent &&
        !['yes', 'true', '1', 'granted', 'opted in', 'हाँ'].includes(normal(row[filter] || ''))
      )
        continue
      const values = cols.map((c) => row[c])
      if (!consent && !values[1]) continue
      if (
        !consent &&
        (!/^[\p{L}\d][\p{L}\p{M}\d ._-]{0,39}$/u.test(values[1]) || /\d{7}/.test(values[1]))
      )
        return halt('Unexpected data in the lookup column. Review the roster.')
      selected.push({ i, values })
    }
    selected.sort((a, b) => (a.values[0] < b.values[0] ? -1 : a.values[0] > b.values[0] ? 1 : 0))
    if (!selected.length) return halt('No eligible records. No list can be created.')
    step(
      'Check eligibility',
      selected.length +
        ' included, ' +
        (s.rows.length - selected.length) +
        ' excluded. Registration IDs are unique.',
    )
    step(
      'Minimise fields',
      fields.length +
        ' of ' +
        s.headers.length +
        ' columns retained. No names or contact details added.',
    )
    return {
      ok: true,
      custom: true,
      title,
      intent,
      fields,
      cols,
      trace,
      indices: selected.map((x) => x.i),
      rows: selected.map((x) => x.values),
      count: selected.length * fields.length,
      ties: 0,
      sparse: false,
      why: '',
    }
  }
  function exposure(s, p, extra, full = false) {
    const baseline = p.count
    const actual = p.cols || p.fields.map((f) => s.map[f])
    const added = [...new Set(extra)].filter(
      (i) => Number.isInteger(i) && i >= 0 && i < s.headers.length && !actual.includes(i),
    )
    const total = full
      ? s.rows.reduce((n, r) => n + r.filter(Boolean).length, 0)
      : baseline + p.indices.reduce((n, i) => n + added.filter((c) => s.rows[i][c]).length, 0)
    return { baseline, total, extra: total - baseline, people: full ? s.rows.length : p.rows.length }
  }
  root.Need = {
    eventFields,
    customPlan,
    negotiate,
    exposure,
    analysePurpose,
    festival,
    fullBrief,
    requestedFields,
    sensitiveHeader,
    simulateRemoval,
    ROLE,
    FIELDS,
    sample,
    parseCSV,
    match,
    plan,
    interpret,
    rehearse,
    csv,
    sheet,
  }
})(globalThis)
