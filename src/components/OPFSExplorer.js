/**
 * OPFSExplorer Component
 * Manages the OPFS storage modal, listing past sessions and exporting on-demand ZIPs.
 */
export class OPFSExplorer {
  constructor({ onListSessions, onDeleteSession, onExportSession } = {}) {
    this.onListSessions = onListSessions;
    this.onDeleteSession = onDeleteSession;
    this.onExportSession = onExportSession;

    this.modal = document.getElementById('opfs-modal');
    this.btnOpen = document.getElementById('btn-opfs-manager');
    this.btnClose = document.getElementById('btn-close-opfs');
    this.listContainer = document.getElementById('opfs-sessions-list');

    this.initEvents();
  }

  initEvents() {
    if (this.btnOpen) {
      this.btnOpen.addEventListener('click', () => {
        this.open();
      });
    }

    if (this.btnClose) {
      this.btnClose.addEventListener('click', () => {
        this.close();
      });
    }

    if (this.modal) {
      this.modal.addEventListener('click', (e) => {
        if (e.target === this.modal) {
          this.close();
        }
      });
    }
  }

  open() {
    if (this.modal) this.modal.classList.remove('hidden');
    if (this.onListSessions) {
      this.onListSessions();
    }
  }

  close() {
    if (this.modal) this.modal.classList.add('hidden');
  }

  renderSessions(sessions = []) {
    if (!this.listContainer) return;

    if (sessions.length === 0) {
      this.listContainer.innerHTML = '<div class="empty-state">No saved OPFS extraction sessions found.</div>';
      return;
    }

    this.listContainer.innerHTML = '';
    sessions.forEach((session) => {
      const item = document.createElement('div');
      item.className = 'opfs-session-item';

      const dateStr = session.metadata?.timestamp
        ? new Date(session.metadata.timestamp).toLocaleDateString() + ' ' + new Date(session.metadata.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
        : session.id;

      const filename = session.metadata?.filename || 'Video Extraction';

      item.innerHTML = `
        <div class="session-meta">
          <div style="font-weight: 600; color: var(--text-primary); font-size: 0.92rem;">${filename}</div>
          <div style="font-size: 0.78rem; color: var(--text-muted); font-family: var(--font-mono); margin-top: 2px;">
            ${session.frameCount} frames &bull; ${dateStr}
          </div>
        </div>
        <div style="display: flex; gap: 8px;">
          <button class="btn btn-secondary btn-sm btn-export-zip" title="Export as ZIP">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"></path><polyline points="7 10 12 15 17 10"></polyline><line x1="12" y1="15" x2="12" y2="3"></line></svg>
            ZIP
          </button>
          <button class="btn btn-danger btn-sm btn-del-session" title="Delete Session">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg>
          </button>
        </div>
      `;

      const btnExp = item.querySelector('.btn-export-zip');
      if (btnExp) {
        btnExp.addEventListener('click', () => {
          if (this.onExportSession) {
            this.onExportSession(session.id);
          }
        });
      }

      const btnDel = item.querySelector('.btn-del-session');
      if (btnDel) {
        btnDel.addEventListener('click', () => {
          if (confirm(`Delete session "${filename}" and all its extracted frames from OPFS?`)) {
            if (this.onDeleteSession) {
              this.onDeleteSession(session.id);
            }
          }
        });
      }

      this.listContainer.appendChild(item);
    });
  }
}
