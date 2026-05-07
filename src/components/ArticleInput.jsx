import React, { useState } from 'react';
import { wordCount } from '../lib/pipeline.js';

export default function ArticleInput({ articles, onChange, websites }) {
  const [activeIdx, setActiveIdx] = useState(0);

  const updateArticle = (idx, field, value) => {
    const next = articles.map((a, i) => (i === idx ? { ...a, [field]: value } : a));
    onChange(next);
  };

  const clearThisArticle = () => {
    if (!confirm(`Clear Article ${activeIdx + 1}? This will remove the title, content, and website assignment.`)) return;
    const next = articles.map((a, i) => (i === activeIdx ? { slug: '', content: '', websiteId: '' } : a));
    onChange(next);
  };

  const clearAll = () => {
    if (!confirm('Clear all 5 articles? This cannot be undone.')) return;
    onChange(Array.from({ length: 5 }, () => ({ slug: '', content: '', websiteId: '' })));
  };

  const current = articles[activeIdx];
  const anyFilled = articles.some((a) => a.content.trim().length > 0);
  const hasWebsites = websites && websites.length > 0;

  return (
    <>
      <div className="tabs">
        {articles.map((a, i) => {
          const filled = a.content.trim().length > 50;
          return (
            <button
              key={i}
              className={`tab ${activeIdx === i ? 'active' : ''}`}
              onClick={() => setActiveIdx(i)}
            >
              Article {String(i + 1).padStart(2, '0')}
              <span className={`tab-status ${filled ? 'done' : 'empty'}`}></span>
            </button>
          );
        })}
      </div>

      <div className="field-row">
        <div>
          <label className="label">Website *</label>
          <select
            className="select"
            value={current.websiteId || ''}
            onChange={(e) => updateArticle(activeIdx, 'websiteId', e.target.value)}
          >
            <option value="">— Select website —</option>
            {websites.map((w, i) => (
              <option key={i} value={w.name}>
                {w.name}{w.domain ? ` (${w.domain})` : ''}
              </option>
            ))}
            <option value="__auto__">Auto-detect from article content</option>
          </select>
          <div className="help">
            {!hasWebsites
              ? 'No websites defined yet — go to Setup to add some, or pick auto-detect.'
              : current.websiteId === '__auto__'
                ? 'DeepSeek will infer the visual context for chart selection from the article body.'
                : current.websiteId
                  ? `Charts will be selected using the saved profile for "${current.websiteId}". Article rewrite is not influenced by the website profile.`
                  : 'Pick a website so chart selection uses your defined visual style. Has no effect on the article rewrite — that\'s driven by the article itself.'}
          </div>
        </div>
        <div>
          <label className="label">Slug / Working Title (optional)</label>
          <input
            type="text"
            className="input"
            placeholder="e.g. how-to-record-a-podcast"
            value={current.slug}
            onChange={(e) => updateArticle(activeIdx, 'slug', e.target.value)}
          />
          <div className="help">Used as the .md filename. If blank, auto-extracted.</div>
        </div>
      </div>

      <div className="field">
        <label className="label">Article Markdown</label>
        <textarea
          className="textarea tall"
          placeholder="# Your Article Title&#10;&#10;Paste the full article here in markdown. Tables, headings, and lists will be preserved..."
          value={current.content}
          onChange={(e) => updateArticle(activeIdx, 'content', e.target.value)}
        />
        <div className="help">
          Words: <strong>{wordCount(current.content)}</strong> · Tables detected: <strong>{(current.content.match(/\|[-:]/g) || []).length}</strong>
        </div>
      </div>

      <div className="btn-row" style={{ marginTop: 16, justifyContent: 'flex-end', gap: 8 }}>
        {current.content.trim().length > 0 && (
          <button className="btn-danger-strong" onClick={clearThisArticle}>
            ✕ Clear Article {activeIdx + 1}
          </button>
        )}
        {anyFilled && (
          <button className="btn-danger-strong" onClick={clearAll}>
            ⚠ Clear All Articles
          </button>
        )}
      </div>
    </>
  );
}
