import { Modal, Notice, Plugin, normalizePath } from 'obsidian';
import type { SponsorsManager } from './license/index';
import { WHAT_PRO_TITLE, createGitHubSponsors } from './license/github-obsidian';
import { setupHello, type HelloController } from './hello/index';
import {
	buildLintBatchReport,
	lintAndFixNote,
	type LintBatchReport,
	type LinterSourceNote,
} from './engine';
import { renderLintDashboard, VaultMarkdownLinterModal } from './modal';
import {
	bindPro,
	bindWhatPro,
	FOLDER_AUTOFIX_PRO_LEAD,
	isPro,
	openUpgradePage,
	proNotice,
	REPORT_EXPORT_PRO_LEAD,
	resetPro,
	SPONSORS,
	UPGRADE_COMMAND_ID,
	UPGRADE_COMMAND_NAME,
} from './pro';
import {
	DEFAULT_SETTINGS,
	normalizeSettings,
	VaultMarkdownLinterSettingTab,
	type VaultMarkdownLinterSettings,
} from './settings';
import { openWhatPro } from './what-pro';
import whatsNew from './whats-new.json';

const PRO_TICK_MS = 60 * 60 * 1000;

export default class VaultMarkdownLinterProPlugin extends Plugin {
	settings: VaultMarkdownLinterSettings = { ...DEFAULT_SETTINGS };
	pro: SponsorsManager | null = null;
	hello: HelloController | null = null;
	private settingTab: VaultMarkdownLinterSettingTab | null = null;
	readonly openModals = new Set<Modal>();

	async onload(): Promise<void> {
		this.hello = setupHello(this, whatsNew);
		await this.loadSettings();

		const pro = createGitHubSponsors(this.app, this.manifest.id, SPONSORS, this);
		pro.init();
		this.pro = pro;
		bindPro(pro);
		bindWhatPro(() => this.openWhatPro());
		this.register(
			pro.onChange(() => {
				this.settingTab?.update();
			}),
		);

		this.settingTab = new VaultMarkdownLinterSettingTab(this.app, this);
		this.addSettingTab(this.settingTab);

		this.addRibbonIcon('check-square', 'Open Markdown linter studio', () => {
			this.openLinterModal();
		});

		this.addCommand({
			id: 'open-markdown-linter',
			name: 'Open Markdown linter studio',
			callback: () => {
				this.openLinterModal();
			},
		});

		this.addCommand({
			id: 'fix-active-note',
			name: 'Auto-fix active Markdown note',
			callback: () => {
				void this.fixActiveNote();
			},
		});

		this.addCommand({
			id: 'folder-wide-auto-fix',
			name: 'Run folder-wide auto-fix across vault',
			callback: () => {
				void this.runFolderAutoFix();
			},
		});

		this.addCommand({
			id: 'export-lint-audit-report',
			name: 'Export lint audit Markdown and CSV report to vault',
			callback: () => {
				void this.exportAuditReportToVault();
			},
		});

		this.addCommand({
			id: UPGRADE_COMMAND_ID,
			name: UPGRADE_COMMAND_NAME,
			callback: () => {
				openUpgradePage('command');
			},
		});

		this.addCommand({
			id: 'what-pro-adds',
			name: WHAT_PRO_TITLE,
			callback: () => {
				this.openWhatPro();
			},
		});

		this.registerMarkdownCodeBlockProcessor('vault-markdown-linter-pro', async (source, el) => {
			const folder = source.trim() || undefined;
			const report = await this.evaluateCurrentVault(folder);
			renderLintDashboard(el, report);
		});

		this.registerInterval(
			window.setInterval(() => {
				void this.pro?.refresh();
			}, PRO_TICK_MS),
		);
	}

	onunload(): void {
		for (const modal of [...this.openModals]) {
			modal.close();
		}
		this.openModals.clear();
		resetPro();
		this.pro = null;
		this.hello = null;
		this.settingTab = null;
	}

