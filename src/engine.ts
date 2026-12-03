export type LinterRuleId =
	| 'trailing-whitespace'
	| 'heading-space'
	| 'consecutive-blank-lines'
	| 'list-marker-style'
	| 'yaml-key-order'
	| 'yaml-missing-title'
	| 'broken-wikilink-check'
	| 'final-newline';

export type LintSeverity = 'error' | 'warning' | 'info';

export interface LinterRuleConfig {
	trailingWhitespace: boolean;
	headingSpace: boolean;
	consecutiveBlankLines: boolean;
	listMarkerStyle: boolean;
	yamlKeyOrder: boolean;
	yamlMissingTitle: boolean;
	brokenWikilinkCheck: boolean;
	finalNewline: boolean;
}

export const DEFAULT_RULES: LinterRuleConfig = {
	trailingWhitespace: true,
	headingSpace: true,
	consecutiveBlankLines: true,
	listMarkerStyle: true,
	yamlKeyOrder: true,
	yamlMissingTitle: true,
	brokenWikilinkCheck: true,
	finalNewline: true,
};

export interface LinterSourceNote {
	path: string;
	title: string;
	folder?: string;
	content: string;
}

export interface LintIssue {
	rule: LinterRuleId;
	severity: LintSeverity;
	line: number;
	message: string;
	fixable: boolean;
}

export interface NoteLintResult {
	path: string;
	title: string;
	changed: boolean;
	issueCount: number;
	fixableCount: number;
	brokenLinkCount: number;
	issues: LintIssue[];
	fixedContent: string;
	diffPreview: string;
}

export interface LintBatchInput {
	notes: LinterSourceNote[];
	knownTargets?: string[];
	scopeFolder?: string;
	rules?: Partial<LinterRuleConfig>;
	referenceDate?: string;
	isPro?: boolean;
}

export interface LintBatchReport {
	referenceDate: string;
	isPro: boolean;
	truncated: boolean;
	totalMatched: number;
	scannedCount: number;
	changedCount: number;
	totalIssues: number;
	fixableIssues: number;
	brokenLinkCount: number;
	results: NoteLintResult[];
	summaryMarkdown: string;
	lintReportMarkdown: string;
	auditCsv: string;
}

export const FREE_MAX_NOTES = 25;
export const PRO_MAX_NOTES = 5000;

export function normalizeRules(raw?: Partial<LinterRuleConfig>): LinterRuleConfig {
	return {
		trailingWhitespace: raw?.trailingWhitespace ?? DEFAULT_RULES.trailingWhitespace,
		headingSpace: raw?.headingSpace ?? DEFAULT_RULES.headingSpace,
		consecutiveBlankLines: raw?.consecutiveBlankLines ?? DEFAULT_RULES.consecutiveBlankLines,
		listMarkerStyle: raw?.listMarkerStyle ?? DEFAULT_RULES.listMarkerStyle,
		yamlKeyOrder: raw?.yamlKeyOrder ?? DEFAULT_RULES.yamlKeyOrder,
		yamlMissingTitle: raw?.yamlMissingTitle ?? DEFAULT_RULES.yamlMissingTitle,
		brokenWikilinkCheck: raw?.brokenWikilinkCheck ?? DEFAULT_RULES.brokenWikilinkCheck,
		finalNewline: raw?.finalNewline ?? DEFAULT_RULES.finalNewline,
	};
}

export function buildUnifiedDiff(original: string, fixed: string, path: string): string {
	if (original === fixed) return '';
	const a = original.split('\n');
	const b = fixed.split('\n');
	const maxLen = Math.max(a.length, b.length);
	const out: string[] = [`--- ${path}`, `+++ ${path} (fixed)`];
	for (let i = 0; i < maxLen; i++) {
		const left = a[i];
		const right = b[i];
		if (left === right) continue;
		out.push(`@@ line ${i + 1} @@`);
		if (left !== undefined) out.push(`- ${left}`);
		if (right !== undefined) out.push(`+ ${right}`);
	}
	return out.join('\n');
}

