import { describe, expect, it } from 'vitest';
import {
	buildLintAuditCsv,
	buildLintBatchReport,
	buildUnifiedDiff,
	FREE_MAX_NOTES,
	lintAndFixNote,
	normalizeRules,
	type LinterSourceNote,
} from '../src/engine';

function makeNote(path: string, title: string, content: string, folder = 'Notes'): LinterSourceNote {
	return { path, title, folder, content };
}

describe('lintAndFixNote Markdown rules', () => {
	it('removes trailing whitespace and normalizes heading spacing', () => {
		const res = lintAndFixNote(makeNote('Notes/a.md', 'A', '##Heading   \nBody text  \n'));
		expect(res.changed).toBe(true);
		expect(res.fixedContent).toBe('## Heading\nBody text\n');
		expect(res.issues.some((i) => i.rule === 'heading-space')).toBe(true);
		expect(res.issues.some((i) => i.rule === 'trailing-whitespace')).toBe(true);
	});

	it('collapses consecutive blank lines to a single blank line', () => {
		const res = lintAndFixNote(makeNote('Notes/a.md', 'A', 'Line 1\n\n\n\nLine 2\n'));
		expect(res.fixedContent).toBe('Line 1\n\nLine 2\n');
		expect(res.issues.filter((i) => i.rule === 'consecutive-blank-lines').length).toBe(2);
	});

	it('normalizes * and + list markers to -', () => {
		const res = lintAndFixNote(makeNote('Notes/a.md', 'A', '* Item 1\n  + Nested\n- Kept\n'));
		expect(res.fixedContent).toBe('- Item 1\n  - Nested\n- Kept\n');
		expect(res.issues.filter((i) => i.rule === 'list-marker-style').length).toBe(2);
	});

	it('preserves content inside fenced code blocks verbatim', () => {
		const raw = '```md\n##NoSpace   \n* keep star\n\n\n```\n';
		const res = lintAndFixNote(makeNote('Notes/code.md', 'Code', raw));
		expect(res.changed).toBe(false);
		expect(res.fixedContent).toBe(raw);
	});

	it('ensures a single final newline at end of file', () => {
		const res = lintAndFixNote(makeNote('Notes/eof.md', 'EOF', '# Title\nHello'));
		expect(res.fixedContent).toBe('# Title\nHello\n');
		expect(res.issues.some((i) => i.rule === 'final-newline')).toBe(true);
	});

	it('respects disabled rules cleanly', () => {
		const res = lintAndFixNote(makeNote('Notes/off.md', 'Off', '##NoSpace\n* Star\n'), {
			rules: { headingSpace: false, listMarkerStyle: false },
		});
		expect(res.changed).toBe(false);
		expect(res.issueCount).toBe(0);
	});
});

describe('YAML frontmatter rules', () => {
	it('sorts top-level YAML keys alphabetically and preserves multi-line arrays', () => {
		const raw = '---\ntags:\n  - dev\n  - ops\nauthor: Alex\ntitle: Guide\n---\nBody\n';
		const res = lintAndFixNote(makeNote('Notes/guide.md', 'Guide', raw));
		expect(res.fixedContent).toBe('---\nauthor: Alex\ntags:\n  - dev\n  - ops\ntitle: Guide\n---\nBody\n');
		expect(res.issues.some((i) => i.rule === 'yaml-key-order')).toBe(true);
	});

	it('inserts missing title property from note basename', () => {
		const raw = '---\nstatus: draft\n---\nBody\n';
		const res = lintAndFixNote(makeNote('Notes/spec.md', 'System Spec', raw));
		expect(res.fixedContent).toContain('title: System Spec');
		expect(res.issues.some((i) => i.rule === 'yaml-missing-title')).toBe(true);
	});
});

