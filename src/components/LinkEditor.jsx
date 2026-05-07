import React, { useState } from 'react';

const EMPTY_LINK = { url: '', anchors: '', topic: '', type: 'internal' };

export default function LinkEditor({ articles, links, onChange }) {
  const [activeIdx, setActiveIdx] = useState(0);
  const articleLinks = links[activeIdx] || [];

  const setForArticle = (idx, next) => {
    const all = [...links];
    all[idx] = next;
    onChange(all);
  };

  const addLink = () => setForArticle(activeIdx, [...articleLinks, { ...EMPTY_LINK }]);
  const updateLink = (i, field, val) => {
    const next = articleLinks.map((l, j) => (i === j ? { ...l, [field]: val } : l));
    setForArticle(activeIdx, next);
  };
  const removeLink = (i) => setForArticle(activeIdx, articleLinks.filter((_, j) => j !== i));

  const copyToAll = () => {
    if (!confirm('This will overwrite links for all 5 articles with this article\'s links. Continue?')) return;
    const all = articles.map(() => articleLinks.map((l) => ({ ...l })));
    onChange(all);
  };

  const clearThisArticle = () => {
    if (!confirm(`Clear all links for Article ${activeIdx + 1}?`)) return;
    setForArticle(activeIdx, []);
  };

  const clearAll = () => {
    if (!confirm('Clear links for ALL 5 articles? This cannot be undone.')) return;
    onChange(Array.from({ length: 5 }, () => []));
  };

  const anyHasLinks = links.some((l) => (l || []).length > 0);

  return (
    <>
      <div className="tabs">
        {articles.map((a, i) => (
          <button
            key={i}
            className={`tab ${activeIdx === i ? 'active' : ''}`}
            onClick={() => setActiveIdx(i)}
          >
            Article {String(i + 1).padStart(2, '0')}
            <span className={`tab-status ${(links[i]?.length || 0) > 0 ? 'done' : 'empty'}`}></span>
          </button>
        ))}
      </div>

      <div className="section-rule">Link Database — Article {activeIdx + 1}</div>

      {articleLinks.length === 0 && (
        <div className="empty">No links yet — add internal or authority links to insert.</div>
      )}

      {articleLinks.map((link, i) => (
        <div key={i} style={{ marginBottom: 14, padding: 14, background: 'var(--ink-3)', border: '1px solid var(--rule)', borderRadius: 2 }}>
          <div className="field-row">
            <div>
              <label className="label">URL</label>
              <input
                className="input"
                placeholder="https://example.com/page"
                value={link.url}
                onChange={(e) => updateLink(i, 'url', e.target.value)}
              />
            </div>
            <div>
              <label className="label">Type</label>
              <select
                className="select"
                value={link.type}
                onChange={(e) => updateLink(i, 'type', e.target.value)}
              >
                <option value="internal">Internal</option>
                <option value="authority">Authority / External</option>
              </select>
            </div>
          </div>
          <div className="field-row">
            <div>
              <label className="label">Anchor Text Candidates (comma-separated)</label>
              <input
                className="input"
                placeholder="e.g. content marketing, marketing strategy"
                value={link.anchors}
                onChange={(e) => updateLink(i, 'anchors', e.target.value)}
              />
            </div>
            <div>
              <label className="label">Topic Hint (optional)</label>
              <input
                className="input"
                placeholder="e.g. B2B SaaS GTM"
                value={link.topic}
                onChange={(e) => updateLink(i, 'topic', e.target.value)}
              />
            </div>
          </div>
          <div style={{ textAlign: 'right' }}>
            <button className="btn-danger" onClick={() => removeLink(i)}>✕ Remove</button>
          </div>
        </div>
      ))}

      <div className="btn-row" style={{ marginTop: 16, justifyContent: 'space-between' }}>
        <div className="btn-row" style={{ gap: 8 }}>
          <button className="btn btn-ghost" onClick={addLink}>+ Add Link</button>
          {articleLinks.length > 0 && (
            <button className="btn btn-ghost" onClick={copyToAll}>⎘ Copy to All Articles</button>
          )}
        </div>
        <div className="btn-row" style={{ gap: 8 }}>
          {articleLinks.length > 0 && (
            <button className="btn-danger-strong" onClick={clearThisArticle}>
              ✕ Clear Article {activeIdx + 1}
            </button>
          )}
          {anyHasLinks && (
            <button className="btn-danger-strong" onClick={clearAll}>
              ⚠ Clear All Articles
            </button>
          )}
        </div>
      </div>
    </>
  );
}
