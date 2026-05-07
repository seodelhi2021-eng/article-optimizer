import React, { useState, useMemo } from 'react';
import { wordCount, countOccurrences, parseRange } from '../lib/pipeline.js';

const EMPTY_TOPIC = { term: '', range: '3-10' };

function parseMarketMuseBulk(text) {
  const lines = text
    .split('\n')
    .map((l) => l.replace(/\r/g, '').trimEnd())
    .filter((l) => l.trim().length > 0);

  const out = [];
  for (const line of lines) {
    if (/^related topics/i.test(line) && /distribution/i.test(line)) continue;

    let parts;
    if (line.includes('\t')) parts = line.split(/\t+/);
    else if (/\s{2,}/.test(line)) parts = line.split(/\s{2,}/);
    else if (line.includes(',')) {
      const idx = line.lastIndexOf(',');
      parts = [line.slice(0, idx), line.slice(idx + 1)];
    } else if (line.includes(':')) {
      const idx = line.lastIndexOf(':');
      parts = [line.slice(0, idx), line.slice(idx + 1)];
    } else {
      parts = [line, '3-10'];
    }

    const term = (parts[0] || '').trim();
    const range = (parts[1] || '3-10').trim().replace(/\s+/g, '');
    if (!term) continue;
    out.push({ term, range });
  }
  return out;
}

// De-duplicate by lowercased term. Later entries win (so re-paste with new
// ranges replaces older ones).
function dedupeTopics(topics) {
  const seen = new Map();
  for (const t of topics) {
    const key = (t.term || '').trim().toLowerCase();
    if (!key) continue;
    seen.set(key, t);
  }
  return Array.from(seen.values());
}

function statusBadge({ count, range }) {
  const { min, max } = parseRange(range);
  if (count < min) return { color: '#c97a8a', label: `↑ +${min - count}`, title: `Need ${min - count} more` };
  if (count > max) return { color: '#b8593a', label: `↓ -${count - max}`, title: `${count - max} over max` };
  return { color: '#6b8e5a', label: '✓', title: 'Within range' };
}

