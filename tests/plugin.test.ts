// @vitest-environment happy-dom
import { describe, expect, it, vi } from 'vitest';
import { App, type PluginManifest } from 'obsidian';
import VaultMarkdownLinterProPlugin from '../src/main';
import { buildLintBatchReport } from '../src/engine';
import { renderLintDashboard } from '../src/modal';
import { normalizeSettings } from '../src/settings';
import { MONTHLY_SPONSOR_URL, ONE_TIME_SPONSOR_URL, PRO_UI, SPONSORS } from '../src/pro';
import { whatProFeatures } from '../src/what-pro';

const MANIFEST: PluginManifest = {
	id: 'vault-markdown-linter-pro',
	name: 'Vault Markdown Linter Pro',
	version: '1.0.0',
	minAppVersion: '1.13.4',
	description: 'Vault Markdown Linter Pro',
	author: 'Michael Lip',
	isDesktopOnly: false,
};

describe('VaultMarkdownLinterProPlugin', () => {
	it('aligns Pro thresholds and native tier URLs from Day 1', () => {
		expect(SPONSORS.minMonthlyUsd).toBe(9);
		expect(SPONSORS.oneTimeUsd).toBe(29);
		expect(PRO_UI.priceText).toBe('$29 once or $9 a month');
		expect(ONE_TIME_SPONSOR_URL).toContain('tier_id=690565');
		expect(MONTHLY_SPONSOR_URL).toContain('tier_id=690564');
	});

	it('normalizes linter settings safely', () => {
		const s = normalizeSettings({
			scopeFolder: ' Docs ',
			exportFolder: '',
			yamlKeyOrder: false,
		});
		expect(s.scopeFolder).toBe('Docs');
		expect(s.exportFolder).toBe('Lint-Reports');
		expect(s.yamlKeyOrder).toBe(false);
		expect(s.headingSpace).toBe(true);
	});

	it('loads and unloads commands and code block processor cleanly', async () => {
		const app = new App();
		const plugin = new VaultMarkdownLinterProPlugin(app, MANIFEST);
		const cmdSpy = vi.spyOn(plugin, 'addCommand');
		const cbSpy = vi.spyOn(plugin, 'registerMarkdownCodeBlockProcessor');
		await plugin.onload();
		expect(cmdSpy).toHaveBeenCalled();
		expect(cbSpy).toHaveBeenCalledWith('vault-markdown-linter-pro', expect.any(Function));
		plugin.onunload();
		expect(plugin.pro).toBeNull();
	});

	it('renders KPI cards, issue cards, and diff previews into the DOM', () => {
		const report = buildLintBatchReport({
			notes: [{ path: 'Notes/a.md', title: 'A', content: '##Heading\n* Star\n' }],
			referenceDate: '2026-12-03',
		});
		const host = document.createElement('div');
		renderLintDashboard(host, report);
		expect(host.querySelectorAll('.vml-kpi-card').length).toBe(4);
		expect(host.querySelectorAll('.vml-note-card').length).toBe(1);
		expect(host.querySelector('.vml-diff')).not.toBeNull();
	});

	it('renders clean empty state when no issues exist', () => {
		const report = buildLintBatchReport({
			notes: [{ path: 'Notes/clean.md', title: 'Clean', content: '# Clean\n' }],
			referenceDate: '2026-12-03',
		});
		const host = document.createElement('div');
		renderLintDashboard(host, report);
		expect(host.querySelector('.vml-empty')).not.toBeNull();
	});

	it('renders What Pro adds demo panels without throwing', () => {
		const features = whatProFeatures();
		expect(features.length).toBe(3);
		for (const f of features) {
			const el = document.createElement('div');
			f.demo(el);
			expect(el.textContent?.length).toBeGreaterThan(10);
		}
	});
});
