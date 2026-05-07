import React from 'react';

// V4 model presets. Each preset assigns a model + thinking mode per pipeline stage.
// Models: deepseek-v4-pro (1.6T params, frontier), deepseek-v4-flash (284B, fast)
// Thinking modes: 'non-thinking' | 'thinking' | 'thinking-max'
export const PRESETS = {
  max_accuracy: {
    label: 'Max Accuracy',
    sub: 'V4-Pro Thinking-Max for hard stages · slowest, highest cost',
    badge: 'For final client-ready output',
    models: {
      theme:   { model: 'deepseek-v4-flash', thinkingMode: 'thinking' },
      links:   { model: 'deepseek-v4-pro',   thinkingMode: 'thinking' },
      density: { model: 'deepseek-v4-pro',   thinkingMode: 'thinking-max' },
      charts:  { model: 'deepseek-v4-pro',   thinkingMode: 'thinking' },
      title:   { model: 'deepseek-v4-flash', thinkingMode: 'non-thinking' },
    },
  },
  balanced: {
    label: 'Balanced (Recommended)',
    sub: 'V4-Pro Thinking for density + charts · V4-Flash for the rest',
    badge: 'Best price/quality ratio',
    models: {
      theme:   { model: 'deepseek-v4-flash', thinkingMode: 'non-thinking' },
      links:   { model: 'deepseek-v4-flash', thinkingMode: 'thinking' },
      density: { model: 'deepseek-v4-pro',   thinkingMode: 'thinking' },
      charts:  { model: 'deepseek-v4-pro',   thinkingMode: 'thinking' },
      title:   { model: 'deepseek-v4-flash', thinkingMode: 'non-thinking' },
    },
  },
  fast: {
    label: 'Fast & Cheap',
    sub: 'V4-Flash everywhere · drafts and previews',
    badge: 'Use for first-pass exploration',
    models: {
      theme:   { model: 'deepseek-v4-flash', thinkingMode: 'non-thinking' },
      links:   { model: 'deepseek-v4-flash', thinkingMode: 'non-thinking' },
      density: { model: 'deepseek-v4-flash', thinkingMode: 'thinking' },
      charts:  { model: 'deepseek-v4-flash', thinkingMode: 'non-thinking' },
      title:   { model: 'deepseek-v4-flash', thinkingMode: 'non-thinking' },
    },
  },
};

const STAGE_LABELS = {
  theme: 'Theme detection',
  links: 'Link insertion',
  density: 'Density rewrite',
  charts: 'Chart selection',
  title: 'Title extraction',
};

function stageBadgeColor(model, mode) {
  if (model === 'deepseek-v4-pro' && mode === 'thinking-max') return '#b8593a';
  if (model === 'deepseek-v4-pro') return '#c9a253';
  if (mode === 'thinking') return '#6b8e5a';
  return '#8a8578';
}

export default function SettingsPanel({ settings, onChange, onResetAll }) {
  const update = (field, val) => onChange({ ...settings, [field]: val });
  const currentPreset = PRESETS[settings.preset] || PRESETS.balanced;

  return (
    <div className="panel">
      <div className="panel-header">
        <div className="panel-title">⌘ <em>Configuration</em></div>
        <div className="panel-sub">DeepSeek V4 · stored locally</div>
      </div>

      <div className="field">
        <label className="label">DeepSeek API Key</label>
        <input
          type="password"
          className="input"
          placeholder="sk-..."
          value={settings.apiKey}
          onChange={(e) => update('apiKey', e.target.value)}
        />
        <div className="help">
          Get one at platform.deepseek.com. Stored in browser localStorage — sent only to api.deepseek.com.
        </div>
      </div>

      <div className="field">
        <label className="label">Model Preset</label>
        <div style={{ display: 'grid', gap: 8 }}>
          {Object.entries(PRESETS).map(([key, preset]) => (
            <label
              key={key}
              className="preset-option"
              style={{
                borderColor: settings.preset === key ? 'var(--gold)' : 'var(--rule)',
                background: settings.preset === key ? 'rgba(201, 162, 83, 0.06)' : 'transparent',
              }}
            >
              <input
                type="radio"
                name="preset"
                value={key}
                checked={settings.preset === key}
                onChange={() => update('preset', key)}
                style={{ marginRight: 12, marginTop: 4 }}
              />
              <div style={{ flex: 1 }}>
                <div style={{ fontFamily: 'var(--font-display)', fontSize: 15, fontWeight: 600 }}>
                  {preset.label}
                </div>
                <div style={{ fontFamily: 'var(--font-mono)', fontSize: 11, color: 'var(--paper-mute)', marginTop: 2 }}>
                  {preset.sub}
                </div>
                <div style={{ fontFamily: 'var(--font-mono)', fontSize: 10, color: 'var(--gold-bright)', marginTop: 4, fontStyle: 'italic' }}>
                  {preset.badge}
                </div>
              </div>
            </label>
          ))}
        </div>
      </div>

      {/* PER-STAGE MODEL TRANSPARENCY */}
      <div className="field" style={{ marginTop: 18, padding: 14, background: 'var(--ink-3)', border: '1px solid var(--rule-soft)' }}>
        <div className="label" style={{ marginBottom: 10 }}>
          ⓘ Models Used Per Stage — {currentPreset.label}
        </div>
        <div style={{ display: 'grid', gap: 6 }}>
          {Object.entries(currentPreset.models).map(([stage, cfg]) => {
            const color = stageBadgeColor(cfg.model, cfg.thinkingMode);
            const modelShort = cfg.model.replace('deepseek-v4-', 'V4-');
            return (
              <div key={stage} style={{ display: 'grid', gridTemplateColumns: '160px 1fr', alignItems: 'center', fontSize: 12, fontFamily: 'var(--font-mono)' }}>
                <div style={{ color: 'var(--paper-dim)' }}>{STAGE_LABELS[stage]}</div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <span style={{ padding: '2px 8px', background: color + '22', color, border: `1px solid ${color}`, borderRadius: 2, fontSize: 11, letterSpacing: '0.05em' }}>
                    {modelShort.toUpperCase()}
                  </span>
                  <span style={{ color: 'var(--paper-mute)', fontSize: 11 }}>{cfg.thinkingMode}</span>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      <div className="help" style={{ marginTop: 14, lineHeight: 1.7 }}>
        <strong>About accuracy:</strong> No LLM hits 100% on creative rewriting under constraints — that's a fundamental limitation, not a DeepSeek issue. The tool runs three verification passes after each density rewrite: (1) topic counts in range, (2) word count within +10% of original, (3) structure preserved (headings, lists, tables, code blocks unchanged). Anything that fails gets a red flag and a one-click retry.
      </div>

      {onResetAll && (
        <div style={{ marginTop: 18, paddingTop: 18, borderTop: '1px dashed var(--rule)' }}>
          <button className="btn-danger-strong" onClick={onResetAll}>
            ⚠ Reset Everything (clears all articles, links, topics, key)
          </button>
        </div>
      )}
    </div>
  );
}
