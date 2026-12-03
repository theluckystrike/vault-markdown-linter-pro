import type { WhatProFeature } from './license/github-obsidian';

export const PRO_FEATURES: WhatProFeature[] = [
	{
		id: 'batch-scale',
		line: 'Scan up to 5,000 Markdown notes per run instead of the 25-note free cap.',
		gate: {
			file: 'src/modal.ts',
			text: 'if (report.truncated && !isPro()) { proNotice(BATCH_SCALE_PRO_LEAD); }',
		},
	},
	{
		id: 'folder-autofix',
		line: 'Apply folder-wide auto-fix across all matched Markdown notes in one click.',
		gate: {
			file: 'src/main.ts',
			text: 'if (!isPro()) { proNotice(FOLDER_AUTOFIX_PRO_LEAD); return 0; }',
		},
	},
	{
		id: 'audit-export',
		line: 'Write RFC-4180 lint audit CSV and Markdown summary reports straight into your vault.',
		gate: {
			file: 'src/main.ts',
			text: 'if (!isPro()) { proNotice(REPORT_EXPORT_PRO_LEAD); return; }',
		},
	},
];
