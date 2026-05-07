import React, { useState } from 'react';

const EMPTY_SITE = {
  name: '',
  domain: '',
  niche: '',
  audience: '',
  tone: 'editorial',
  visual_preference: '',
  primary_intent: 'informational',
};

const TONE_OPTIONS = ['editorial', 'tutorial', 'reference', 'analytical', 'conversational', 'promotional'];
const INTENT_OPTIONS = ['informational', 'commercial', 'transactional', 'navigational'];

export default function WebsiteEditor({ websites, onChange }) {
  const [editingIdx, setEditingIdx] = useState(websites.length === 0 ? 0 : null);
  const [draft, setDraft] = useState(websites.length === 0 ? { ...EMPTY_SITE } : null);

  const startAdd = () => {
    setEditingIdx(websites.length);
    setDraft({ ...EMPTY_SITE });
  };

  const startEdit = (idx) => {
    setEditingIdx(idx);
    setDraft({ ...websites[idx] });
  };

  const saveDraft = () => {
    if (!draft.name.trim() || !draft.niche.trim()) {
      alert('Website name and niche are required.');
      return;
    }
    const next = [...websites];
    if (editingIdx >= websites.length) {
      next.push(draft);
    } else {
      next[editingIdx] = draft;
    }
    onChange(next);
    setEditingIdx(null);
    setDraft(null);
  };

  const cancelDraft = () => {
    setEditingIdx(null);
    setDraft(null);
  };

  const removeSite = (idx) => {
    if (!confirm(`Remove "${websites[idx].name}"? Articles assigned to this site will fall back to auto-detection.`)) return;
    onChange(websites.filter((_, i) => i !== idx));
    if (editingIdx === idx) {
      setEditingIdx(null);
      setDraft(null);
    }
  };

  const updateDraft = (field, val) => setDraft({ ...draft, [field]: val });

  return (
    <div className="panel">
      <div className="panel-header">
        <div className="panel-title">⌬ <em>Website Roster</em></div>
        <div className="panel-sub">{websites.length} site{websites.length === 1 ? '' : 's'} defined · stored locally</div>
      </div>

      <div className="help" style={{ marginBottom: 16 }}>
        Define each website you write for once — niche, audience, visual style. The website profile is used <strong>only to inform chart selection</strong>: DeepSeek picks chart types and styling that fit this publication's visual identity. The article rewrite (links, density, structure) is driven by the article itself, not the website profile.
      </div>

      {/* Existing sites */}
      {websites.map((site, i) => {
        if (editingIdx === i) return null; // shown in edit form below
        return (
          <div key={i} className="website-card">
            <div className="website-card-head">
              <div>
                <div className="website-card-name">{site.name}</div>
                <div className="website-card-domain">{site.domain || '(no domain)'}</div>
              </div>
              <div className="btn-row" style={{ gap: 6 }}>
                <button className="btn btn-ghost" style={{ fontSize: 9, padding: '5px 9px' }} onClick={() => startEdit(i)}>✎ Edit</button>
                <button className="btn-danger" onClick={() => removeSite(i)}>✕</button>
              </div>
            </div>
            <div className="website-card-niche"><em>{site.niche}</em></div>
            <div className="website-card-meta">
              {site.audience && <span>{site.audience}</span>}
              {site.tone && <span>· {site.tone}</span>}
              {site.primary_intent && <span>· intent: {site.primary_intent}</span>}
            </div>
          </div>
        );
      })}

      {/* Edit/Add form */}
      {draft && (
        <div className="website-edit-form">
          <div className="section-rule">
            {editingIdx >= websites.length ? '+ Add Website' : `✎ Edit: ${websites[editingIdx]?.name || ''}`}
          </div>

          <div className="field-row">
            <div>
              <label className="label">Website Name *</label>
              <input
                className="input"
                placeholder="e.g. Back to Front Show"
                value={draft.name}
                onChange={(e) => updateDraft('name', e.target.value)}
              />
            </div>
            <div>
              <label className="label">Domain</label>
              <input
                className="input"
                placeholder="e.g. backtofrontshow.com"
                value={draft.domain}
                onChange={(e) => updateDraft('domain', e.target.value)}
              />
            </div>
          </div>

          <div className="section-rule" style={{ marginTop: 18 }}>
            ◆ Chart Guidance — these fields shape how DeepSeek picks visualizations
          </div>

          <div className="field">
            <label className="label">Niche *</label>
            <input
              className="input"
              placeholder="e.g. Podcast analytics & creator-economy blog"
              value={draft.niche}
              onChange={(e) => updateDraft('niche', e.target.value)}
            />
            <div className="help">2-8 words describing what the site is about. Steers chart type choice (e.g., a finance niche gets different chart picks than a podcasting one).</div>
          </div>

          <div className="field">
            <label className="label">Target Audience</label>
            <input
              className="input"
              placeholder="e.g. Podcast creators looking to grow listeners"
              value={draft.audience}
              onChange={(e) => updateDraft('audience', e.target.value)}
            />
            <div className="help">Helps the chart selector decide between technical-looking and accessible-looking visualizations.</div>
          </div>

          <div className="field-row">
            <div>
              <label className="label">Editorial Tone</label>
              <select className="select" value={draft.tone} onChange={(e) => updateDraft('tone', e.target.value)}>
                {TONE_OPTIONS.map((t) => <option key={t} value={t}>{t}</option>)}
              </select>
            </div>
            <div>
              <label className="label">Primary Search Intent</label>
              <select className="select" value={draft.primary_intent} onChange={(e) => updateDraft('primary_intent', e.target.value)}>
                {INTENT_OPTIONS.map((t) => <option key={t} value={t}>{t}</option>)}
              </select>
            </div>
          </div>

          <div className="field">
            <label className="label">Visual / Chart Preference</label>
            <input
              className="input"
              placeholder="e.g. data-rich charts with a podcasting aesthetic, warm palette"
              value={draft.visual_preference}
              onChange={(e) => updateDraft('visual_preference', e.target.value)}
            />
            <div className="help">Free text — describes the visual identity DeepSeek should target.</div>
          </div>

          <div className="btn-row" style={{ marginTop: 10 }}>
            <button className="btn btn-primary" onClick={saveDraft}>✓ Save</button>
            <button className="btn btn-ghost" onClick={cancelDraft}>Cancel</button>
          </div>
        </div>
      )}

      {!draft && (
        <div style={{ marginTop: 14 }}>
          <button className="btn btn-ghost" onClick={startAdd}>+ Add Website</button>
        </div>
      )}
    </div>
  );
}
