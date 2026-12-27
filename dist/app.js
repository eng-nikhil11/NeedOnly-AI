'use strict'
const $ = (id) => document.getElementById(id)
const FIELDS = Need.FIELDS,
  ROLE = { ...Need.ROLE }
const esc = (s) =>
  String(s).replace(
    /[&<>"']/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c],
  )
const icon = (k) =>
  '<svg aria-hidden="true" fill="none" stroke="currentColor" viewBox="0 0 24 24" stroke-linecap="round" stroke-linejoin="round">' +
  ICONS[k] +
  '</svg>'
document.querySelectorAll('[data-icon]').forEach((x) => (x.outerHTML = icon(x.dataset.icon)))
const num = (n) => n.toLocaleString('en-US')
const examples = [
  Need.fullBrief,
  'Give registration everyone’s phone numbers and email addresses.',
  'Arrange accommodation, Wi-Fi and shuttle transport.',
  'Check guests in at the gate, serve sandwiches, and hand out event T-shirts.',
  'Handle admission and serve refreshments.',
  'Distribute T-shirts.',
  'Run the food counter.',
]
let source = Need.festival(),
  result,
  brief = examples[0],
  noticeTimer,
  held = false
$('brief').value = brief
const btn = (action, label, ic = '', cl = '', attrs = '') =>
  '<button data-go="' +
  action +
  '" class="' +
  cl +
  '" ' +
  attrs +
  '>' +
  (ic ? icon(ic) : '') +
  label +
  '</button>'
const tile = (k) => '<span class="tile ' + k + '">' + icon(ROLE[k].icon) + '</span>'
const status = (p) =>
  p.ok
    ? '<span class="pill">' + icon('circle-check') + 'Passed</span>'
    : '<span class="pill hold">' + icon('triangle-alert') + 'Blocked</span>'
const tagIcon = { id: 'scan-line', name: 'user-round', token: 'ticket-check', size: 'shirt' }
const field = (f) => '<span class="tag">' + icon(tagIcon[f] || 'columns-2') + FIELDS[f].title + '</span>'
const flags = (txt, hold = false) =>
  '<div class="flag ' +
  (hold ? 'hold' : '') +
  '">' +
  icon(hold ? 'triangle-alert' : 'info') +
  '<span>' +
  txt +
  '</span></div>'
const tab = (k) => result.plans.find((p) => p.k === k)
const usedFields = (p) => p.fields.map(fieldTitle).join(' · ')
const dirty = () => $('brief').value !== brief
function toast(message) {
  clearTimeout(noticeTimer)
  $('toast').textContent = message
  $('toast').hidden = false
  noticeTimer = setTimeout(() => ($('toast').hidden = true), 3400)
}
function show(title, html) {
  $('inner').innerHTML =
    '<div class="spread dialogHead"><h2 id="dTitle">' +
    title +
    '</h2>' +
    btn('close', '', 'x', 'plain', 'aria-label="Close"') +
    '</div>' +
    html
  if (!$('modal').open) $('modal').showModal()
  $('dTitle').tabIndex = -1
  $('dTitle').focus({ preventScroll: true })
  $('modal').scrollTop = 0
}
function close() {
  $('modal').close()
  $('inner').replaceChildren()
}
function err(msg) {
  $('notice').hidden = !msg
  $('notice').textContent = msg || ''
}
const customTeams = new Map()
let teamNumber = 0
const fieldTitle = (f) => FIELDS[f]?.title || Need.eventFields[f][0]
function mergeCustom(base) {
  for (const p of customTeams.values()) {
    base.ready.push(p)
    base.plans.push(p)
    base.count += p.count
    base.base += source.rows.reduce((n, row) => n + row.filter(Boolean).length, 0)
  }
  base.ratio = base.base ? 100 * (1 - base.count / base.base) : 0
  return base
}
function decisions(text, fields, custom = false) {
  const d = Need.negotiate(text, fields)
  const line = (kind, label, info) =>
    '<div class="decision ' +
    kind +
    '">' +
    icon(kind === 'deny' ? 'ban' : kind === 'ask' ? 'shield-question-mark' : 'circle-check') +
    '<div><b>' +
    esc(label) +
    '</b><small>' +
    esc(info) +
    '</small></div></div>'
  return (
    '<div class="decisions">' +
    d.required
      .map((x) =>
        line(
          'keep',
          x,
          {
            'Meal token': 'Check meal eligibility without a contact list.',
            'Registration ID': 'Match the badge to the correct record.',
            Language: 'Route each guest to the appropriate interpreter.',
            'Badge colour': 'Issue the correct wristband.',
            'Full name': 'Match a registration or print a certificate.',
          }[x] || 'Keep for the selected task.',
        ),
      )
      .join('') +
    (d.ask
      ? line(
          'ask',
          'Full name',
          custom
            ? 'Excluded from custom teams. Use the badge ID for lookup.'
            : 'Needs an identity check and separate approval.',
        )
      : '') +
    d.denied
      .map((x) =>
        line(
          'deny',
          x,
          {
            Phone: 'Excluded. Volunteers can check a pass without calling the guest.',
            Email: 'Excluded. This task does not require sending messages.',
            Payment: 'Excluded. Use the issued pass instead of a payment record.',
            'Full roster': 'Excluded. Only the approved team sheet can be exported.',
          }[x] || 'Excluded. The team can perform this lookup without it.',
        ),
      )
      .join('') +
    '</div>'
  )
}
function newTeam() {
  if (stale() || simulation) return
  show(
    'Add a department',
    `
    <section class="purpose">
      <label for="newTitle">Department name</label>
      <input id="newTitle" maxlength="31" placeholder="Photography" autocomplete="off">
      <label for="newTask">What should the team do?</label>
      <textarea id="newTask" rows="2" maxlength="320" placeholder="Find guests who consented to photography."></textarea>
      <div class="row presets"><button class="small" id="photoEx">Photography</button><button class="small" id="langEx">Interpreters</button><button class="small" id="badgeEx">Wristbands</button></div>
      <small>Try a consent check or one lookup by badge colour, language, track, pass type, volunteer group or team code. Rerunning the brief resets custom teams.</small>
      <button class="primary" id="planTeam">${icon('sparkles')}Analyse task</button>
      <div id="suggestion" aria-live="polite"></div>
    </section>`,
  )
  const name = $('newTitle'),
    task = $('newTask'),
    out = $('suggestion')
  name.oninput = task.oninput = () => out.replaceChildren()
  for (const [id, title, text] of [
    ['photoEx', 'Photography', 'Identify guests who consented to photography.'],
    ['langEx', 'Interpreters', 'Find each guest’s preferred language.'],
    ['badgeEx', 'Wristbands', 'Match each registration ID to its badge colour.'],
  ])
    $(id).onclick = () => {
      name.value = title
      task.value = text
      task.oninput()
    }
  $('planTeam').onclick = () => {
    const title = name.value.trim(),
      request = task.value
    if (Object.values(ROLE).some((r) => r.name.toLowerCase() === title.toLowerCase())) {
      out.innerHTML = flags('That team already exists. Choose a different name.', true)
      return
    }
    const p = Need.customPlan(source, title, request)
    out.innerHTML = '<div class="analysisBox">' + timeline(p) + '</div>'
    if (p.ok) {
      out.insertAdjacentHTML(
        'beforeend',
        decisions(request, p.fields, true) +
          '<label class="row review"><input type="checkbox" id="teamOK">I approve ' +
          usedFields(p) +
          ' for ' +
          esc(title) +
          ' · ' +
          num(p.rows.length) +
          ' rows.</label>' +
          '<div class="dialogFoot">' +
          btn('close', 'Cancel') +
          '<button id="addToPlan" class="primary" disabled>Create sheet</button></div>',
      )
      $('teamOK').onchange = () => {
        $('addToPlan').disabled = !$('teamOK').checked
      }
      $('addToPlan').onclick = () => {
        if (!$('teamOK').checked || stale() || name.value.trim() !== title || task.value !== request)
          return
        p.k = 'team' + ++teamNumber
        p.trace.push({
          state: 'pass',
          title: 'Approved by organiser',
          body: usedFields(p) + ' for ' + title + '.',
        })
        customTeams.set(p.k, p)
        ROLE[p.k] = { name: title, icon: 'users-round', intent: p.intent }
        refreshCustom(p.k)
      }
    }
    out.scrollIntoView({ block: 'nearest' })
  }
}
function refreshCustom(k) {
  close()
  result = mergeCustom(Need.plan(source, brief, approvals))
  render()
  changeTeam(k || result.plans[0].k, true)
}
function removeTeam(k) {
  if (!customTeams.has(k) || stale()) return
  show(
    'Remove ' + ROLE[k].name + '?',
    '<p>This removes the team from this plan. It cannot recall downloaded files.</p><div class="dialogFoot">' +
      btn('close', 'Cancel') +
      btn('confirmRemove:' + k, 'Remove team', 'x', 'primary') +
      '</div>',
  )
}
function simulator() {
  if (stale() || simulation || !result.ready.length) return
  show(
    'Privacy risk simulator',
    `<section class="purpose">
    <label for="simTeam">Which team receives the file?</label>
    <select id="simTeam">${result.ready.map((p) => '<option value="' + p.k + '" ' + (active === p.k ? 'selected' : '') + '>' + ROLE[p.k].name + '</option>').join('')}</select>
    <div id="scenarioFields"></div>
    <div id="exposure" class="analysisBox" aria-live="polite"></div>
    <small>Counts populated cells, not the probability of a breach. This simulation never changes the sheet or its export.</small>
    <div class="spread"><button class="text" id="clearSim">Reset scenario</button>${btn('close', 'Done', 'check', 'primary')}</div>
  </section>`,
  )
  const box = $('scenarioFields')
  function calculate() {
    const p = tab($('simTeam').value),
      full = $('allData').checked
    const checks = [...box.querySelectorAll('[data-extra]')]
    checks.forEach((c) => (c.disabled = full))
    const r = Need.exposure(
      source,
      p,
      checks.filter((c) => c.checked).map((c) => Number(c.dataset.extra)),
      full,
    )
    const bar = (title, n, cl) =>
      '<div class="spread"><b>' +
      title +
      '</b><b>' +
      num(n) +
      '</b></div><div class="meter"><i class="' +
      cl +
      '" style="width:' +
      (100 * n) / r.total +
      '%"></i></div>'
    $('exposure').innerHTML =
      '<div class="eyebrow">Additional values shared</div><h2>+' +
      num(r.extra) +
      '</h2>' +
      bar('Current sheet', r.baseline, '') +
      bar('Scenario', r.total, r.extra ? 'extra' : '') +
      '<small>' +
      num(r.people) +
      ' people in the scenario. ' +
      (full
        ? 'All records, including any excluded guests.'
        : r.extra
          ? 'Extra fields may identify guests.'
          : 'The current plan is unchanged.') +
      '</small>'
  }
  function layout() {
    const p = tab($('simTeam').value)
    const cols = p.cols || p.fields.map((f) => source.map[f])
    box.innerHTML =
      '<p>Current fields · ' +
      usedFields(p) +
      '</p><div class="extras">' +
      source.headers
        .map((h, i) =>
          !cols.includes(i) && source.rows.some((row) => row[i])
            ? '<label><input type="checkbox" data-extra="' + i + '">' + esc(h) + '</label>'
            : '',
        )
        .join('') +
      '</div><label class="row review"><input id="allData" type="checkbox" checked>Share the entire original roster</label>'
    calculate()
  }
  box.onchange = calculate
  $('simTeam').onchange = layout
  $('clearSim').onclick = () => {
    layout()
    $('allData').checked = false
    calculate()
  }
  layout()
}
function replay() {
  const p = tab(active)
  show(
    'Agent timeline',
    '<section class="purpose"><label for="traceTeam">Inspect a team</label><select id="traceTeam">' +
      result.plans
        .map(
          (q) =>
            '<option value="' +
            q.k +
            '" ' +
            (q === p ? 'selected' : '') +
            '>' +
            ROLE[q.k].name +
            '</option>',
        )
        .join('') +
      '</select><div id="playback"></div><div class="spread"><button class="small" id="again">' +
      icon('play') +
      'Replay</button>' +
      btn('close', 'Done', 'check', 'primary') +
      '</div></section>',
  )
  $('traceTeam').onchange = $('again').onclick = () => {
    const q = tab($('traceTeam').value)
    $('playback').innerHTML =
      '<div class="spread"><small>Last run · ' +
      q.trace.length +
      ' steps</small>' +
      status(q) +
      '</div>' +
      timeline(q)
  }
  $('again').click()
}

let approvals = {}
function requirement(k) {
  if (stale() || simulation || k !== active) return
  const current = tab(k),
    team = ROLE[k].name
  const example =
    k === 'food'
      ? 'Match each meal token to the guest’s name for badge verification.'
      : 'Check the guest’s name on their badge against the ' +
        FIELDS[current.fields[0]].title.toLowerCase() +
        '.'
  const standard = current.named ? current.fields.slice(0, -1) : current.fields
  show(
    'Custom requirement',
    '<section class="purpose"><div class="row">' +
      tile(k) +
      '<b>' +
      team +
      '</b></div>' +
      '<div class="baseline">Standard sheet · ' +
      standard.map((f) => FIELDS[f].title).join(' + ') +
      '</div>' +
      (current.named
        ? flags('Full name is approved for this team. Removing it updates future exports only.') +
          '<button id="revoke" class="small">Remove full names</button>'
        : '') +
      '<label for="reason">What does this team need to check?</label>' +
      '<textarea id="reason" rows="3" maxlength="320" placeholder="' +
      esc(example) +
      '"></textarea>' +
      '<small>Describe the task without personal details. English, Hindi or Hinglish.</small>' +
      '<div class="spread"><button class="text" id="example">Use example</button>' +
      '<button class="primary small" id="analyse">' +
      icon('sparkles') +
      'Analyse privacy</button></div>' +
      '<div id="advice" aria-live="polite"></div>' +
      '<small>Approvals apply only to this run. Running the agent again resets all custom fields.</small></section>',
  )
  const input = $('reason'),
    out = $('advice')
  input.value = approvals[k]?.text || ''
  input.oninput = () => {
    out.replaceChildren()
  }
  $('example').onclick = () => {
    input.value = example
    input.oninput()
    input.focus()
  }
  function apply(decision) {
    if (stale() || tab(k) !== current) return close()
    const next = { ...approvals }
    if (decision) next[k] = decision
    else delete next[k]
    const fresh = Need.plan(source, brief, next)
    if (decision && !fresh.ready.some((q) => q.k === k && q.named)) {
      out.innerHTML = flags('Cannot add names. Check the mapping and guest records.', true)
      return
    }
    approvals = next
    result = mergeCustom(fresh)
    close()
    render()
    changeTeam(k, false)
    toast(team + (decision ? ' · Full name approved' : ' · Standard rules restored'))
  }
  if ($('revoke')) $('revoke').onclick = () => apply(null)
  $('analyse').onclick = () => {
    const text = input.value.trim()
    const d = Need.negotiate(text, standard)
    const panel = decisions(text, standard)
    if (d.denied.length) {
      out.innerHTML =
        panel +
        flags('Keep the standard fields. If you must verify names, request a badge check separately.') +
        '<div class="dialogFoot">' +
        btn('close', 'Keep current sheet') +
        (d.ask ? '<button class="primary" id="rewrite">Review safer request</button>' : '') +
        '</div>'
      if ($('rewrite'))
        $('rewrite').onclick = () => {
          input.value = example
          input.oninput()
          input.focus()
        }
      return
    }
    const a = Need.analysePurpose(k, text)
    if (!a.ok) {
      out.innerHTML = panel + flags(esc(a.reason) + ' Your current sheet is unchanged.', true)
      return
    }
    const decision = { approved: true, text }
    const proposal = Need.rehearse(k, source, { word: 'name check', exact: true }, decision)
    if (!proposal.ok) {
      out.innerHTML = flags(esc(proposal.why) + ' Your current sheet is unchanged.', true)
      return
    }
    out.innerHTML =
      panel +
      '<div class="analysisBox"><div class="row eyebrow">' +
      icon('sparkles') +
      'Local AI · Name check</div>' +
      '<h3>' +
      usedFields(proposal) +
      '</h3><p>' +
      esc(a.reason) +
      '</p>' +
      '<b>' +
      num(proposal.rows.length) +
      ' names visible to ' +
      team +
      '</b>' +
      '<p>' +
      (k === 'food' ? 'Only guests with meal tokens are included. ' : '') +
      'This links each code to a person. Phone, email and payment data stay hidden.</p></div>' +
      '<label class="row review"><input type="checkbox" id="consent">I approve sharing full names with ' +
      team +
      ' for this check.</label>' +
      '<div class="dialogFoot">' +
      btn('close', 'Cancel') +
      '<button id="applyNames" class="primary" disabled>Apply to ' +
      team +
      '</button></div>'
    $('consent').onchange = () => {
      $('applyNames').disabled = !$('consent').checked
    }
    $('applyNames').onclick = () => {
      if ($('consent').checked && input.value.trim() === text) apply(decision)
    }
  }
}
function execute(newSource = source, message = 'Rehearsal complete') {
  const text = $('brief').value
  try {
    const fresh = Need.plan(newSource, text)
    for (const key of customTeams.keys()) delete ROLE[key]
    customTeams.clear()
    approvals = {}
    brief = text
    source = newSource
    result = fresh
    err('')
    held = false
    render()
    if (message) toast(message + ' · ' + result.ready.length + ' of ' + result.plans.length + ' passed')
    return true
  } catch (e) {
    err(e.message)
    held = true
    editing()
    return false
  }
}
const scenarios = [
  {
    title: 'Two guests, one name',
    icon: 'users-round',
    note: 'Try check-in with and without the two extra IDs.',
    type: 'duplicate',
    style: 'entry',
  },
  {
    title: 'The broken roster',
    icon: 'file-x-2',
    note: 'A reused meal token and a missing shirt size block two teams.',
    type: 'broken',
    style: 'food',
  },
  {
    title: 'A clean guest list',
    icon: 'file-check-2',
    note: 'Every name is unique. See how entry can work without IDs.',
    type: 'clean',
    style: 'merch',
  },
]
let active = 'entry',
  simulation = null,
  revealed = false,
  viewName = 'home',
  filterKey = 'all',
  search = ''
const stale = () => dirty() || held
const animate = () => !window.matchMedia('(prefers-reduced-motion: reduce)').matches

function intro() {
  show(
    'Demo scenarios',
    '<p>Try a rehearsal with 10,000 fictional guests. Loading a case replaces this workspace and resets the volunteer brief.</p><div class="stack">' +
      scenarios
        .map(
          (s, i) =>
            '<button class="case" data-go="scenarioSelect:' +
            i +
            '"><span class="tile ' +
            s.style +
            '">' +
            icon(s.icon) +
            '</span><span class="push"><b>' +
            s.title +
            '</b><small>' +
            s.note +
            '</small></span>' +
            icon('chevron-right') +
            '</button>',
        )
        .join('') +
      '</div><div class="dialogFoot">' +
      btn('close', 'Cancel') +
      '</div>',
  )
}
function loadCase(i) {
  const s = Need.festival(scenarios[i].type)
  close()
  $('brief').value = examples[0]
  execute(s, '')
  page('home')
  toast(scenarios[i].title + ' · ' + result.ready.length + ' of ' + result.plans.length + ' teams ready')
}
function editing() {
  const outdated = stale(),
    all = result.ready.length === result.plans.length
  $('agentTools')
    .querySelectorAll('button')
    .forEach(
      (b) =>
        (b.disabled = outdated || !!simulation || (b.dataset.go === 'risks' && !result.ready.length)),
    )
  $('fileName').disabled = outdated || !!simulation
  document.querySelector('[data-go="teams"].text').disabled = outdated
  $('export').disabled = outdated || !result.ready.length || Boolean(simulation)
  $('live').className = outdated || !all || simulation ? 'warn' : ''
  $('live').innerHTML = outdated
    ? icon('pencil') + 'Brief changed'
    : simulation
      ? icon('flask-conical') + 'Export paused'
      : all
        ? icon('circle-check') +
          result.ready.length +
          ' of ' +
          result.plans.length +
          (result.plans.length === 1 ? ' team ready' : ' teams ready')
        : icon('triangle-alert') + (result.plans.length - result.ready.length) + ' blocked'
  for (const el of [$('plans'), $('impact')]) {
    el.inert = outdated
    el.classList.toggle('stale', outdated)
  }
  if (dirty() && !held) err('The preview shows your last run. Run the agent to apply these edits.')
}
// The flow graphic has one branch per actual team. Its labels are HTML
// controls so keyboard users can navigate from the diagram into a preview.
function flow() {
  const lanes =
    result.plans.length > 3 ? [...result.plans.slice(0, 2), { k: 'rest', ok: true }] : result.plans
  const n = lanes.length
  const coords = { 1: [90], 2: [58, 122], 3: [30, 90, 150] }[n]
  const flows = lanes
    .map((p, i) => {
      const y = coords[i],
        d = 'M150 90 H160 C193 90 172 ' + y + ' 202 ' + y + ' H235'
      return (
        '<path d="' +
        d +
        '" class="track"/><path d="' +
        d +
        '" class="pulse ' +
        (p.ok ? p.k : 'rejected') +
        '"/>'
      )
    })
    .join('')
  const inputs = Array.from({ length: 13 }, (_, i) => {
    const y = 90 + (i - 6) * 10.3
    return (
      '<path d="M-8 ' +
      y +
      ' C49 ' +
      y +
      ' 43 90 105 90" class="inputLine" opacity="' +
      (0.25 + (i % 4) * 0.13) +
      '"/><path d="M-8 ' +
      y +
      ' C49 ' +
      y +
      ' 43 90 105 90" class="spark" style="animation-delay:-' +
      (i * 0.31).toFixed(2) +
      's"/>'
    )
  }).join('')
  return (
    '<div class="flow"><div class="pipeline"><svg class="channels" viewBox="0 0 235 180" preserveAspectRatio="none" fill="none" aria-hidden="true">' +
    inputs +
    flows +
    '</svg>' +
    '<div class="core" aria-hidden="true"><svg viewBox="0 0 116 116" fill="none"><defs>' +
    '<linearGradient id="halo" x2="0.75" y2="1"><stop stop-color="#ecffbf"/><stop offset="1" stop-color="#59e7a2"/></linearGradient>' +
    '<linearGradient id="jade" x2=".9" y2="1"><stop stop-color="#116350"/><stop offset="1" stop-color="#09372d"/></linearGradient></defs>' +
    '<circle cx="58" cy="58" r="56" fill="#054b394d" stroke="#80f5ad" stroke-opacity=".36" stroke-dasharray="1.4 4.4"/>' +
    '<circle cx="58" cy="58" r="48.5" stroke="#88ffd5" stroke-opacity=".26" fill="#0c594c" fill-opacity=".6"/>' +
    '<circle cx="58" cy="58" r="41" fill="url(#jade)" stroke="#8dfec5" stroke-opacity=".61"/>' +
    '<path d="M58 28C65 33 73 36 82 37V55Q82 75 58 87Q34 75 34 55V37Q48 35 58 28Z" fill="url(#halo)" stroke="#d9ffba" stroke-width="1.4"/>' +
    '<path d="M58 31V84Q80 72 80 55V39Q68 37 58 31Z" fill="#62d69c" opacity=".5"/>' +
    '<path d="M47 56l8 8 15-16" stroke="#073d30" stroke-width="5.3" stroke-linecap="round" stroke-linejoin="round"/>' +
    '<circle cx="58" cy="10" r="2.6" fill="#b6ff9a"/><circle cx="58" cy="106" r="2.6" fill="#b6ff9a"/></svg></div></div>' +
    '<div class="branches b' +
    n +
    '">' +
    lanes
      .map((p) =>
        p.k === 'rest'
          ? '<button class="branch" data-go="teams"><span class="dotIcon merch">' +
            icon('layout-grid') +
            '</span><span class="push">More teams</span><b>+' +
            (result.plans.length - 2) +
            '</b></button>'
          : '<button class="branch" data-go="jump:' +
            p.k +
            '" title="Review ' +
            ROLE[p.k].name +
            '"><span class="dotIcon ' +
            p.k +
            '">' +
            icon(ROLE[p.k].icon) +
            '</span><span class="push">' +
            ROLE[p.k].name +
            '</span><b>' +
            (p.ok ? num(p.count) : icon('triangle-alert')) +
            '</b></button>',
      )
      .join('') +
    '</div></div>'
  )
}
function render() {
  const { base, count, ratio, ready, plans } = result
  simulation = null
  revealed = false
  active = (plans.find((p) => !p.ok) || plans[0]).k
  $('fileName').textContent = source.file
  $('fileName').title = 'Open original sheet · ' + source.file
  $('badge').hidden = !source.demo
  $('dimensions').textContent =
    num(source.rows.length) +
    (source.rows.length === 1 ? ' row · ' : ' rows · ') +
    num(source.headers.length) +
    (source.headers.length === 1 ? ' column' : ' columns')
  $('impact').innerHTML =
    '<div class="viz"><div class="big">' +
    btn('impact', 'Privacy impact ' + icon('info'), '', 'text') +
    '<div class="percent">' +
    (base ? ratio.toFixed(1) + '<span>%</span>' : '—') +
    '</div><p>' +
    (base
      ? plans.length === ready.length
        ? 'fewer values shared'
        : 'fewer values for ready teams'
      : 'No sheets ready') +
    '</p></div>' +
    flow() +
    '</div>' +
    '<div class="metrics">' +
    [
      ['Full sheets', base],
      ['Team sheets', count],
      ['Withheld', base - count],
    ]
      .map(([l, n]) => '<div><small>' + l + '</small><b>' + num(n) + '</b></div>')
      .join('') +
    '</div>'
  if (animate()) {
    const start = performance.now(),
      el = $('impact').querySelector('.percent')
    if (base)
      requestAnimationFrame(function tick(t) {
        if (!el.isConnected) return
        const fraction = Math.max(0, Math.min(1, (t - start) / 730))
        el.firstChild.nodeValue = (ratio * (1 - (1 - fraction) ** 3)).toFixed(1)
        if (fraction < 1) requestAnimationFrame(tick)
      })
  }
  $('roleCount').textContent = plans.length
  $('history').replaceChildren()
  $('access').replaceChildren()
  renderBench()
}
function deskNav() {
  return (
    '<div class="desks" role="group" aria-label="Choose team">' +
    result.plans
      .map(
        (p) =>
          '<button data-go="team:' +
          p.k +
          '" aria-pressed="' +
          (p.k === active) +
          '">' +
          tile(p.k) +
          '<span class="push"><b>' +
          ROLE[p.k].name +
          '</b><small>' +
          (p.ok
            ? p.fields.length +
              ' ' +
              (p.fields.length === 1 ? 'field' : 'fields') +
              ' · ' +
              num(p.rows.length) +
              ' rows'
            : 'Needs review') +
          '</small></span><span class="' +
          (p.ok ? 'green' : 'amber') +
          '">' +
          icon(p.ok ? 'circle-check' : 'triangle-alert') +
          '</span></button>',
      )
      .join('') +
    '</div>'
  )
}
function miniPreview(p) {
  const fieldNames = p.fields.map(fieldTitle)
  const show = source.demo || revealed,
    testing = simulation !== null
  const max = 5
  const rows = p.rows
    .slice(0, max)
    .map((r, i) => {
      const focus = p.sparse && r[1]
      const visible = r
        .map((value, index) => {
          const hidden = testing && index === r.length - 1
          if (hidden) return '<td class="removed">' + (value ? 'Removed' : '—') + '</td>'
          const v = value
            ? show
              ? esc(value)
              : '<span class="private" aria-label="Masked value">••••••</span>'
            : '<span class="muted">—</span>'
          return (
            '<td>' + (focus && index === 1 ? '<span class="exception">' + v + '</span>' : v) + '</td>'
          )
        })
        .join('')
      return (
        '<tr class="' +
        (testing && (focus || !p.sparse) ? 'testrow' : focus ? 'repairrow' : '') +
        '"><td class="seq">' +
        (i + 1) +
        '</td>' +
        visible +
        '</tr>'
      )
    })
    .join('')
  return (
    '<div class="sheetHead spread"><div class="row"><h3>' +
    ROLE[p.k].name +
    '</h3>' +
    (testing ? '<span class="pill hold">Simulation</span>' : '') +
    '</div><div class="row miniActions">' +
    (!source.demo
      ? btn(
          'reveal',
          '',
          show ? 'eye-off' : 'eye',
          'plain',
          'title="' +
            (show ? 'Mask' : 'Reveal') +
            ' values" aria-label="' +
            (show ? 'Mask' : 'Reveal') +
            ' values"',
        )
      : '') +
    (testing ? '' : btn('preview:' + p.k, 'Full sheet', 'maximize-2', 'text')) +
    '</div></div>' +
    '<div class="innerTable overflow"><table class="lookup"><thead><tr><th class="seq" scope="col">#</th>' +
    fieldNames
      .map(
        (f, i) =>
          '<th scope="col" class="' +
          (testing && i === fieldNames.length - 1 ? 'removed' : '') +
          '">' +
          f +
          '</th>',
      )
      .join('') +
    '</tr></thead><tbody>' +
    rows +
    '</tbody></table></div>' +
    '<div class="tableMeta spread"><small>' +
    Math.min(p.rows.length, max) +
    ' of ' +
    num(p.rows.length) +
    ' rows</small><small>' +
    (!show
      ? 'Values masked'
      : p.sparse
        ? 'Matching names first'
        : 'Sorted by ' + fieldNames[0].toLowerCase()) +
    '</small></div>' +
    (testing
      ? ''
      : '<div class="spread compareLine">' +
        btn('split:' + p.k, 'Compare with original', 'arrow-left-right', 'small') +
        '<small>' +
        source.headers.length +
        ' to ' +
        p.fields.length +
        ' fields</small></div>')
  )
}
function verdict(p) {
  const evaluating = !!simulation
  let headline, body, action
  if (!p.ok) {
    headline = 'Sheet withheld'
    body = p.why
    action = btn('map', 'Check columns', 'sliders-horizontal', 'small')
  } else if (evaluating) {
    headline = simulation.ties ? num(simulation.ties) + ' lookups fail' : 'Lookup blocked'
    body = simulation.ties
      ? 'These guests now look identical to the registration team. Restore their IDs to tell them apart.'
      : p.named
        ? 'The code still works, but staff can no longer compare it with the guest’s badge name.'
        : p.k === 'food'
          ? 'Without a token the food counter cannot check a guest against the list.'
          : p.k === 'merch'
            ? 'The registration ID identifies a guest but no longer tells the desk which size to issue.'
            : p.k === 'entry'
              ? 'Without a name the registration desk cannot find a guest.'
              : 'The desk needs ' +
                FIELDS[p.fields.at(-1)].title.toLowerCase() +
                ' for this lookup. Restore the field to continue.'
    action = btn('restoreTest', 'Restore sheet', 'undo-2', 'small')
  } else {
    const remaining = p.rows.length - p.ties
    const copy = {
      entry: p.sparse
        ? [
            num(p.ties) + ' matching names',
            'The agent added IDs only where names repeat.' +
              (remaining
                ? ' The other ' +
                  num(remaining) +
                  (remaining === 1 ? ' ID cell stays blank.' : ' ID cells stay blank.')
                : ''),
            'Test without IDs',
          ]
        : [
            'Every name is unique',
            'Registration volunteers can look up every guest by name alone. No registration IDs are needed.',
            'Test without names',
          ],
      food: [
        'One token per guest',
        'Every meal token is present and unique. The food counter can look up a token without seeing a guest’s name.',
        'Test without tokens',
      ],
      merch: [
        'Sizes verified',
        'Every registration ID points to one valid shirt size. Volunteers can look up a size without a guest’s name.',
        'Test without sizes',
      ],
    }[p.k] || [
      num(p.rows.length) + ' guests included',
      ROLE[p.k].intent +
        (p.rows.length < source.rows.length
          ? ' Excluded ' + num(source.rows.length - p.rows.length) + ' unbooked guests.'
          : ''),
      'Test removal',
    ]
    if (p.named) {
      copy[0] = 'Name check approved'
      copy[1] =
        num(p.rows.length) +
        ' names paired with the original records for this team. Contact details stay hidden.'
      copy[2] = 'Test without names'
    }
    headline = copy[0]
    body = copy[1]
    action = p.custom
      ? btn('removeTeam:' + p.k, 'Remove team', 'x', 'small')
      : btn('whatif:' + p.k, copy[2], 'flask-conical', 'small')
  }
  return (
    '<aside class="verdict ' +
    (!p.ok || evaluating ? 'problem' : '') +
    '"><div class="spread"><span class="row eyebrow">' +
    icon('sparkles') +
    'Task rehearsal</span>' +
    (evaluating ? '<span class="pill hold">' + icon('circle-x') + 'Failed</span>' : status(p)) +
    '</div><h3>' +
    headline +
    '</h3><p aria-live="polite">' +
    esc(body) +
    '</p><div class="row resultActions">' +
    action +
    (evaluating ? '' : btn('trace:' + p.k, 'Details', '', 'text')) +
    '</div>' +
    (!p.custom && !evaluating && !['entry', 'cert'].includes(p.k)
      ? btn(
          'purpose:' + p.k,
          p.named ? 'Manage name approval' : 'Custom requirement',
          'sliders-horizontal',
          'small purposeBtn',
        )
      : '') +
    '</aside>'
  )
}
function renderBench(focus) {
  const p = tab(active)
  $('plans').innerHTML =
    '<div class="rail">' +
    btn('rail:left', '', 'chevron-left', 'plain', 'aria-label="Previous teams"') +
    deskNav() +
    btn('rail:right', '', 'chevron-right', 'plain', 'aria-label="Next teams"') +
    '</div>' +
    '<section class="sheetPreview" aria-label="Volunteer preview">' +
    (p.ok
      ? miniPreview(p)
      : '<div class="holdPreview">' +
        icon('file-x-2') +
        '<h3>' +
        ROLE[p.k].name +
        ' blocked</h3><p>Resolve the failed check before exporting this sheet.</p>' +
        btn('import', 'Import corrected CSV', 'upload', 'small') +
        '</div>') +
    '</section>' +
    verdict(p)
  const rail = $('plans').querySelector('.desks'),
    current = rail.querySelector('[aria-pressed="true"]')
  rail.scrollLeft = Math.max(0, current.offsetLeft - (rail.clientWidth - current.offsetWidth) / 2)
  const arrows = () => {
    rail.previousElementSibling.disabled = rail.scrollLeft < 1
    rail.nextElementSibling.disabled = rail.scrollLeft + rail.clientWidth >= rail.scrollWidth - 1
  }
  rail.onscroll = arrows
  requestAnimationFrame(arrows)
  editing()
  if (focus)
    $('plans')
      .querySelector('[data-go="' + focus + '"]')
      ?.focus({ preventScroll: true })
}
function whatif(k) {
  const p = tab(k)
  if (!p?.ok || stale()) return
  simulation = Need.simulateRemoval(source, p)
  renderBench('restoreTest')
}
function changeTeam(k, jump) {
  if (stale()) return
  active = k
  simulation = null
  revealed = false
  renderBench('team:' + k)
  if (jump) $('plans').scrollIntoView({ behavior: animate() ? 'smooth' : 'instant', block: 'center' })
}
function matrixRows() {
  const selected = result.plans.filter((p) => filterKey === 'all' || filterKey === p.k)
  let rows = source.headers
    .map((h, i) => ({ h, i }))
    .filter((r) => r.h.toLowerCase().includes(search.toLowerCase().trim()))
  $('matrixBody').innerHTML =
    '<div class="card overflow"><table class="matrixTable"><thead><tr><th>Source column</th>' +
    selected
      .map((p) => '<th><span class="row">' + tile(p.k) + ROLE[p.k].name + '</span></th>')
      .join('') +
    '</tr></thead><tbody>' +
    rows
      .map(
        ({ h, i }) =>
          '<tr><td>' +
          esc(h) +
          '</td>' +
          selected
            .map((p) => {
              const f = p.fields.find((f, j) => (p.cols?.[j] ?? source.map[f]) === i)
              const partial = p.sparse && f === 'id'
              return f && p.ok
                ? '<td class="good"><span class="row">' +
                    icon(partial ? 'list-filter' : 'check') +
                    (partial
                      ? num(p.ties) + ' rows'
                      : p.rows.length < source.rows.length
                        ? num(p.rows.length) + ' rows'
                        : 'All rows') +
                    '</span></td>'
                : '<td class="none"><span class="row">' +
                    icon('eye-off') +
                    (p.ok ? 'Hidden' : 'Blocked') +
                    '</span></td>'
            })
            .join('') +
          '</tr>',
      )
      .join('') +
    '</tbody></table>' +
    (!rows.length ? '<p class="empty">No matching columns. Try a shorter search.</p>' : '') +
    '</div>'
}
function page(next, fromRun = false) {
  viewName = next
  $('workspace').hidden = next !== 'home'
  $('history').hidden = next !== 'log'
  $('access').hidden = next !== 'matrix'
  if (simulation && next !== 'home') {
    simulation = null
    revealed = false
    renderBench()
  }
  if (revealed && next !== 'home') {
    revealed = false
    renderBench()
  }
  for (const name of ['home', 'log', 'matrix']) {
    $(name).classList.toggle('current', next === name)
    if (name === next) $(name).setAttribute('aria-current', 'page')
    else $(name).removeAttribute('aria-current')
  }
  if (next !== 'home') {
    const isLog = next === 'log'
    const header =
      '<div class="spread pageHead"><div class="push"><h1>' +
      (isLog ? 'Agent log' : 'Access matrix') +
      '</h1><p>' +
      esc(source.file) +
      ' · ' +
      num(source.rows.length) +
      ' rows · ' +
      result.plans.length +
      (result.plans.length === 1 ? ' team' : ' teams') +
      '</p></div>' +
      btn('review', 'Review team sheets', 'layout-grid', 'primary') +
      '</div>' +
      (stale()
        ? flags(
            'These are your previous results. Return to the workspace to run the updated brief.',
            true,
          )
        : '')
    if (isLog) {
      $('history').innerHTML =
        header +
        '<div class="card logtop"><div class="row"><div class="tile">' +
        icon('sparkles') +
        '</div><div class="push"><small>Volunteer brief</small><p>' +
        esc(brief) +
        '</p></div></div><b class="' +
        (result.ready.length === result.plans.length ? 'green' : 'amber') +
        '">' +
        result.ready.length +
        ' of ' +
        result.plans.length +
        ' ready</b></div>' +
        '<div class="three ' +
        (fromRun ? 'playback' : '') +
        '">' +
        result.plans
          .map(
            (p) =>
              '<article class="card log"><div class="spread"><div class="row">' +
              tile(p.k) +
              '<h3>' +
              ROLE[p.k].name +
              '</h3></div>' +
              status(p) +
              '</div>' +
              timeline(p) +
              (p.ok
                ? btn('preview:' + p.k, 'View sheet', 'eye', 'small')
                : btn('map', 'Check columns', 'sliders-horizontal', 'small')) +
              '</article>',
          )
          .join('') +
        '</div><p class="note">The planner uses task vocabulary and local word vectors. Review any added departments and their eligibility checks before sharing.</p>'
    } else {
      search = ''
      filterKey = 'all'
      $('access').innerHTML =
        header +
        '<div class="spread filterbar"><div class="search">' +
        icon('search') +
        '<input id="columnSearch" type="search" placeholder="Find a column" aria-label="Find a column"></div><select aria-label="Filter by team" id="filterRoles"><option value="all">All teams</option>' +
        result.plans.map((p) => '<option value="' + p.k + '">' + ROLE[p.k].name + '</option>').join('') +
        '</select></div><div id="matrixBody"></div>'
      matrixRows()
      $('columnSearch').oninput = (e) => {
        search = e.target.value
        matrixRows()
      }
      $('filterRoles').onchange = (e) => {
        filterKey = e.target.value
        matrixRows()
      }
    }
  }
  window.scrollTo(0, 0)
  $('main').focus({ preventScroll: true })
}

function timeline(p) {
  return (
    '<div class="timeline">' +
    p.trace
      .map(
        (t, i) =>
          '<div class="event" style="--step:' +
          i +
          '"><span class="' +
          t.state +
          '">' +
          icon({ pass: 'check', stop: 'ban', retry: 'search', repair: 'sparkles' }[t.state]) +
          '</span><div><b>' +
          t.title +
          '</b><p>' +
          esc(t.body) +
          '</p></div></div>',
      )
      .join('') +
    '</div>'
  )
}
// A source row and its projection stay linked by the original index, even after sorting.
function explore(k, mode = 'split', guide = false) {
  let p = tab(k)
  if ((!p?.ok && mode !== 'source') || stale() || simulation) return
  let offset = 0,
    size = 12,
    matches = [],
    unmasked = source.demo,
    step = 0
  const options = result.ready
    .map((q) => '<option value="' + q.k + '">' + ROLE[q.k].name + '</option>')
    .join('')
  show(
    'Sheet explorer',
    '<div id="explorer"><div id="walk"></div><div class="filters"><div class="switcher">' +
      ['source', 'split', 'team']
        .map(
          (v, i) =>
            '<button data-mode="' + v + '">' + ['Original', 'Compare', 'Team sheet'][i] + '</button>',
        )
        .join('') +
      '</div><select aria-label="View as team" id="asTeam">' +
      options +
      '</select><input id="findRow" aria-label="Search rows" type="search" placeholder="Search rows">' +
      (source.demo ? '' : '<button id="unmask" class="small">Reveal values</button>') +
      '</div>' +
      '<div class="spread caption" id="explainer"></div><div id="grids"></div>' +
      '<div class="spread pager"><small id="range" aria-live="polite"></small><div class="row"><select id="size" aria-label="Rows per page"><option>12</option><option>25</option><option>50</option><option>100</option></select>' +
      '<button class="plain" id="backRow" aria-label="Previous page">' +
      icon('chevron-left') +
      '</button><label>Page <input type="number" min="1" id="pageNo"></label><small id="pages"></small><button class="plain" id="nextRow" aria-label="Next page">' +
      icon('chevron-right') +
      '</button></div></div>' +
      '<div class="spread exploreFoot"><button class="text" id="whySheet">' +
      icon('activity') +
      'Review checks</button><div class="row"><button id="play" class="small">' +
      icon('circle-play') +
      'Replay</button><button class="primary" id="oneExport">' +
      icon('download') +
      'Review export</button></div></div></div>',
  )
  const team = $('asTeam'),
    query = $('findRow')
  const original = () => mode === 'source'
  function draw(play = false) {
    const page = matches.slice(offset, offset + size)
    const ids = original() ? [] : p?.cols || (p?.fields || []).map((f) => source.map[f])
    const originalColumns = source.headers.map((_, i) => i)
    if (!original())
      originalColumns.sort(
        (a, b) => (ids.includes(a) ? ids.indexOf(a) : 100) - (ids.includes(b) ? ids.indexOf(b) : 100),
      )
    function sheet(before) {
      const cols = before ? originalColumns : p.fields.map((_, i) => i)
      const head = cols
        .map(
          (i) =>
            '<th class="' +
            (before && ids.includes(i) ? 'keep' : '') +
            '">' +
            esc(before ? source.headers[i] : fieldTitle(p.fields[i])) +
            '</th>',
        )
        .join('')
      const body = page
        .map((index, j) => {
          const src = original() ? index : p.indices[index],
            row = before ? source.rows[src] : p.rows[index]
          return (
            '<tr style="--delay:' +
            Math.min(j * 28, 360) +
            'ms"><td>' +
            num(before ? src + 1 : index + 1) +
            '</td>' +
            cols
              .map((i) => {
                const v = row[i]
                const style =
                  before && !original()
                    ? !ids.includes(i) || !p.rows[index][ids.indexOf(i)]
                      ? 'dropcell'
                      : 'keep'
                    : ''
                return '<td class="' + style + '">' + (!v ? '—' : unmasked ? esc(v) : '••••••') + '</td>'
              })
              .join('') +
            '</tr>'
          )
        })
        .join('')
      return (
        '<section class="pane ' +
        (before ? 'before' : 'after') +
        '"><div class="spread"><b>' +
        icon(before ? 'database' : ROLE[p.k].icon) +
        (before ? 'Original roster' : ROLE[p.k].name) +
        '</b><small>' +
        num(before ? source.rows.length : p.rows.length) +
        ' rows · ' +
        cols.length +
        ' ' +
        (cols.length === 1 ? 'field' : 'fields') +
        '</small></div><div class="scrollgrid" tabindex="0" aria-label="' +
        (before ? 'Source sheet' : 'Team sheet') +
        '"><table><thead><tr><th>#</th>' +
        head +
        '</tr></thead><tbody>' +
        body +
        '</tbody></table>' +
        (!page.length ? '<p class="empty">No matching rows</p>' : '') +
        '</div></section>'
      )
    }
    const grid = $('grids')
    grid.className = mode + (play ? ' playing' : '')
    grid.innerHTML = (mode === 'team' ? '' : sheet(true)) + (original() ? '' : sheet(false))
    const boxes = grid.querySelectorAll('.scrollgrid')
    if (boxes.length === 2)
      boxes.forEach(
        (el, i) =>
          (el.onscroll = () => {
            if (boxes[1 - i].scrollTop !== el.scrollTop) boxes[1 - i].scrollTop = el.scrollTop
          }),
      )
    $('explainer').innerHTML =
      '<span>' +
      (original()
        ? 'Organiser view · Scroll sideways for all columns.'
        : mode === 'split'
          ? 'Hover or tap a row to match the guest on both sides. Use ↑ or ↓ inside a table.'
          : ROLE[p.k].intent) +
      '</span><b>' +
      (original()
        ? num(source.rows.length * source.headers.length) + ' cells'
        : num(p.count) + ' values kept') +
      '</b>'
    if (original() && source.demo)
      $('explainer').insertAdjacentHTML(
        'beforeend',
        btn('saveDemo', 'Download demo CSV', 'download', 'text'),
      )
    $('range').textContent = matches.length
      ? num(offset + 1) +
        '–' +
        num(Math.min(offset + size, matches.length)) +
        ' of ' +
        num(matches.length)
      : '0 results'
    $('pageNo').value = 1 + Math.floor(offset / size)
    $('pageNo').max = Math.max(1, Math.ceil(matches.length / size))
    $('pages').textContent = 'of ' + num(Number($('pageNo').max))
    $('backRow').disabled = offset === 0
    $('nextRow').disabled = offset + size >= matches.length
    if ($('unmask')) $('unmask').textContent = unmasked ? 'Mask values' : 'Reveal values'
    for (const b of document.querySelectorAll('[data-mode]'))
      b.setAttribute('aria-pressed', b.dataset.mode === mode)
    team.value = p?.k || ''
    team.disabled = original()
    for (const b of document.querySelectorAll('[data-mode]'))
      b.disabled = !p && b.dataset.mode !== 'source'
    $('oneExport').hidden = original() || guide
    $('whySheet').hidden = original() || guide
    $('play').hidden = original() || guide
    document.querySelector('.exploreFoot').hidden = original() || guide
    $('oneExport').disabled = original()
    $('whySheet').disabled = original()
    $('play').disabled = original()
    query.disabled = !unmasked
    query.placeholder = !unmasked
      ? 'Values masked'
      : original()
        ? 'Search original rows'
        : 'Search team rows'
  }
  function filter(play = false) {
    const q = query.value.trim().toLowerCase(),
      rows = original() ? source.rows : p.rows
    matches = []
    rows.forEach((row, i) => {
      if (!q || row.some((v) => v.toLowerCase().includes(q))) matches.push(i)
    })
    offset = 0
    draw(play)
  }
  function change(v) {
    mode = v
    query.value = ''
    unmasked = source.demo
    filter(true)
  }
  function endGuide() {
    if (!guide) return
    guide = false
    $('walk').replaceChildren()
    draw()
  }
  for (const b of document.querySelectorAll('[data-mode]'))
    b.onclick = () => {
      endGuide()
      change(b.dataset.mode)
    }
  team.onchange = () => {
    endGuide()
    p = tab(team.value)
    change(mode)
  }
  query.oninput = () => filter()
  $('size').onchange = (e) => {
    size = Number(e.target.value)
    offset = 0
    draw()
  }
  $('pageNo').onchange = (e) => {
    offset = (Math.min(Number(e.target.max), Math.max(1, Math.floor(Number(e.target.value)))) - 1) * size
    draw()
  }
  $('backRow').onclick = () => {
    offset -= size
    draw()
  }
  $('nextRow').onclick = () => {
    offset += size
    draw()
  }
  $('oneExport').onclick = () => approve(p.k)
  $('whySheet').onclick = () => trace(p.k)
  if ($('unmask'))
    $('unmask').onclick = () => {
      unmasked = !unmasked
      query.value = ''
      filter()
    }
  $('play').onclick = () => {
    endGuide()
    mode = 'split'
    draw(true)
  }
  const steps = [
    [
      'source',
      'entry',
      'One roster, ten jobs',
      'Look at the contact and payment fields. Does the food counter need them?',
      'Minimise for food',
    ],
    [
      'split',
      'food',
      'One token per guest',
      'The food counter gets just the meal token. The original roster stays on your device.',
      'Check registration',
    ],
    [
      'split',
      'entry',
      'Two guests, one name',
      'Compare the first rows. Registration IDs appear only where names match.',
      'See accommodation',
    ],
    [
      'team',
      'stay',
      'Only booked guests',
      'Only guests with a stay pass and room code reach this sheet. Review the fields before downloading.',
      'Review all teams',
    ],
  ]
  function advance() {
    if (step === steps.length) {
      approve()
      return
    }
    const [v, key, title, body, action] = steps[step++]
    p = tab(key)
    $('walk').innerHTML =
      '<div class="guide"><span>' +
      step +
      ' / 4</span><div class="push"><b>' +
      title +
      '</b><p>' +
      body +
      '</p></div><button class="small" id="finish">Exit tour</button><button class="primary" id="advance">' +
      action +
      '</button></div>'
    $('advance').onclick = advance
    $('finish').onclick = endGuide
    change(v)
  }
  if (guide) advance()
  else filter(true)
}
function tour() {
  if (
    !source.demo ||
    source.file !== 'DTU Mega Fest.csv' ||
    stale() ||
    result.ready.length !== 10 ||
    result.plans.some((p) => p.named || p.custom) ||
    !tab('entry')?.sparse ||
    simulation
  ) {
    show(
      'Start guided demo?',
      '<p>This replaces the current workspace with 10,000 fictional guests and the default brief.</p><div class="dialogFoot">' +
        btn('close', 'Cancel') +
        btn('newTour', 'Load demo', 'circle-play', 'primary') +
        '</div>',
    )
  } else explore('entry', 'source', true)
}
function teams() {
  show(
    'View as a team',
    '<p>Choose a desk to inspect its sheet and the checks behind it.</p><div class="teamGrid">' +
      result.plans
        .map(
          (p) =>
            '<button class="case" data-go="pickTeam:' +
            p.k +
            '">' +
            tile(p.k) +
            '<span class="push"><b>' +
            ROLE[p.k].name +
            '</b><small>' +
            (p.ok
              ? num(p.rows.length) +
                ' rows · ' +
                p.fields.length +
                (p.fields.length === 1 ? ' field' : ' fields')
              : 'Blocked') +
            '</small></span>' +
            icon('chevron-right') +
            '</button>',
        )
        .join('') +
      '</div>',
  )
}
function preview(k) {
  explore(k, 'team')
}
function trace(k) {
  let p = tab(k)
  show(
    ROLE[k].name + ' rehearsal',
    timeline(p) +
      '<div id="trial"></div><div class="dialogFoot">' +
      (p.custom
        ? btn('preview:' + k, 'View sheet', 'eye', 'primary')
        : p.ok
          ? btn(
              'trial:' + k,
              'Test without ' + FIELDS[p.fields.at(-1)].title,
              'flask-conical',
              '',
              'id="try"',
            ) + btn('preview:' + k, 'View sheet', 'eye', 'primary')
          : btn('map', 'Review columns', 'sliders-horizontal')) +
      '</div>',
  )
}
function trial(k) {
  const p = tab(k),
    f = p.fields.at(-1)
  const without = Need.simulateRemoval(source, p)
  $('trial').innerHTML = flags(
    '<b>What if we remove ' +
      FIELDS[f].title +
      '?</b><br>' +
      (without.ok
        ? 'The lookup still works.'
        : p.named
          ? 'The approved badge check requires the guest’s name.'
          : k === 'entry' && without.ties
            ? num(without.ties) +
              ' guests become ambiguous. Without a second identifier the desk cannot tell them apart.'
            : k === 'merch'
              ? 'Volunteers cannot determine which shirt to issue.'
              : 'There is no valid lookup for this desk.') +
      ' The saved plan is unchanged.',
    !without.ok,
  )
  $('try').disabled = true
}
function mapping(s) {
  show(
    'Source columns',
    '<p>Confirm which columns hold the supported fields. Only mapped fields can appear in a team sheet. Use event codes, never personal IDs or contact details.</p><div class="stack">' +
      Object.entries(FIELDS)
        .map(
          ([f, info]) =>
            '<label class="mapping">' +
            info.title +
            '<select id="map-' +
            f +
            '"><option value="-1">Not mapped</option>' +
            s.headers
              .map(
                (h, i) =>
                  '<option value="' +
                  i +
                  '" ' +
                  (Need.sensitiveHeader(h) ? ' disabled' : s.map[f] === i ? 'selected' : '') +
                  '>' +
                  esc(h) +
                  '</option>',
              )
              .join('') +
            '</select></label>',
        )
        .join('') +
      '</div><p class="note">' +
      esc(s.file) +
      ' · ' +
      num(s.rows.length) +
      ' rows · ' +
      s.headers.length +
      ' columns</p><div id="mapErr" role="alert"></div>' +
      '<div class="dialogFoot">' +
      btn('close', 'Cancel') +
      btn('confirm', 'Apply & rehearse', 'sparkles', 'primary', 'id="confirm"') +
      '</div>',
  )
  $('confirm').onclick = () => {
    const map = Object.fromEntries(Object.keys(FIELDS).map((f) => [f, Number($('map-' + f).value)]))
    try {
      Need.plan({ ...s, map }, $('brief').value)
    } catch (e) {
      $('mapErr').innerHTML = flags(esc(e.message), true)
      return
    }
    close()
    page('home')
    execute({ ...s, map })
  }
}
function save(name, content, type) {
  const link = document.createElement('a')
  link.href = URL.createObjectURL(new Blob([content], { type }))
  link.download = name
  document.body.appendChild(link)
  link.click()
  link.remove()
  setTimeout(() => URL.revokeObjectURL(link.href), 15000)
}
function approve(which) {
  if (dirty() || held || simulation) return
  const ready = result.ready.filter((p) => !which || p.k === which)
  if (!ready.length) return
  show(
    'Review export',
    '<p>' +
      (ready.length > 1
        ? 'Choose the sheets to download. Give each team its own file and keep the full ZIP with the organiser.'
        : 'Check the fields before downloading this team’s CSV.') +
      '</p>' +
      (which
        ? ''
        : result.plans
            .filter((p) => !p.ok)
            .map((p) => flags(ROLE[p.k].name + ' is blocked and excluded from this download.', true))
            .join('')) +
      '<div id="shareSummary" aria-live="polite"></div>' +
      '<div class="reviewList">' +
      ready
        .map(
          (p) =>
            '<label class="row mini">' +
            tile(p.k) +
            '<span class="push"><b>' +
            ROLE[p.k].name +
            '</b><small>' +
            usedFields(p) +
            (p.named ? ' · Name check approved' : '') +
            ' · ' +
            num(p.count) +
            ' values</small></span><input class="roleChk" type="checkbox" checked value="' +
            p.k +
            '"></label>',
        )
        .join('') +
      '</div>' +
      flags(
        'Names and codes can identify people. Downloaded files are unencrypted. No files are sent automatically.',
      ) +
      '<label class="row review"><input id="approve" type="checkbox">I reviewed the selected fields and approve this export.</label>' +
      '<div class="dialogFoot">' +
      btn('close', 'Cancel') +
      btn('save', 'Download', 'download', 'primary', 'disabled id="save"') +
      '</div>',
  )
  const chosen = () =>
    ready.filter((p) =>
      Array.from(document.querySelectorAll('.roleChk:checked')).some((c) => c.value === p.k),
    )
  function update() {
    const chosenNow = chosen()
    const n = chosenNow.length
    const retained = chosenNow.reduce((sum, p) => sum + p.count, 0)
    const total = (result.base / result.ready.length) * n
    $('shareSummary').innerHTML =
      '<div class="shareSummary"><div><small>Sheets</small><b>' +
      n +
      '</b></div><div><small>Values included</small><b>' +
      num(retained) +
      '</b></div><div><small>Withheld</small><b>' +
      num(total - retained) +
      '</b></div></div>'
    $('save').innerHTML = icon('download') + (n > 1 ? 'Download ZIP' : 'Download CSV')
    $('save').disabled = !$('approve').checked || !n
  }
  document.querySelectorAll('.roleChk').forEach(
    (c) =>
      (c.onchange = () => {
        $('approve').checked = false
        update()
      }),
  )
  $('approve').onchange = update
  update()
  $('save').onclick = () => {
    const list = chosen()
    if (!$('approve').checked || !list.length || dirty() || held) return
    const files = list.map((p) => [
      'NeedOnly-' + (p.custom ? p.k + '-' + p.title.replace(/ +/g, '-') : p.k) + '.csv',
      Need.sheet(p),
    ])
    if (files.length === 1) save(files[0][0], files[0][1], 'text/csv;charset=utf-8')
    else
      save(
        'NeedOnly-teams.zip',
        fflate.zipSync(Object.fromEntries(files.map(([n, v]) => [n, fflate.strToU8(v)]))),
        'application/zip',
      )
    close()
    toast('Download prepared · ' + files.length + ' team sheet' + (files.length > 1 ? 's' : ''))
  }
}
function help() {
  show(
    'How it works',
    '<p>Start with a demo or import a CSV. List only the duties you want. The planner creates one sheet per supported task, regardless of headcount.</p>' +
      '<div class="stack">' +
      examples.map((t, i) => btn('example:' + i, esc(t), 'sparkles', 'example')).join('') +
      '</div><p class="note">Selecting an example replaces the brief. Click Run agent or press Ctrl + Enter to test it. Unsupported tasks may be ignored.</p>' +
      '<h3>What does the agent test?</h3><p>Registration finds each name, adding a pass ID only for ties. Food checks unique meal tokens. Merchandise checks registration IDs and shirt sizes. For accommodation, Wi-Fi, transport, workshops, seating and kits, blank pairs mean no booking. Incomplete pairs block that desk. Certificates require a name and certificate reference.</p>' +
      '<p>Review the agent log and export each approved sheet. These are lookup lists. They do not authenticate guests, sync check-ins or prevent repeat collection.</p>' +
      btn('privacy', 'Processing & limits', 'shield-check', 'text'),
  )
}
function plannedFields() {
  return result.plans
    .map(
      (p) =>
        '<div class="spread mini"><b>' +
        ROLE[p.k].name +
        '</b><span>' +
        (p.ok ? usedFields(p) + (p.sparse ? ' (IDs on ' + num(p.ties) + ' rows)' : '') : 'Blocked') +
        '</span></div>',
    )
    .join('')
}
function route(go) {
  const [action, k] = go.split(':')
  switch (action) {
    case 'addTeam':
      return newTeam()
    case 'risks':
      return simulator()
    case 'replay':
      return replay()
    case 'removeTeam':
      return removeTeam(k)
    case 'confirmRemove':
      if (customTeams.delete(k)) {
        delete ROLE[k]
        refreshCustom()
      }
      return
    case 'purpose':
      requirement(k)
      break
    case 'close':
      close()
      break
    case 'tour':
      tour()
      break
    case 'newTour':
      loadCase(0)
      tour()
      break
    case 'rail':
      $('plans')
        .querySelector('.desks')
        .scrollBy({
          left: (k === 'right' ? 1 : -1) * Math.max(210, $('plans').clientWidth * 0.65),
          behavior: animate() ? 'smooth' : 'instant',
        })
      break
    case 'teams':
      teams()
      break
    case 'pickTeam':
      close()
      changeTeam(k, true)
      break
    case 'split':
      explore(k)
      break
    case 'original':
      explore(result.ready[0]?.k, 'source')
      break
    case 'acceptPlan':
      close()
      page('log', true)
      break
    case 'explainPlan':
      show(
        'Why these fields?',
        result.plans
          .map(
            (p) =>
              '<p><b>' +
              ROLE[p.k].name +
              '</b> · ' +
              ROLE[p.k].intent +
              ' ' +
              (p.ok
                ? p.sparse
                  ? 'Pass codes appear only for matching names.'
                  : 'The lookup passed with these fields.'
                : esc(p.why)) +
              '</p>',
          )
          .join('') +
          '<p>Contacting guests is a separate duty. This planner does not produce contact lists.</p>' +
          plannedFields() +
          '<div class="dialogFoot">' +
          btn('modify', 'Edit brief', 'pencil') +
          btn('acceptPlan', 'Review plan', 'list-checks', 'primary') +
          '</div>',
      )
      break
    case 'modify':
      close()
      page('home')
      $('brief').focus()
      $('brief').select()
      break
    case 'scenario':
      intro()
      break
    case 'scenarioSelect':
      loadCase(Number(k))
      break
    case 'team':
      changeTeam(k, false)
      break
    case 'jump':
      changeTeam(k, true)
      break
    case 'theme':
      setTheme(document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark')
      break
    case 'reveal':
      revealed = !revealed
      renderBench('reveal')
      break
    case 'whatif':
      whatif(k)
      break
    case 'restoreTest':
      simulation = null
      renderBench('whatif:' + active)
      break
    case 'review':
      page('home')
      if (!stale()) changeTeam(active, true)
      break
    case 'log':
    case 'matrix':
    case 'home':
      page(action)
      break
    case 'run':
      if (execute(source, '')) {
        const personal = Need.negotiate(brief, []).denied
        if (personal.length) {
          const affected = source.headers.reduce(
            (total, h, i) =>
              total +
              (personal.some((name) => h.toLowerCase().includes(name.toLowerCase()))
                ? source.rows.reduce((n, row) => n + Number(!!row[i]), 0)
                : 0),
            0,
          )
          const explanation =
            'Your brief mentions ' +
            new Intl.ListFormat('en').format(personal).toLowerCase() +
            '. ' +
            (affected
              ? num(affected) + ' values from those columns stay out of these sheets.'
              : 'The planner excludes these details from the proposed fields.')
          show(
            'Privacy negotiator',
            decisions(brief, [...new Set(result.ready.flatMap((p) => p.fields))]) +
              flags(explanation, true) +
              '<p>' +
              esc(brief) +
              '</p><h3>Recommended sheets</h3>' +
              plannedFields() +
              '<p>Only the listed fields can be downloaded. Check your source mappings before sharing.</p><div class="dialogFoot">' +
              btn('modify', 'Edit brief', 'pencil') +
              btn('explainPlan', 'Why these fields?') +
              btn('acceptPlan', 'Accept plan', 'check', 'primary') +
              '</div>',
          )
        } else page('log', true)
      }
      break
    case 'trace':
      trace(k)
      break
    case 'preview':
      preview(k)
      break
    case 'trial':
      trial(k)
      break
    case 'export':
      approve(k)
      break
    case 'map':
      mapping(source)
      break
    case 'example':
      close()
      page('home')
      $('brief').value = examples[Number(k)]
      $('brief').dispatchEvent(new Event('input'))
      $('brief').focus()
      break
    case 'help':
      help()
      break
    case 'reset':
      show(
        'Reset workspace?',
        '<p>Replace the current data and brief with the synthetic DTU Fest demo. Previously downloaded files remain on your device.</p><div class="dialogFoot">' +
          btn('close', 'Cancel') +
          btn('restore', 'Load demo', 'rotate-ccw', 'primary') +
          '</div>',
      )
      break
    case 'restore':
      close()
      $('brief').value = examples[0]
      page('home')
      execute(Need.festival(), 'Demo restored')
      break
    case 'import':
      show(
        'Import registrations',
        '<button class="drop" data-go="pick" id="drop">' +
          icon('file-up') +
          '<b>Drop a CSV here or browse</b><small>UTF-8 · Up to 15 MB · 15,000 rows · 80 columns</small></button><p>Include one header row. You can match these fields before running the agent.</p><div class="tags">' +
          Object.keys(FIELDS).map(field).join('') +
          '</div>' +
          '<p class="note">Match only the columns you need for this brief. Review the mapping before using the new data. Only use records you are authorised to process.</p>' +
          btn('sample', 'Download synthetic CSV', 'file-down', 'text') +
          '<div id="readError" role="alert"></div><div class="dialogFoot">' +
          btn('close', 'Cancel') +
          btn('pick', 'Choose CSV', 'upload', 'primary') +
          '</div>',
      )
      const drop = $('drop')
      drop.ondragover = (e) => {
        e.preventDefault()
        drop.classList.add('over')
      }
      drop.ondragleave = () => drop.classList.remove('over')
      drop.ondrop = (e) => {
        e.preventDefault()
        drop.classList.remove('over')
        readFile(e.dataTransfer.files[0])
      }
      break
    case 'saveDemo':
      if (source.demo)
        save('NeedOnly-demo.csv', Need.csv([source.headers, ...source.rows]), 'text/csv;charset=utf-8')
      break
    case 'sample': {
      const s = Need.festival()
      save('NeedOnly-sample.csv', Need.csv([s.headers, ...s.rows]), 'text/csv;charset=utf-8')
      break
    }
    case 'pick':
      $('pick').click()
      break
    case 'impact':
      show(
        'How we count',
        '<p>We compare one full list per passing team against the populated values in each planned CSV. Empty cells and headers are excluded. A blocked team contributes nothing on either side.</p>' +
          result.ready
            .map(
              (p) =>
                '<div class="spread mini"><b>' +
                ROLE[p.k].name +
                '</b><span>' +
                num(p.count) +
                ' of ' +
                num(result.base / result.ready.length) +
                '</span></div>',
            )
            .join('') +
          '<p class="note">' +
          num(result.base) +
          ' original values − ' +
          num(result.count) +
          ' planned values = ' +
          num(result.base - result.count) +
          ' withheld.</p>' +
          flags(
            'This measures data volume, not anonymity or the probability of harm. It assumes one copy per team and describes planned sheets, regardless of which files you download.',
          ),
      )
      break
    case 'privacy':
      show(
        'On-device processing',
        '<p>Parsing, language matching, rehearsal and file preparation happen in this tab. The app does not upload participant data or save it in a database. Reload to clear the current workspace.</p><h3>What powers the agent?</h3><p>A compact, pretrained GloVe vocabulary from wink and explicit task terms identify duties. The agent tests candidate field sets against each row, revises ambiguous entry lookups and blocks unsolved tasks. It uses no paid API.</p><h3>Review before sharing</h3><p>This prototype uses format checks, not a guarantee of privacy. Review the column mapping and CSV previews. Share files individually. Downloaded files are unencrypted and remain on your device.</p>',
      )
      break
  }
}
$('brief').addEventListener('input', () => {
  held = false
  if (simulation || revealed) {
    simulation = null
    revealed = false
    renderBench()
  }
  err('')
  editing()
})
$('pick').onchange = () => {
  readFile($('pick').files[0])
  $('pick').value = ''
}
async function readFile(file) {
  if (!file) return
  const target = $('readError')
  try {
    if (!file.name.toLowerCase().endsWith('.csv'))
      throw Error('Choose a CSV. For Excel files, use Save As and select UTF-8 CSV.')
    if (file.size > 15000000) throw Error('Choose a CSV up to 15 MB.')
    const raw = new TextDecoder('utf-8', { fatal: true }).decode(await file.arrayBuffer())
    if (target?.isConnected) mapping(Need.parseCSV(raw, file.name))
  } catch (e) {
    if (target?.isConnected) target.innerHTML = flags(esc(e.message), true)
  }
}
document.addEventListener('click', (e) => {
  const b = e.target.closest('[data-go]')
  if (b && !b.disabled) route(b.dataset.go)
})
$('modal').addEventListener('cancel', () => {
  $('inner').replaceChildren()
})
$('modal').addEventListener('click', (e) => {
  if (e.target === $('modal')) close()
})
function setTheme(theme) {
  document.documentElement.dataset.theme = theme
  const dark = theme === 'dark'
  $('theme').innerHTML = icon(dark ? 'sun' : 'moon')
  $('theme').title = 'Switch to ' + (dark ? 'light' : 'dark') + ' mode'
  $('theme').setAttribute('aria-label', $('theme').title)
  try {
    localStorage.setItem('needonly-theme', theme)
  } catch {}
}
try {
  if (localStorage.getItem('needonly-theme') === 'dark') setTheme('dark')
} catch {}
$('brief').addEventListener('keydown', (e) => {
  if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
    e.preventDefault()
    route('run')
  }
})
document.addEventListener('keydown', (e) => {
  if ($('modal').open || viewName !== 'home') return
  if (e.key === 'Escape' && simulation) {
    route('restoreTest')
    return
  }
  if (
    !e.target.closest('.desks') ||
    !['ArrowDown', 'ArrowUp', 'ArrowRight', 'ArrowLeft'].includes(e.key)
  )
    return
  e.preventDefault()
  const i = result.plans.findIndex((p) => p.k === active),
    n = result.plans.length
  changeTeam(result.plans[(i + n + (['ArrowDown', 'ArrowRight'].includes(e.key) ? 1 : -1)) % n].k, false)
})
if (execute(source, '')) {
  $('startup').remove()
  document.querySelector('header').hidden = false
  $('main').hidden = false
} else {
  $('startup').textContent =
    'The planner could not start. Reopen the extracted project with all files together.'
}

// Keep pointer feedback local. Movement only changes paint, never the planned data.
function installPointerFeedback() {
  const motion = matchMedia(
    '(any-hover: hover) and (any-pointer: fine) and (prefers-reduced-motion: no-preference)',
  )
  let frame = 0,
    point,
    surface,
    branch,
    pair = []
  const impact = $('impact')
  const resetSurface = () => {
    surface?.classList.remove('tracking')
    surface = null
  }
  function clear() {
    cancelAnimationFrame(frame)
    point = null
    frame = 0
    resetSurface()
    document.body.classList.remove('pointer-on')
  }
  function paint() {
    frame = 0
    const { x, y, target } = point
    point = null
    if (!target.isConnected) return clear()
    const next = target.closest('.impact,.config,.workbench,.log,.case')
    if (surface !== next) resetSurface()
    surface = next
    const rect = surface?.getBoundingClientRect()
    if (!$('modal').open) {
      document.body.classList.add('pointer-on')
      document.body.style.setProperty('--halo', 'translate3d(' + x + 'px,' + y + 'px,0)')
    }
    if (!rect || !rect.width || !rect.height) return
    const dx = x - rect.left,
      dy = y - rect.top
    surface.style.setProperty('--light-x', dx + 'px')
    surface.style.setProperty('--light-y', dy + 'px')
    surface.classList.add('tracking')
    if (surface === impact) {
      const shield = surface.querySelector('.core svg')
      if (shield) {
        shield.style.setProperty('--tilt-y', (dx / rect.width - 0.5) * 22 + 'deg')
        shield.style.setProperty('--tilt-x', (0.5 - dy / rect.height) * 18 + 'deg')
      }
    }
  }
  document.addEventListener(
    'pointermove',
    (e) => {
      if (!motion.matches || e.pointerType === 'touch') return clear()
      point = { x: e.clientX, y: e.clientY, target: e.target }
      if (!frame) frame = requestAnimationFrame(paint)
    },
    { passive: true },
  )
  motion.addEventListener('change', clear)
  window.addEventListener('blur', clear)
  document.addEventListener('scroll', clear, { capture: true, passive: true })
  document.addEventListener('pointerleave', clear)
  $('modal').addEventListener('close', clear)
  function lightRoute(target) {
    const control = target?.closest?.('.branch,.desks button')
    const branches = impact.querySelectorAll('.branch')
    const key = control?.dataset.go.split(':')[1]
    const next = control?.matches('.branch')
      ? control
      : key
        ? Array.from(branches).find((b) => b.dataset.go === 'jump:' + key) ||
          impact.querySelector('.branch[data-go="teams"]')
        : null
    if (next === branch) return
    branch?.classList.remove('lit')
    impact.querySelector('.track.lit')?.classList.remove('lit')
    branch = next
    if (!branch) return
    branch.classList.add('lit')
    impact.querySelectorAll('.track')[Array.from(branches).indexOf(branch)]?.classList.add('lit')
  }
  for (const area of [impact, $('plans')]) {
    area.addEventListener('pointerover', (e) => {
      if (e.pointerType !== 'touch') lightRoute(e.target)
    })
    area.addEventListener('pointerleave', () => lightRoute(document.activeElement))
    area.addEventListener('focusin', (e) => lightRoute(e.target))
    area.addEventListener('focusout', (e) => lightRoute(e.relatedTarget))
  }
  function mark(row) {
    if (row && pair.includes(row)) return
    for (const item of pair) item.classList.remove('corresponding')
    pair = []
    if (!row) return
    for (const body of row.closest('#grids').querySelectorAll('tbody')) {
      const item = body.rows[row.sectionRowIndex]
      if (item) {
        item.classList.add('corresponding')
        pair.push(item)
      }
    }
  }
  const modal = $('modal')
  let keys = false
  function hoverRow(e) {
    if (e.pointerType !== 'touch' && !keys) mark(e.target.closest('#grids.split tbody tr'))
  }
  modal.addEventListener('pointerover', hoverRow)
  modal.addEventListener('pointermove', (e) => {
    if (keys && (e.movementX || e.movementY)) {
      keys = false
      hoverRow(e)
    }
  })
  modal.addEventListener('pointerleave', () => {
    if (!keys) mark(null)
  })
  modal.addEventListener('close', () => {
    keys = false
    mark(null)
  })
  modal.addEventListener('pointerdown', () => {
    keys = false
  })
  modal.addEventListener('click', (e) => {
    const row = e.target.closest('#grids.split tbody tr')
    if (row) mark(row)
  })
  modal.addEventListener('keydown', (e) => {
    const box = e.target.closest('#grids.split .scrollgrid')
    if (!box || !['ArrowUp', 'ArrowDown'].includes(e.key)) return
    const rows = box.querySelector('tbody').rows
    if (!rows.length) return
    e.preventDefault()
    keys = true
    const current = pair.find((item) => box.contains(item))
    const i = current ? current.sectionRowIndex + (e.key === 'ArrowUp' ? -1 : 1) : 0
    const row = rows[Math.max(0, Math.min(i, rows.length - 1))]
    mark(row)
    const offset = row.getBoundingClientRect().top - box.getBoundingClientRect().top
    const h = box.querySelector('thead').offsetHeight
    if (offset < h) box.scrollTop += offset - h
    else if (offset + row.offsetHeight > box.clientHeight)
      box.scrollTop += offset + row.offsetHeight - box.clientHeight
  })
}
installPointerFeedback()
