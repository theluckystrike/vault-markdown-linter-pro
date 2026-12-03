import { PluginSettingTab, type App, type Setting, type SettingDefinitionItem } from 'obsidian';
import { helloSettingItems } from './hello/settings';
import {
	proNoticeKind,
	renderProValueCard,
	sponsorsSettingItemsWithWhatPro,
} from './license/github-obsidian';
import { DEFAULT_RULES, type LinterRuleConfig } from './engine';
import type VaultMarkdownLinterProPlugin from './main';
import { PLUGIN_ID, PRO_UI } from './pro';

export interface VaultMarkdownLinterSettings extends LinterRuleConfig {
	scopeFolder: string;
	exportFolder: string;
}

export const DEFAULT_SETTINGS: VaultMarkdownLinterSettings = {
	...DEFAULT_RULES,
	scopeFolder: '',
	exportFolder: 'Lint-Reports',
};

export function normalizeSettings(
	raw: Partial<VaultMarkdownLinterSettings> | null | undefined,
): VaultMarkdownLinterSettings {
	return {
		scopeFolder: typeof raw?.scopeFolder === 'string' ? raw.scopeFolder.trim() : '',
		exportFolder:
			typeof raw?.exportFolder === 'string' && raw.exportFolder.trim()
				? raw.exportFolder.trim()
				: DEFAULT_SETTINGS.exportFolder,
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

export class VaultMarkdownLinterSettingTab extends PluginSettingTab {
	private plugin: VaultMarkdownLinterProPlugin;

	constructor(app: App, plugin: VaultMarkdownLinterProPlugin) {
		super(app, plugin);
		this.plugin = plugin;
	}

	getSettingDefinitions(): SettingDefinitionItem[] {
		return [
			...(this.plugin.hello ? helloSettingItems(this.plugin.hello) : []),
			{
				name: 'Linter scope and rules',
				items: [
					{
						name: 'Scope folder',
						desc: 'Optional folder path to restrict batch scanning and auto-fix.',
						control: { type: 'text', key: 'scopeFolder', placeholder: 'Notes' },
					},
					{
						name: 'Export folder',
						desc: 'Vault folder where Pro writes lint audit Markdown and CSV files.',
						control: { type: 'text', key: 'exportFolder', placeholder: 'Lint-Reports' },
					},
					{
						name: 'Remove trailing whitespace',
						desc: 'Strip trailing spaces and tabs outside fenced code blocks.',
						control: { type: 'toggle', key: 'trailingWhitespace' },
					},
					{
						name: 'Require heading space',
						desc: 'Insert a space after heading hashes such as ##Heading.',
						control: { type: 'toggle', key: 'headingSpace' },
					},
					{
						name: 'Collapse consecutive blank lines',
						desc: 'Limit repeated empty lines to a single blank line.',
						control: { type: 'toggle', key: 'consecutiveBlankLines' },
					},
					{
						name: 'Normalize list markers',
						desc: 'Convert * and + unordered list bullets to -.',
						control: { type: 'toggle', key: 'listMarkerStyle' },
					},
					{
						name: 'Sort YAML frontmatter keys',
						desc: 'Order top-level frontmatter properties alphabetically.',
						control: { type: 'toggle', key: 'yamlKeyOrder' },
					},
					{
						name: 'Insert missing YAML title',
						desc: 'Add a title property from the note filename when missing.',
						control: { type: 'toggle', key: 'yamlMissingTitle' },
					},
					{
						name: 'Check broken wikilinks',
						desc: 'Flag unresolved wikilinks and simplify redundant [[A|A]] aliases.',
						control: { type: 'toggle', key: 'brokenWikilinkCheck' },
					},
				],
			},
			{
				name: 'Pro catalog value',
				visible: () => !this.plugin.pro || proNoticeKind(this.plugin.pro) === 'pitch',
				render: (setting: Setting) => {
					setting.settingEl.empty();
					renderProValueCard(setting.settingEl, {
						pluginId: PLUGIN_ID,
						surface: 'settings',
						detail: PRO_UI.proSummary,
					});
				},
			},
			...(this.plugin.pro
				? sponsorsSettingItemsWithWhatPro(this.plugin.pro, PRO_UI, () => this.plugin.openWhatPro())
				: []),
		];
	}

	getControlValue(key: string): unknown {
		return (this.plugin.settings as unknown as Record<string, unknown>)[key];
	}

	async setControlValue(key: string, value: unknown): Promise<void> {
		const next: Record<string, unknown> = { ...this.plugin.settings, [key]: value };
		this.plugin.settings = normalizeSettings(next);
		await this.plugin.saveSettings();
	}
}