describe('wikilink checks and unified diff', () => {
	it('simplifies redundant [[Target|Target]] aliases', () => {
		const res = lintAndFixNote(makeNote('Notes/a.md', 'A', 'See [[Roadmap|Roadmap]].\n'), {
			knownTargets: new Set(['roadmap']),
		});
		expect(res.fixedContent).toBe('See [[Roadmap]].\n');
		expect(res.brokenLinkCount).toBe(0);
	});

	it('flags broken wikilinks whose target does not exist', () => {
		const res = lintAndFixNote(makeNote('Notes/a.md', 'A', 'See [[MissingNote]] and [[Existing]].\n'), {
			knownTargets: new Set(['existing']),
		});
		expect(res.brokenLinkCount).toBe(1);
		expect(res.issues.some((i) => i.message.includes('MissingNote'))).toBe(true);
	});

	it('builds unified diff hunks only when content changes', () => {
		expect(buildUnifiedDiff('a\n', 'a\n', 'x.md')).toBe('');
		const diff = buildUnifiedDiff('##Hi\n', '## Hi\n', 'x.md');
		expect(diff).toContain('--- x.md');
		expect(diff).toContain('- ##Hi');
		expect(diff).toContain('+ ## Hi');
	});
});

describe('buildLintBatchReport and Pro gates', () => {
	it('scopes scanning by folder and aggregates counts', () => {
		const report = buildLintBatchReport({
			notes: [
				makeNote('Docs/a.md', 'A', '##Bad\n', 'Docs'),
				makeNote('Other/b.md', 'B', '##AlsoBad\n', 'Other'),
			],
			scopeFolder: 'Docs',
			referenceDate: '2026-12-03',
		});
		expect(report.scannedCount).toBe(1);
		expect(report.changedCount).toBe(1);
		expect(report.totalIssues).toBe(1);
	});

	it('enforces Free 25-note cap and hides Pro exports for Free users', () => {
		const notes: LinterSourceNote[] = Array.from({ length: FREE_MAX_NOTES + 5 }, (_, i) =>
			makeNote(`Notes/n${i}.md`, `N${i}`, '##Bad\n'),
		);
		const report = buildLintBatchReport({ notes, referenceDate: '2026-12-03', isPro: false });
		expect(report.truncated).toBe(true);
		expect(report.scannedCount).toBe(FREE_MAX_NOTES);
		expect(report.auditCsv).toBe('');
		expect(report.lintReportMarkdown).toBe('');
	});

	it('generates RFC-4180 audit CSV and Markdown report for Pro users', () => {
		const report = buildLintBatchReport({
			notes: [makeNote('Notes/a.md', 'A', '##Bad\nSee [[Missing]]\n')],
			referenceDate: '2026-12-03',
			isPro: true,
		});
		expect(report.auditCsv).toContain('Path,Line,Rule,Severity,Fixable,Message');
		expect(report.auditCsv).toContain('heading-space');
		expect(report.lintReportMarkdown).toContain('# Vault Markdown Linter Audit Report');
		expect(report.lintReportMarkdown).toContain('| Notes/a.md |');
	});

	it('escapes quotes and commas in CSV messages', () => {
		const csv = buildLintAuditCsv([
			{
				path: 'Notes/a,b.md',
				title: 'A',
				changed: false,
				issueCount: 1,
				fixableCount: 0,
				brokenLinkCount: 1,
				issues: [
					{
						rule: 'broken-wikilink-check',
						severity: 'error',
						line: 1,
						message: 'Broken "link", check target',
						fixable: false,
					},
				],
				fixedContent: '',
				diffPreview: '',
			},
		]);
		expect(csv).toContain('"Notes/a,b.md"');
		expect(csv).toContain('"Broken ""link"", check target"');
	});

	it('normalizes partial rule objects with defaults', () => {
		const rules = normalizeRules({ yamlKeyOrder: false });
		expect(rules.yamlKeyOrder).toBe(false);
		expect(rules.headingSpace).toBe(true);
	});
});