function splitFrontmatter(content: string): {
	hasFm: boolean;
	fmLines: string[];
	bodyLines: string[];
	bodyStartLine: number;
} {
	const normalized = content.replace(/\r\n/g, '\n');
	const lines = normalized.split('\n');
	if (lines[0] !== '---') {
		return { hasFm: false, fmLines: [], bodyLines: lines, bodyStartLine: 1 };
	}
	for (let i = 1; i < lines.length; i++) {
		if (lines[i] === '---') {
			return {
				hasFm: true,
				fmLines: lines.slice(1, i),
				bodyLines: lines.slice(i + 1),
				bodyStartLine: i + 2,
			};
		}
	}
	return { hasFm: false, fmLines: [], bodyLines: lines, bodyStartLine: 1 };
}

function processFrontmatter(
	fmLines: string[],
	title: string,
	rules: LinterRuleConfig,
	issues: LintIssue[],
): string[] {
	// Parse top-level key blocks so multi-line lists stay attached to their key
	const entries: Array<{ key: string; lines: string[] }> = [];
	let current: { key: string; lines: string[] } | null = null;
	for (const line of fmLines) {
		const m = line.match(/^([A-Za-z0-9_-]+)\s*:/);
		if (m?.[1]) {
			current = { key: m[1], lines: [line] };
			entries.push(current);
		} else if (current) {
			current.lines.push(line);
		} else if (line.trim()) {
			entries.push({ key: line.trim(), lines: [line] });
		}
	}

	if (rules.yamlMissingTitle && !entries.some((e) => e.key.toLowerCase() === 'title')) {
		issues.push({
			rule: 'yaml-missing-title',
			severity: 'info',
			line: 2,
			message: `Inserted missing YAML title "${title}".`,
			fixable: true,
		});
		const safeTitle = /[:#]/.test(title) ? `"${title.replace(/"/g, '\\"')}"` : title;
		entries.push({ key: 'title', lines: [`title: ${safeTitle}`] });
	}

	if (rules.yamlKeyOrder && entries.length > 1) {
		const origOrder = entries.map((e) => e.key).join('|');
		const sorted = [...entries].sort((a, b) => a.key.localeCompare(b.key));
		const sortedOrder = sorted.map((e) => e.key).join('|');
		if (origOrder !== sortedOrder) {
			issues.push({
				rule: 'yaml-key-order',
				severity: 'warning',
				line: 2,
				message: 'Sorted YAML frontmatter keys alphabetically.',
				fixable: true,
			});
			return sorted.flatMap((e) => e.lines);
		}
	}

	return entries.flatMap((e) => e.lines);
}

export function lintAndFixNote(
	note: LinterSourceNote,
	opts: { rules?: Partial<LinterRuleConfig>; knownTargets?: Set<string> } = {},
): NoteLintResult {
	const rules = normalizeRules(opts.rules);
	const knownTargets = opts.knownTargets ?? new Set<string>();
	const issues: LintIssue[] = [];
	const original = note.content.replace(/\r\n/g, '\n');
	const { hasFm, fmLines, bodyLines, bodyStartLine } = splitFrontmatter(original);

	let nextFmLines = fmLines;
	if (hasFm) {
		nextFmLines = processFrontmatter(fmLines, note.title, rules, issues);
	}

	const fixedBody: string[] = [];
	let inFence = false;
	let blankRun = 0;

	for (let idx = 0; idx < bodyLines.length; idx++) {
		let line = bodyLines[idx] ?? '';
		const lineNo = bodyStartLine + idx;

		if (/^\s*```/.test(line)) {
			inFence = !inFence;
			blankRun = 0;
			fixedBody.push(line);
			continue;
		}

		if (inFence) {
			fixedBody.push(line);
			continue;
		}

		if (rules.trailingWhitespace && /[ \t]+$/.test(line)) {
			issues.push({
				rule: 'trailing-whitespace',
				severity: 'warning',
				line: lineNo,
				message: 'Removed trailing whitespace.',
				fixable: true,
			});
			line = line.replace(/[ \t]+$/, '');
		}

		if (rules.headingSpace && /^(#{1,6})([^#\s])/.test(line)) {
			issues.push({
				rule: 'heading-space',
				severity: 'error',
				line: lineNo,
				message: 'Added required space after heading marker.',
				fixable: true,
			});
			line = line.replace(/^(#{1,6})([^#\s])/, '$1 $2');
		}

		if (rules.listMarkerStyle && /^(\s*)[*+](\s+)/.test(line)) {
			issues.push({
				rule: 'list-marker-style',
				severity: 'warning',
				line: lineNo,
				message: 'Normalized unordered list marker to "-".',
				fixable: true,
			});
			line = line.replace(/^(\s*)[*+](\s+)/, '$1-$2');
		}

		if (rules.brokenWikilinkCheck) {
			// Simplify redundant [[Target|Target]] aliases
			line = line.replace(/\[\[([^\]|#]+)\|([^\]]+)\]\]/g, (match, target: string, alias: string) => {
				if (target.trim().toLowerCase() === alias.trim().toLowerCase()) {
					issues.push({
						rule: 'broken-wikilink-check',
						severity: 'info',
						line: lineNo,
						message: `Simplified redundant wikilink alias [[${target}|${alias}]].`,
						fixable: true,
					});
					return `[[${target.trim()}]]`;
				}
				return match;
			});

			// Flag wikilinks whose target does not exist in knownTargets
			if (knownTargets.size > 0) {
				const linkRegex = /\[\[([^\]|#]+)(?:#[^\]|]+)?(?:\|[^\]]+)?\]\]/g;
				let m: RegExpExecArray | null = linkRegex.exec(line);
				while (m !== null) {
					const rawTarget = (m[1] ?? '').trim();
					const normalizedTarget = rawTarget.replace(/\.md$/i, '').toLowerCase();
					if (normalizedTarget && !knownTargets.has(normalizedTarget)) {
						issues.push({
							rule: 'broken-wikilink-check',
							severity: 'error',
							line: lineNo,
							message: `Broken wikilink target "[[${rawTarget}]]".`,
							fixable: false,
						});
					}
					m = linkRegex.exec(line);
				}
			}
		}

		if (line.trim() === '') {
			blankRun += 1;
			if (rules.consecutiveBlankLines && blankRun > 1) {
				issues.push({
					rule: 'consecutive-blank-lines',
					severity: 'warning',
					line: lineNo,
					message: 'Collapsed consecutive blank line.',
					fixable: true,
				});
				continue;
			}
		} else {
			blankRun = 0;
		}

		fixedBody.push(line);
	}

	const combinedLines = hasFm ? ['---', ...nextFmLines, '---', ...fixedBody] : fixedBody;
	let fixedContent = combinedLines.join('\n');

	if (rules.finalNewline) {
		const trimmedEnd = fixedContent.replace(/\n+$/, '');
		const withOneNewline = trimmedEnd.length > 0 ? `${trimmedEnd}\n` : '';
		if (fixedContent !== withOneNewline) {
			issues.push({
				rule: 'final-newline',
				severity: 'info',
				line: combinedLines.length,
				message: 'Normalized single trailing newline at end of file.',
				fixable: true,
			});
			fixedContent = withOneNewline;
		}
	}

	const changed = fixedContent !== original;
	const fixableCount = issues.filter((i) => i.fixable).length;
	const brokenLinkCount = issues.filter((i) => i.rule === 'broken-wikilink-check' && !i.fixable).length;
	const diffPreview = changed ? buildUnifiedDiff(original, fixedContent, note.path) : '';

	return {
		path: note.path,
		title: note.title,
		changed,
		issueCount: issues.length,
		fixableCount,
		brokenLinkCount,
		issues,
		fixedContent,
		diffPreview,
	};
}

function csvEscape(val: string | number): string {
	const str = String(val);
	if (/[",\r\n]/.test(str)) {
		return `"${str.replace(/"/g, '""')}"`;
	}
	return str;
}

