// Token Radar v4.3 entry (Node 22, standard library only).
//
// Reads the sealed snapshot from /input/snapshot.json (or --input <file|dir>),
// scores every pre-token protocol with the locked model in lib/model.ts
// (By EV: if-launched value x peer launch odds; By Yield / By Size are
// client-side resorts), writes the ranked board
// to /output/board.json, and copies this repository's dashboard/ and
// screenshots/ to /output. Last, it writes /output/dossier.json, the summary
// the judge reads, with the vendored make.fun library.
//
// The dashboard is a static page, no framework and no network: dashboard/index.html,
// dashboard/app.css and dashboard/app.js read /output/data.js, which this program
// writes from the same board.
//
// Outside the grader's container, MAKEFUN_OUTPUT_DIR stands in for /output:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts --input ../input/snapshot.json

import { copyFileSync, existsSync, mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { boardIssue, buildRadar, dataScript, parseSnapshot } from './lib/model.ts';
import { buildDossier } from './vendor/makefun-board.ts';

const here = fileURLToPath(new URL('.', import.meta.url));

/** The scorer's own caps (reference/gate.json): the text cap shapes the bytes, the rest refuse. */
const TEXT_MAX_BYTES = 65_536;
const SCREENSHOT_CAPS = { max: 4, max_bytes: 524_288 };
const IMAGE_NAME = /^[A-Za-z0-9_][A-Za-z0-9._-]{0,127}$/;

/** --name <value> out of the arguments, or the fallback. */
function arg(name: string, fallback: string): string {
  const at = process.argv.indexOf(`--${name}`);
  if (at >= 0 && at + 1 < process.argv.length) return process.argv[at + 1]!;
  const withEquals = process.argv.find((a) => a.startsWith(`--${name}=`));
  return withEquals === undefined ? fallback : withEquals.slice(name.length + 3);
}

const inputArg = arg('input', '/input');
const inputFile = inputArg.endsWith('.json') ? inputArg : join(inputArg, 'snapshot.json');
if (!existsSync(inputFile)) {
  process.stderr.write(`token radar: no snapshot at ${inputFile}: pass --input <snapshot.json|directory> or mount the sealed /input\n`);
  process.exit(2);
}
const out = arg('output', process.env.MAKEFUN_OUTPUT_DIR ?? '/output');

const snapshot = parseSnapshot(readFileSync(inputFile, 'utf8'));
const { data, board, sBase } = buildRadar(snapshot.protocols, snapshot.watchlist);
const issue = boardIssue(board, snapshot.watchlist);
if (issue !== null) {
  process.stderr.write(`token radar: the model wrote a board the gate refuses: ${issue}\n`);
  process.exit(1);
}

mkdirSync(out, { recursive: true });
const boardJson = `${JSON.stringify({ rows: board })}\n`;
writeFileSync(join(out, 'board.json'), boardJson);
// The audit strip shows the board's first 8 hash hex digits, so a screenshot and the code agree.
const boardSha8 = createHash('sha256').update(boardJson).digest('hex').slice(0, 8);
writeFileSync(join(out, 'data.js'), dataScript(data, boardSha8));

/** Copy one directory's regular files into `to`, skipping names that start with a dot. */
function copyFiles(from: string, to: string): string[] {
  if (!existsSync(from)) return [];
  mkdirSync(to, { recursive: true });
  const copied: string[] = [];
  for (const name of readdirSync(from)) {
    if (name.startsWith('.')) continue;
    const path = join(from, name);
    if (!statSync(path).isFile()) continue;
    copyFileSync(path, join(to, name));
    copied.push(name);
  }
  return copied;
}

copyFiles(join(here, 'dashboard'), join(out, 'dashboard'));
const shots = copyFiles(join(here, 'screenshots'), join(out, 'screenshots'));
if (shots.length < 3) {
  process.stderr.write(`token radar: screenshots/ holds ${shots.length} image${shots.length === 1 ? '' : 's'}: hand in 3, the board, a detail view and a filtered view\n`);
  process.exit(1);
}
for (const name of shots) {
  if (!IMAGE_NAME.test(name)) {
    process.stderr.write(`token radar: screenshots/${name}: a name is letters, digits and . _ -, 1 to 128 characters\n`);
    process.exit(1);
  }
}

// The dossier is written last: the scorer rebuilds it from this /output and compares bytes.
writeFileSync(join(out, 'dossier.json'), buildDossier(out, { text_max_bytes: TEXT_MAX_BYTES, screenshots: SCREENSHOT_CAPS, dashboard: { max_files: 400, max_bytes: 4_194_304 } }));

/** Compact $ formatting for stdout (mirrors lib/model.ts fmtUsd). */
function fmtCompact(n: number): string {
  if (n >= 1e9) return `$${(n / 1e9).toFixed(2)}B`;
  if (n >= 1e6) return `$${(n / 1e6).toFixed(1)}M`;
  return `$${Math.round(n / 1e3)}K`;
}

const a = data.audit;
const o5 = a.odds.cv[0]!;
const top5 = board.slice(0, 5).map((r) => `#${r.rank} ${r.slug} EV ${fmtCompact(r.ev_usd)} (if-launched ${fmtCompact(r.if_launched_usd)}, odds ${(r.peer_odds * 100).toFixed(1)}%)`).join(', ');
const farmNow = [...board].filter((r) => r.econ.netUsd > 0).sort((x, y) => y.econ.netUsd - x.econ.netUsd).slice(0, 5)
  .map((r) => `${r.slug} ${(r.econ.yDrop * 100).toFixed(2)}% ($${Math.round(r.econ.netUsd)} cycle, $${r.econ.usdPerHr.toFixed(0)}/hr, ${r.econ.verdict})`).join(', ');
process.stdout.write(
  `token radar v4.4 (${data.model_version}): ${snapshot.protocols.length} protocols, ${snapshot.watchlist.length} on the watchlist, ${board.length} rows (WL ${a.accounting.watchlist} + off-list ${a.accounting.off_list} + early ${a.accounting.early_sel})\n` +
    `token radar: fit ln(mcap) = ${a.value.alpha.toFixed(4)} + ${a.value.beta.toFixed(4)} ln(tvl), k=${a.value.k.toFixed(2)}, median 7d ${a.value.median_7d.toFixed(2)}%, median age ${a.value.median_age_days}d\n` +
    `token radar: LOO MedAPE locked ${(a.value.loo_med_ape * 100).toFixed(2)}% vs starter ${(a.value.starter_loo_med_ape * 100).toFixed(2)}% vs category-median ${(a.value.cat_median_loo_med_ape * 100).toFixed(2)}%; factor error ${a.value.factor_error.toFixed(2)}x vs ${a.value.starter_factor_error.toFixed(2)}x\n` +
    `token radar: value 5-fold wins ${a.value.cv5.wins}/5; walk-forward (diagnostic, n=${a.value.walk_forward.n}) locked ${(a.value.walk_forward.locked * 100).toFixed(1)}% vs starter ${(a.value.walk_forward.starter * 100).toFixed(1)}%\n` +
    `token radar: odds Model B N=${a.odds.n_odds} weights [${a.odds.weights.map((w) => w.toFixed(3)).join(', ')}]; grouped CV AUC ${o5.auc.toFixed(3)} Brier ${o5.brier.toFixed(4)} BSS ${(o5.bss * 100).toFixed(1)}% ECE5 ${o5.ece5.toFixed(3)}; slice758 AUC ${a.odds.slice758.auc.toFixed(3)} BSS ${(a.odds.slice758.bss * 100).toFixed(1)}%; placebo AUC ${a.odds.placebo.auc_mean.toFixed(3)} BSS ${(a.odds.placebo.bss_mean * 100).toFixed(1)}%\n` +
    `token radar: bootstrap B=${a.bootstrap.b} top-20 median width ${a.bootstrap.top20_median_width}, all-200 median ${a.bootstrap.all_median_width}, wide(>35) ${a.bootstrap.wide_count}\n` +
    `token radar: farm s=${Math.round(sBase * 100)}% FARM (12M) ${a.farm.farm12} / CONDITIONAL ${a.farm.conditional} / MARGINAL ${a.farm.marginal} / SKIP ${a.farm.skip} (net>0 ${a.farm.net_positive}; SKIP-TVL display ${a.farm.skip_tvl}; max 12m gross ${(a.farm.stress_max_g * 100).toFixed(2)}%)\n` +
    `token radar: value LOGO miss x${a.value.stepwise[1]!.med_miss.toFixed(2)} vs flat x${a.value.flat_med_miss.toFixed(2)} rho ${a.value.stepwise[1]!.rho.toFixed(2)} coverage ${(a.value.coverage50 * 100).toFixed(0)}%/${(a.value.coverage80 * 100).toFixed(0)}%; accounting board ${a.accounting.board} + priced ${a.accounting.priced_fit}+${a.accounting.priced_excluded} + unpriced ${a.accounting.unpriced_record} + excluded ${a.accounting.pretoken_excluded} = ${a.accounting.total}\n` +
    `token radar: top By EV: ${top5}\n` +
    `token radar: top farmable (net yield): ${farmNow}\n` +
    `token radar: wrote ${join(out, 'board.json')}, ${join(out, 'data.js')}, ${join(out, 'dashboard')} (evidence + page), ${join(out, 'screenshots')} (${shots.length} images) and ${join(out, 'dossier.json')}\n`,
);