export default function TopicEditor({ articles, topics, onChange }) {
  const [activeIdx, setActiveIdx] = useState(0);
  const [bulkText, setBulkText] = useState('');
  const [filter, setFilter] = useState('');

  const articleTopics = topics[activeIdx] || [];
  const articleContent = articles[activeIdx]?.content || '';
  const articleWc = wordCount(articleContent);
  const isEmpty = articleTopics.length === 0;

  // Memoize per-term counts so we only re-compute when article content
  // or topic terms change — not on every keystroke in another field.
  const termCounts = useMemo(() => {
    const m = new Map();
    for (const t of articleTopics) {
      if (!t.term) continue;
      m.set(t.term, countOccurrences(articleContent, t.term));
    }
    return m;
  }, [articleContent, articleTopics.map((t) => t.term).join('|')]);

  // Summary counts for the section header
  const summary = useMemo(() => {
    let inRange = 0, below = 0, above = 0;
    for (const t of articleTopics) {
      const c = termCounts.get(t.term) ?? 0;
      const { min, max } = parseRange(t.range);
      if (c < min) below++;
      else if (c > max) above++;
      else inRange++;
    }
    return { inRange, below, above };
  }, [articleTopics, termCounts]);

  const filteredTopics = useMemo(() => {
    if (!filter.trim()) return articleTopics.map((t, i) => ({ t, i }));
    const q = filter.toLowerCase();
    return articleTopics
      .map((t, i) => ({ t, i }))
      .filter(({ t }) => t.term.toLowerCase().includes(q));
  }, [articleTopics, filter]);

  const setForArticle = (idx, next) => {
    const all = [...topics];
    all[idx] = next;
    onChange(all);
  };

  const addTopic = () => setForArticle(activeIdx, [...articleTopics, { ...EMPTY_TOPIC }]);
  const updateTopic = (i, field, val) => {
    const next = articleTopics.map((t, j) => (i === j ? { ...t, [field]: val } : t));
    setForArticle(activeIdx, next);
  };
  const removeTopic = (i) => setForArticle(activeIdx, articleTopics.filter((_, j) => j !== i));

  const handleBulkParse = () => {
    const parsed = parseMarketMuseBulk(bulkText);
    if (parsed.length === 0) return;
    const merged = dedupeTopics([...articleTopics, ...parsed]);
    setForArticle(activeIdx, merged);
    setBulkText('');
  };

  const handleBulkReplace = () => {
    const parsed = parseMarketMuseBulk(bulkText);
    if (parsed.length === 0) return;
    const merged = dedupeTopics(parsed);
    setForArticle(activeIdx, merged);
    setBulkText('');
  };

  const copyToAll = () => {
    if (!confirm("This will overwrite topics for all 5 articles with this article's topics. Continue?")) return;
    const all = articles.map(() => articleTopics.map((t) => ({ ...t })));
    onChange(all);
  };

  const clearThisArticle = () => {
    if (!confirm(`Clear all topics for Article ${activeIdx + 1}?`)) return;
    setForArticle(activeIdx, []);
    setFilter('');
  };

  const clearAll = () => {
    if (!confirm('Clear topics for ALL 5 articles? This cannot be undone.')) return;
    onChange(Array.from({ length: 5 }, () => []));
    setFilter('');
  };

  const removeAllInRange = () => {
    if (!confirm(`Remove all ${summary.inRange} topics that are already within range? They won't be sent to the API.`)) return;
    const next = articleTopics.filter((t) => {
      const c = termCounts.get(t.term) ?? 0;
      const { min, max } = parseRange(t.range);
      return c < min || c > max;
    });
    setForArticle(activeIdx, next);
  };

  const previewParsed = useMemo(() => {
    if (!bulkText.trim()) return null;
    return parseMarketMuseBulk(bulkText);
  }, [bulkText]);

  const willAddCount = useMemo(() => {
    if (!previewParsed) return 0;
    const existing = new Set(articleTopics.map((t) => t.term.toLowerCase()));
    return previewParsed.filter((t) => !existing.has(t.term.toLowerCase())).length;
  }, [previewParsed, articleTopics]);

  const willUpdateCount = previewParsed ? (previewParsed.length - willAddCount) : 0;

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
            <span className={`tab-status ${(topics[i]?.length || 0) > 0 ? 'done' : 'empty'}`}></span>
          </button>
        ))}
      </div>

      <div className="section-rule">
        MarketMuse Topics — Article {activeIdx + 1} · {articleWc} words
        {!isEmpty && (
          <span style={{ marginLeft: 12, color: 'var(--paper)' }}>
            <span style={{ color: 'var(--moss)' }}>{summary.inRange} ✓</span>
            {' · '}
            <span style={{ color: 'var(--rose)' }}>{summary.below} ↑</span>
            {' · '}
            <span style={{ color: 'var(--rust)' }}>{summary.above} ↓</span>
            {' · '}
            <strong>{articleTopics.length} total</strong>
          </span>
        )}
      </div>

      {/* PASTE BOX — always visible, prominent when empty */}
      <div style={{
        marginBottom: 16,
        padding: 16,
        background: 'var(--ink-3)',
        border: isEmpty ? '1px solid var(--gold)' : '1px dashed var(--rule)',
        borderRadius: 2,
      }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: 10, flexWrap: 'wrap', gap: 8 }}>
          <label className="label" style={{ marginBottom: 0, color: isEmpty ? 'var(--gold-bright)' : 'var(--paper-mute)' }}>
            {isEmpty ? '◆ Paste your MarketMuse output here (50+ rows OK)' : 'Paste more topics'}
          </label>
          <div className="help" style={{ marginTop: 0, fontSize: 11 }}>
            {previewParsed
              ? `${previewParsed.length} parsed · ${willAddCount} new${willUpdateCount > 0 ? `, ${willUpdateCount} duplicate` : ''}`
              : isEmpty
                ? 'Header row auto-skipped · supports tabs, commas, multi-space · duplicates merged'
                : `${articleTopics.length} topic${articleTopics.length === 1 ? '' : 's'} loaded`}
          </div>
        </div>
        <textarea
          className="textarea"
          style={{ minHeight: isEmpty ? 200 : 100, maxHeight: 320 }}
          placeholder={`Related Topics\tSuggested Distribution\nhow to record a podcast\t3-10\napple podcasts\t1-2\nrecording\t10+\npodcast recording\t3-10\npodcast\t10+\nvideo podcast\t1-2\ngoogle podcast\t1-2\naudio interface\t1-2\n... (paste as many rows as MarketMuse exported)`}
          value={bulkText}
          onChange={(e) => setBulkText(e.target.value)}
        />
        <div className="btn-row" style={{ marginTop: 10 }}>
          <button className="btn btn-primary" onClick={handleBulkParse} disabled={!bulkText.trim()}>
            ↓ Parse & Merge ({willAddCount} new)
          </button>
          {!isEmpty && (
            <button className="btn btn-ghost" onClick={handleBulkReplace} disabled={!bulkText.trim()}>
              ↺ Replace All Existing
            </button>
          )}
          {bulkText.trim() && (
            <button className="btn-danger" onClick={() => setBulkText('')}>✕ Clear paste</button>
          )}
        </div>
      </div>

      {!isEmpty && (
        <>
          {/* Filter — only show if there's enough rows to need it */}
          {articleTopics.length > 12 && (
            <div style={{ marginBottom: 10 }}>
              <input
                className="input"
                type="text"
                placeholder={`◌ Filter ${articleTopics.length} topics...`}
                value={filter}
                onChange={(e) => setFilter(e.target.value)}
                style={{ fontSize: 13 }}
              />
            </div>
          )}

          <div className="topic-table-header">
            <div>Term {filter && <span style={{ color: 'var(--gold)', fontSize: 9 }}>· {filteredTopics.length} match</span>}</div>
            <div style={{ textAlign: 'center' }}>Range</div>
            <div style={{ textAlign: 'center' }}>In article</div>
            <div></div>
          </div>

          {/* Scroll container only when rows exceed comfortable read length */}
          <div style={articleTopics.length > 15 ? {
            maxHeight: 480,
            overflowY: 'auto',
            paddingRight: 6,
            border: '1px solid var(--rule-soft)',
            borderRadius: 2,
            padding: 8,
            background: 'var(--ink)',
          } : {}}>
            {filteredTopics.map(({ t: topic, i }) => {
              const count = termCounts.get(topic.term) ?? 0;
              const badge = statusBadge({ count, range: topic.range });
              return (
                <div key={i} className="topic-row" title={badge.title}>
                  <input
                    className="input"
                    placeholder="topic / keyword"
                    value={topic.term}
                    onChange={(e) => updateTopic(i, 'term', e.target.value)}
                  />
                  <input
                    className="input"
                    type="text"
                    placeholder="3-10"
                    value={topic.range}
                    onChange={(e) => updateTopic(i, 'range', e.target.value)}
                  />
                  <div className="topic-count" style={{ borderColor: badge.color, color: badge.color }}>
                    <strong>{count}</strong> <span style={{ marginLeft: 6 }}>{badge.label}</span>
                  </div>
                  <button className="btn-danger" onClick={() => removeTopic(i)}>✕</button>
                </div>
              );
            })}

            {filter && filteredTopics.length === 0 && (
              <div className="empty" style={{ padding: 20 }}>No topics match "{filter}".</div>
            )}
          </div>
        </>
      )}

      <div className="btn-row" style={{ marginTop: 16, justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
        <div className="btn-row" style={{ gap: 8, flexWrap: 'wrap' }}>
          <button className="btn btn-ghost" onClick={addTopic} title="Add a single topic manually">+ Manual Add</button>
          {!isEmpty && (
            <button className="btn btn-ghost" onClick={copyToAll}>⎘ Copy to All Articles</button>
          )}
          {!isEmpty && summary.inRange > 0 && (
            <button className="btn btn-ghost" onClick={removeAllInRange} title="Remove topics that don't need work — saves API tokens">
              − Drop In-Range ({summary.inRange})
            </button>
          )}
        </div>
        <div className="btn-row" style={{ gap: 8 }}>
          {!isEmpty && (
            <button className="btn-danger-strong" onClick={clearThisArticle}>
              ✕ Clear Article {activeIdx + 1}
            </button>
          )}
          {topics.some((t) => (t || []).length > 0) && (
            <button className="btn-danger-strong" onClick={clearAll}>
              ⚠ Clear All Articles
            </button>
          )}
        </div>
      </div>
    </>
  );
}
