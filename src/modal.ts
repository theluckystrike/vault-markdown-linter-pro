import { Modal, type App } from 'obsidian';
import { FREE_MAX_NOTES, type LintBatchReport } from './engine';
import type VaultMarkdownLinterProPlugin from './main';
import { BATCH_SCALE_PRO_LEAD, isPro, proNotice } from './pro';

export function renderLintDashboard(container: HTMLElement, report: LintBatchReport): void {
	container.empty();
	const root = container.createDiv({ cls: 'vml-root' });

	const header = root.createDiv({ cls: 'vml-header' });
	header.createEl('h3', { text: 'Vault Markdown Linter', cls: 'vml-title' });
	header.createSpan({ text: `Snapshot ${report.referenceDate}`, cls: 'vml-subtitle' });

	if (report.truncated) {
		root.createDiv({
			cls: 'vml-banner',
			text: `Showing free cap (${FREE_MAX_NOTES} notes) out of ${report.totalMatched} matched notes.`,
		});
	}

	const kpiGrid = root.createDiv({ cls: 'vml-kpi-grid' });
	const kpis: Array<[string, string]> = [
		['Notes scanned', String(report.scannedCount)],
		['Total issues', String(report.totalIssues)],
		['Fixable issues', String(report.fixableIssues)],
		['Broken links', String(report.brokenLinkCount)],
	];
	for (const [label, value] of kpis) {
		const card = kpiGrid.createDiv({ cls: 'vml-kpi-card' });
		card.createDiv({ cls: 'vml-kpi-label', text: label });
		card.createDiv({ cls: 'vml-kpi-value', text: value });
	}

	const flagged = report.results.filter((r) => r.issueCount > 0);
	if (flagged.length === 0) {
		root.createDiv({
			cls: 'vml-empty',
			text: 'All scanned Markdown notes passed every enabled lint rule.',
		});
		return;
	}

	const list = root.createDiv({ cls: 'vml-note-list' });
	for (const item of flagged.slice(0, 12)) {
		const card = list.createDiv({ cls: 'vml-note-card' });
		const top = card.createDiv({ cls: 'vml-card-top' });
		top.createEl('strong', { text: item.path });
		const badgeCls =
			item.brokenLinkCount > 0
				? 'vml-badge vml-badge-error'
				: 'vml-badge vml-badge-warn';
		top.createSpan({
			cls: badgeCls,
			text: `${item.issueCount} issues`,
		});
		card.createDiv({
			cls: 'vml-card-meta',
			text: `Fixable: ${item.fixableCount} | Broken links: ${item.brokenLinkCount}`,
		});
		if (item.diffPreview) {
			card.createEl('pre', { cls: 'vml-diff', text: item.diffPreview.slice(0, 400) });
		}
	}
}

export class VaultMarkdownLinterModal extends Modal {
	private plugin: VaultMarkdownLinterProPlugin;
	private boardHost: HTMLElement | null = null;

	constructor(app: App, plugin: VaultMarkdownLinterProPlugin) {
		super(app);
		this.plugin = plugin;
	}

	onOpen(): void {
		this.plugin.openModals.add(this);
		const { contentEl } = this;
		contentEl.empty();

		const toolbar = contentEl.createDiv({ cls: 'vml-toolbar' });

		const activeBtn = toolbar.createEl('button', { text: 'Fix active note' });
		activeBtn.addEventListener('click', () => {
			void this.plugin.fixActiveNote().then(() => this.refresh());
		});

		const copyBtn = toolbar.createEl('button', { text: 'Copy summary' });
		copyBtn.addEventListener('click', () => {
			void this.plugin.copyLintSummary();
		});

		const batchBtn = toolbar.createEl('button', { text: 'Folder auto-fix (Pro)', cls: 'mod-cta' });
		batchBtn.addEventListener('click', () => {
			void this.plugin.runFolderAutoFix().then(() => this.refresh());
		});

		const exportBtn = toolbar.createEl('button', { text: 'Export audit report (Pro)' });
		exportBtn.addEventListener('click', () => {
			void this.plugin.exportAuditReportToVault();
		});

		this.boardHost = contentEl.createDiv();
		void this.refresh();
	}

	async refresh(): Promise<void> {
		if (!this.boardHost) return;
		const report = await this.plugin.evaluateCurrentVault();
		if (report.truncated && !isPro()) { proNotice(BATCH_SCALE_PRO_LEAD); }
		renderLintDashboard(this.boardHost, report);
	}

	onClose(): void {
		this.plugin.openModals.delete(this);
		this.contentEl.empty();
	}
}
