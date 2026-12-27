# NeedOnly AI

A volunteer giving out lunch needs a meal token. Why give them the entire registration sheet?

NeedOnly plans a small, separate CSV for each volunteer task. It rehearses each lookup against the actual rows. If two people share a name, it adds the registration ID just for those people and tests the result again. Organisers review and approve downloads. No accounts, API keys, server processes or model training are needed.

## Try the 10,000-guest demo

Extract the ZIP and open **Start-NeedOnly.html** in Chrome or Edge. The single file works offline. To run the editable source, open **dist/index.html**. No account is needed for the local files. Only fictional records are bundled.

1. Click **Guided demo**. Start with the original 50-column roster. Scroll sideways or download the demo CSV.
2. Click **Minimise for food**. Compare the same guests on both sides. Source row numbers follow the original roster. Team row numbers follow the sorted export.
3. Click **Check registration** to see two identical names. Click **See accommodation**, then **Review all teams**. This opens a review. Nothing is sent.
4. Use **All teams** to select a desk. **Compare with original** opens a searchable sheet explorer. Page size goes up to 100 rows. You can type a page number or use the navigation buttons. Open the source by clicking its filename.
5. Try **Test without IDs** on Registration, then **Restore sheet**. Under **Examples**, choose the phone and email request and click **Run agent**. Review the recommendation or edit the brief. The sensitive-field warning uses local phrase matching. It cannot negotiate arbitrary policies.
6. Open **Scenarios** for the broken roster (two teams blocked) or the clean roster (no registration IDs needed for check-in). Loading a scenario replaces the current brief and roster. Use the moon or sun for theme settings. The app remembers only the theme. Ctrl + Enter runs a brief. Arrow keys switch focused team buttons. The app honours reduced motion.

## Who sees what

| Desk | Team columns | Demo rows |
| --- | --- | ---: |
| Registration | Full name and registration ID on the two matching rows | 10,000 |
| Food counter | Meal token | 10,000 |
| Merchandise | Registration ID and T-shirt size | 10,000 |
| Accommodation | Stay pass and room code | 2,500 |
| Wi-Fi | Voucher reference and access tier | 10,000 |
| Transport | Boarding pass and bus route | 4,000 |
| Workshops | Workshop pass and session code | 5,000 |
| Seating | Seat pass and seat number | 8,000 |
| Welcome kits | Kit token and kit type | 10,000 |
| Certificates | Certificate reference and full name | 10,000 |

Registration checks whether each name is unique, then tries adding IDs to tied rows. Each other desk requires unique lookup keys and valid mapped values. Accommodation, Wi-Fi, transport, workshops, seating and kits treat two blank booking fields as no booking. A partly filled pair blocks the desk. A missing mapping, duplicate key or invalid format blocks the affected sheet. No Wi-Fi passwords are generated or required.

## Demo results

The original roster has 500,000 cells and 459,000 populated values. Ten full copies contain 4,590,000 populated values. The ten planned lists retain 139,002, a reduction of 4,450,998 (97.0% rounded). Totals exclude blank values, headers and blocked desks. The percentage measures data volume. It says nothing about the likelihood of harm.

## Try a new CSV

Use **Import CSV**. Choose a UTF-8 file with distinct column headings, one guest per row, at most 15,000 rows, 80 columns and 15 MB. The app accepts comma, tab or semicolon separators. Map the columns for your tasks. Use non-sensitive event codes and meal tokens, e.g. FEST-117 or T-208. Avoid long numeric IDs and ambiguous spreadsheet formats. Use the synthetic examples in the examples folder.

- **shared-name.csv** demonstrates sparse registration IDs and an unrelated private field.
- **repair-needed.csv** has a repeated meal token and an empty shirt size. Two teams will be blocked while entry remains available.
- **DTU-Mega-Fest.csv** reproduces the full demo. Imported values are masked until you choose to reveal them. Changing views resets masking.
- **fest-500.csv** is a smaller example. For the earlier samples, set the brief to “check guests in at the gate, serve sandwiches and distribute T-shirts” before importing. These files lack the seven newer teams’ fields.

Type positive English duties such as “check in guests, serve lunch, hand out shirts”. Role matches are suggestions. Unsupported duties may be ignored or misclassified. Counts of volunteers do not create additional copies. Confirm the task list and column mappings before exporting.

