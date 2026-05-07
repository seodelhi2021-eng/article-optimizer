import React from 'react';

const STAGES = [
  { key: 'theme', label: 'Detecting site theme' },
  { key: 'links', label: 'Inserting links' },
  { key: 'density', label: 'Optimizing topic ranges' },
  { key: 'charts', label: 'Selecting charts' },
];

export default function ProcessingPanel({ articles, progress }) {
  return (
    <div className="panel">
      <div className="panel-header">
        <div className="panel-title">◷ <em>Processing</em></div>
        <div className="panel-sub">5 articles · 4 stages each</div>
      </div>

      <div className="processing">
        {articles.map((article, idx) => {
          const articleProg = progress[idx] || {};
          const detectedTheme = articleProg.theme_payload;
          return (
            <div key={idx} style={{ marginBottom: 24 }}>
              <div style={{ fontFamily: 'var(--font-display)', fontSize: 18, fontWeight: 600, marginBottom: 8 }}>
                Article {idx + 1}
                <span style={{ fontFamily: 'var(--font-mono)', fontSize: 11, color: 'var(--paper-mute)', marginLeft: 12, textTransform: 'uppercase', letterSpacing: '0.1em' }}>
                  {article.slug || article.content.split('\n').find((l) => l.trim())?.slice(0, 60) || '(untitled)'}
                </span>
              </div>

              {detectedTheme && typeof detectedTheme === 'object' && (
                <div className="theme-badge">
                  <div className="theme-badge-label">Detected niche</div>
                  <div className="theme-badge-niche">{detectedTheme.niche}</div>
                  <div className="theme-badge-meta">
                    {detectedTheme.audience} · {detectedTheme.tone}
                  </div>
                </div>
              )}

              {STAGES.map((stage) => {
                const status = articleProg[stage.key] || 'pending';
                let icon = '○';
                if (status === 'active') icon = <span className="spinner" />;
                else if (status === 'done') icon = '✓';
                else if (status === 'skipped') icon = '–';
                else if (status === 'error') icon = '!';

                return (
                  <div key={stage.key} className={`proc-row ${status}`}>
                    <div className="proc-icon">{icon}</div>
                    <div className="proc-name">{stage.label}</div>
                    <div className="proc-status">
                      {status === 'pending' && 'Queued'}
                      {status === 'active' && 'Running'}
                      {status === 'done' && 'Complete'}
                      {status === 'skipped' && 'Skipped'}
                      {status === 'error' && 'Failed'}
                    </div>
                  </div>
                );
              })}
            </div>
          );
        })}
      </div>
    </div>
  );
}
