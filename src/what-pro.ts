import type { App } from 'obsidian';
import type { SponsorsManager } from './license/index';
import {
	showWhatProAdds,
	type WhatProDemoFeature,
	type WhatProModal,
} from './license/github-obsidian';
import { buildLintBatchReport, type LinterSourceNote } from './engine';
import { PRO_UI, SPONSORS } from './pro';
import { PRO_FEATURES } from './pro-features';

const SAMPLE_NOTES: LinterSourceNote[] = [
	{
		path: 'Notes/Architecture.md',
		title: 'Architecture',
		folder: 'Notes',
		content: '---\nz_owner: Alex\na_status: draft\n---\n##Overview\n* Bullet one   \n\n\nSee [[MissingDoc]]',
	},
];

function demoText(el: HTMLElement, label: string, body: string): void {
	el.createEl('p', { text: label, cls: 'setting-item-description' });
	el.createEl('pre', { text: body });
}

const DEMOS: Record<string, WhatProDemoFeature['demo']> = {
	'batch-scale': (el) => {
		demoText(
			el,
			'Scan up to 5,000 Markdown notes in one batch across your entire vault.',
			'Free cap: 25 notes | Pro cap: 5,000 notes',
		);
	},
	'folder-autofix': (el) => {
		const report = buildLintBatchReport({
			notes: SAMPLE_NOTES,
			referenceDate: '2026-12-03',
			isPro: true,
		});
		demoText(
			el,
			'Dry-run unified diff applied across folders in one click with Pro.',
			report.results[0]?.diffPreview ?? 'No changes',
		);
	},
	'audit-export': (el) => {
		const report = buildLintBatchReport({
			notes: SAMPLE_NOTES,
			referenceDate: '2026-12-03',
			isPro: true,
		});
		demoText(el, 'RFC-4180 lint audit CSV exported straight into your vault.', report.auditCsv);
	},
};

export function whatProFeatures(): WhatProDemoFeature[] {
	return PRO_FEATURES.map((f) => ({
		...f,
		demo: DEMOS[f.id] ?? ((el: HTMLElement) => void el.createEl('p', { text: f.line })),
	}));
}

export function openWhatPro(
	app: App,
	pro: SponsorsManager | null,
	pluginId: string,
	pluginName: string,
): WhatProModal {
	return showWhatProAdds(
		app,
		pro,
		{
			pluginId,
			pluginName,
			features: whatProFeatures(),
			priceText: PRO_UI.priceText,
		},
		SPONSORS,
	);
}