export function buildLintAuditCsv(results: NoteLintResult[]): string {
	const header = ['Path', 'Line', 'Rule', 'Severity', 'Fixable', 'Message'].join(',');
	const rows: string[] = [header];
	for (const r of results) {
		for (const issue of r.issues) {
			rows.push(
				[r.path, issue.line, issue.rule, issue.severity, issue.fixable ? 'yes' : 'no', issue.message]
					.map(csvEscape)
					.join(','),
			);
		}
	}
	return rows.join('\r\n');
}

export function buildLintBatchReport(input: LintBatchInput): LintBatchReport {
	const referenceDate = input.referenceDate ?? new Date().toISOString().slice(0, 10);
	const isPro = Boolean(input.isPro);
	const rules = normalizeRules(input.rules);
	const folderScope = (input.scopeFolder ?? '').replace(/^\/+|\/+$/g, '');

	const knownSet = new Set<string>();
	for (const t of input.knownTargets ?? []) {
		knownSet.add(t.replace(/\.md$/i, '').toLowerCase());
	}
	for (const n of input.notes) {
		knownSet.add(n.title.toLowerCase());
		knownSet.add(n.path.replace(/\.md$/i, '').toLowerCase());
	}

	const filtered = input.notes.filter((n) => {
		if (!folderScope) return true;
		const folder = (n.folder ?? '').replace(/^\/+|\/+$/g, '');
		return folder === folderScope || folder.startsWith(`${folderScope}/`);
	});

	const maxNotes = isPro ? PRO_MAX_NOTES : FREE_MAX_NOTES;
	const totalMatched = filtered.length;
	const truncated = totalMatched > maxNotes;
	const capped = filtered.slice(0, maxNotes);

	const results = capped.map((note) => lintAndFixNote(note, { rules, knownTargets: knownSet }));
	const changedCount = results.filter((r) => r.changed).length;
	const totalIssues = results.reduce((acc, r) => acc + r.issueCount, 0);
	const fixableIssues = results.reduce((acc, r) => acc + r.fixableCount, 0);
	const brokenLinkCount = results.reduce((acc, r) => acc + r.brokenLinkCount, 0);

	const summaryLines = [
		'# Vault Markdown Linter Summary',
		'',
		`Snapshot date: ${referenceDate} | Notes scanned: ${results.length} | Notes with fixes: ${changedCount} | Total issues: ${totalIssues} | Fixable: ${fixableIssues} | Broken links: ${brokenLinkCount}`,
	];
	for (const r of results.filter((item) => item.issueCount > 0).slice(0, 12)) {
		summaryLines.push(`- ${r.path}: ${r.issueCount} issues (${r.fixableCount} fixable, ${r.brokenLinkCount} broken links)`);
	}
	const summaryMarkdown = summaryLines.join('\n');

	let auditCsv = '';
	let lintReportMarkdown = '';
	if (isPro) {
		auditCsv = buildLintAuditCsv(results);
		const reportLines = [
			'# Vault Markdown Linter Audit Report',
			'',
			`Generated on ${referenceDate}.`,
			'',
			`- Notes scanned: ${results.length}`,
			`- Notes ready for auto-fix: ${changedCount}`,
			`- Total issues detected: ${totalIssues}`,
			`- Fixable style issues: ${fixableIssues}`,
			`- Broken wikilinks: ${brokenLinkCount}`,
			'',
			'## Note breakdown',
			'',
			'| Note | Issues | Fixable | Broken links |',
			'| --- | ---: | ---: | ---: |',
		];
		for (const r of results.filter((item) => item.issueCount > 0)) {
			reportLines.push(`| ${r.path} | ${r.issueCount} | ${r.fixableCount} | ${r.brokenLinkCount} |`);
		}
		lintReportMarkdown = reportLines.join('\n');
	}

	return {
		referenceDate,
		isPro,
		truncated,
		totalMatched,
		scannedCount: results.length,
		changedCount,
		totalIssues,
		fixableIssues,
		brokenLinkCount,
		results,
		summaryMarkdown,
		lintReportMarkdown,
		auditCsv,
	};
}