	openWhatPro(): void {
		const modal = openWhatPro(this.app, this.pro, this.manifest.id, this.manifest.name);
		this.openModals.add(modal);
	}

	openLinterModal(): void {
		const modal = new VaultMarkdownLinterModal(this.app, this);
		modal.open();
	}

	async collectVaultNotes(): Promise<LinterSourceNote[]> {
		const files = this.app.vault.getMarkdownFiles();
		const notes: LinterSourceNote[] = [];
		for (const file of files) {
			const content = await this.app.vault.cachedRead(file);
			const folder = file.path.includes('/')
				? file.path.slice(0, file.path.lastIndexOf('/'))
				: '';
			notes.push({
				path: file.path,
				title: file.basename,
				folder,
				content,
			});
		}
		return notes;
	}

	async evaluateCurrentVault(overrideFolder?: string): Promise<LintBatchReport> {
		const notes = await this.collectVaultNotes();
		return buildLintBatchReport({
			notes,
			scopeFolder: overrideFolder ?? this.settings.scopeFolder,
			rules: this.settings,
			referenceDate: new Date().toISOString().slice(0, 10),
			isPro: isPro(),
		});
	}

	async fixActiveNote(): Promise<boolean> {
		const file = this.app.workspace.getActiveFile();
		if (!file) {
			new Notice('No active Markdown note to fix.');
			return false;
		}
		const content = await this.app.vault.read(file);
		const known = new Set<string>(
			this.app.vault.getMarkdownFiles().flatMap((f) => [
				f.basename.toLowerCase(),
				f.path.replace(/\.md$/i, '').toLowerCase(),
			]),
		);
		const result = lintAndFixNote(
			{ path: file.path, title: file.basename, content },
			{ rules: this.settings, knownTargets: known },
		);
		if (!result.changed) {
			new Notice(`${file.basename} already matches your lint rules.`);
			return false;
		}
		await this.app.vault.modify(file, result.fixedContent);
		new Notice(`Fixed ${result.fixableCount} issues in ${file.basename}.`);
		return true;
	}

	async copyLintSummary(): Promise<void> {
		const report = await this.evaluateCurrentVault();
		await navigator.clipboard.writeText(report.summaryMarkdown);
		new Notice(`Copied lint summary for ${report.scannedCount} notes.`);
	}

	async runFolderAutoFix(): Promise<number> {
		if (!isPro()) { proNotice(FOLDER_AUTOFIX_PRO_LEAD); return 0; }
		const report = await this.evaluateCurrentVault();
		let modified = 0;
		for (const res of report.results) {
			if (!res.changed) continue;
			const file = this.app.vault.getMarkdownFiles().find((f) => f.path === res.path);
			if (!file) continue;
			await this.app.vault.modify(file, res.fixedContent);
			modified += 1;
		}
		new Notice(`Auto-fixed ${modified} notes across your vault.`);
		return modified;
	}

	async exportAuditReportToVault(): Promise<void> {
		if (!isPro()) { proNotice(REPORT_EXPORT_PRO_LEAD); return; }
		const report = await this.evaluateCurrentVault();
		const folder = normalizePath(this.settings.exportFolder || DEFAULT_SETTINGS.exportFolder);
		const adapter = this.app.vault.adapter;
		if (!(await adapter.exists(folder))) {
			await this.app.vault.createFolder(folder);
		}
		const stamp = new Date().toISOString().slice(0, 10);
		await adapter.write(
			normalizePath(`${folder}/lint-audit-${stamp}.md`),
			report.lintReportMarkdown,
		);
		await adapter.write(
			normalizePath(`${folder}/lint-audit-${stamp}.csv`),
			report.auditCsv,
		);
		new Notice(`Exported lint audit Markdown and CSV files to ${folder}.`);
	}

	async loadSettings(): Promise<void> {
		const loaded = (await this.loadData()) as Partial<VaultMarkdownLinterSettings> | null;
		this.settings = normalizeSettings(loaded);
	}

	async saveSettings(): Promise<void> {
		await this.saveData(this.settings);
	}
}
