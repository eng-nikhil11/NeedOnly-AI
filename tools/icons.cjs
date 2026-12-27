const fs = require('node:fs')
const list =
  'package bed-double wifi bus graduation-cap armchair chevrons-right arrow-left-right flask-conical file-up file-spreadsheet upload download columns-3 sparkle sparkles table-2 layout-grid ticket-check utensils shirt circle-check check lightbulb rotate-ccw sliders-horizontal shield-check lock-keyhole circle-help eye eye-off route activity shield-alert triangle-alert list-checks info scan-line file-down search x chevron-left chevron-right ban list-filter funnel file-check-2 users-round book-open user-round-check copy files check-check text-search history pencil chevrons-up-down layers chevron-down shield user-round lock file-text monitor moon sun refresh-cw copy-check list-tree messages-square panels-top-left database play circle-play scan-eye table-properties columns-2 rows-3 table users file-x-2 save workflow grip grid-2x2-check mouse-pointer-2 clipboard-check fingerprint maximize-2 panel-top-open chart-no-axes-combined chart-column chart-pie ticket table-of-contents scan-face circle-x user-round-search file-input test-tube-diagonal badge-check shield-question-mark undo-2 loader pin shield-ellipsis help-circle switch-camera'.split(
    ' ',
  )
let svg = {}
for (const k of list) {
  const data = fs.readFileSync(require.resolve('lucide-static/icons/' + k + '.svg'), 'utf8')
  svg[k] = data
    .split(/<svg[^>]+>/)[1]
    .split('</svg>')[0]
    .trim()
}
fs.writeFileSync(
  'dist/icons.js',
  '/* Lucide, see vendor/NOTICE.txt */\nglobalThis.ICONS=' + JSON.stringify(svg),
)