## How it works

- **Language understanding.** The browser tokenises the brief. It combines direct task phrases with cosine similarity against ten groups of pretrained 100-dimensional word vectors. A semantic match must meet a score and margin threshold. No generative model, cloud inference or custom training is used.
- **Planning and rehearsal.** A bounded rule-based agent picks task templates, projects columns, groups normalised lookups, tests formats and uniqueness, and retries entry once with the smallest row-level ID expansion allowed by its policy. Fields outside the reviewed mappings are not candidate outputs. The agent log records the checks that actually ran.
- **Human control.** Preview and search each result, challenge a required field, inspect the access matrix, then approve local CSV or ZIP downloads. The ZIP never needs to be shared. The source order is replaced with each team's own lookup ordering.
- **Contents.** dist/planner.js holds the model scoring and decision logic. dist/app.js drives the interface and export flow. dist/style.css, local fonts and SVG graphics provide the UI. tests/planner.test.cjs uses Node's built-in runner.

## Run checks or host

With a current Node.js version (tested with Node 24), run the following command from the project root. No npm install is needed.

```sh
node --test tests/planner.test.cjs
```

To deploy as a static site, publish the contents of dist with index.html at the root. There is no build command. For a public source repository, include the source, tests, examples, licenses, this README and the demo script. Keep real registration files and downloads outside the project. Check all links in a signed-out browser. Never include a restricted preview link as your public submission.

## Privacy and scope

The app has no upload endpoint or analytics and does not persist participant rows. Reload or reset to discard the working data. Browser downloads are unencrypted, can be copied and cannot be revoked. A downloaded CSV is a list, not an access-control system. Use only authorised data. Review generated files and open identifiers as text in spreadsheet software to avoid type conversion.

Checks do not verify an attendee's identity, actual entitlement, authenticity of a meal token or whether an item has already been collected. The app assumes the roster is valid. Many aliases and arbitrary new tasks are unsupported. The app blocks common sensitive column names. Inspect mappings carefully, especially for voucher references and room codes. Format checks cannot reliably spot every mislabelled column. Records may still be identifiable or linkable, especially if multiple sheets are combined.

## Third-party components

All runtime dependencies are included under dist. See dist/vendor/NOTICE.txt for licenses. The language model is a quantised subset of wink-embeddings-sg-100d 1.1.0, derived from Stanford GloVe. Also included are Papa Parse 5.7.2, fflate 0.8.4, Lucide icons 1.96.0 and Fontsource Inter and Plus Jakarta Sans 6.0.0. Optional maintenance scripts in tools regenerate the vector slice and icon bundle using the corresponding npm packages. They are not needed to run the app.

## Optional guest name checks

Select Food counter, then Custom requirement. Try “Token se naam match karo” or Use example, then Analyse privacy. Review the field list and number of names, check the approval box and apply it. Compare with original to verify the pairing. Manage name approval lets you remove the extra column for future exports. Rerunning the planner clears custom approvals.

The local classifier uses selected vocabulary, word vectors and fixed privacy rules. It supports a narrow set of name checks, including common Hindi and Hinglish phrases. Only Full name can be added. The organiser reviews the decision in this browser. There is no separate authenticated approver. Named food lists skip blank tokens. Duplicate tokens still block release. Existing downloaded copies cannot be recalled.

## Custom departments and review tools

Use Add department for a new team. The planner supports positive consent lists or one event field alongside a registration ID. It uses known column names, task vocabulary and local word-vector similarity for supported lookups. A vague or unsupported request can be blocked. Confirm the proposed field and scope. A new run resets added departments.

Photography uses a dedicated photo permission column. Yes, true, 1, granted, opted in and हाँ count as affirmative. Blank, negative and unknown answers are omitted. IDs still identify people. Verify the purpose, currency of consent and any withdrawals with the organiser before sharing.

The privacy negotiator explains supported field decisions and offers a narrower request for named badge checks. Decisions use local rules and word matching. The agent timeline replays the latest checks. The simulator compares counts of populated cells for one recipient, assumes one copy of the roster, and never changes the export. It cannot estimate the probability of a breach.
