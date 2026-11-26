import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import type { Manga, MangaSummary } from '../../shared/types';
import { MANGA_STYLES } from '../../shared/types';
import { api } from '../lib/api';
import { downloadPdf, downloadZip } from '../lib/export';

const STATUS_LABEL: Record<MangaSummary['status'], { text: string; className: string }> = {
  draft: { text: 'Brouillon', className: 'badge' },
  generating: { text: 'Génération', className: 'badge badge-run' },
  ready: { text: 'Prêt', className: 'badge badge-ok' },
  error: { text: 'Erreur', className: 'badge badge-error' },
};

function styleLabel(style: MangaSummary['style']) {
  return MANGA_STYLES.find((item) => item.id === style)?.label || style;
}

export default function MyMangas() {
  const [mangas, setMangas] = useState<MangaSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState('');

  async function refresh() {
    try {
      setMangas(await api.mangas.list());
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Chargement impossible');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void refresh();
    const timer = window.setInterval(() => {
      setMangas((current) => {
        if (current.some((manga) => manga.status === 'generating')) void refresh();
        return current;
      });
    }, 2500);
    return () => window.clearInterval(timer);
  }, []);

  async function withManga(id: string, label: string, action: (manga: Manga) => Promise<void>) {
    setBusy(`${id}:${label}`);
    setError('');
    try {
      const manga = await api.mangas.get(id);
      await action(manga);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Export impossible');
    } finally {
      setBusy(null);
    }
  }

  async function remove(id: string) {
    if (!window.confirm('Supprimer définitivement ce manga ?')) return;
    try {
      await api.mangas.remove(id);
      await refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Suppression impossible');
    }
  }

  return (
    <div>
      <div className="page-head" style={{ display: 'flex', justifyContent: 'space-between', gap: 16, flexWrap: 'wrap' }}>
        <div>
          <h1>Mes mangas</h1>
          <p>Toutes vos histoires, stockées localement dans la base du studio.</p>
        </div>
        <Link to="/creer" className="btn btn-primary">
          Nouveau manga
        </Link>
      </div>

      {error && (
        <div className="error-banner">
          <span>{error}</span>
          <button className="btn btn-sm" onClick={() => setError('')}>
            Fermer
          </button>
        </div>
      )}

      {loading ? (
        <p className="hint">Chargement…</p>
      ) : mangas.length === 0 ? (
        <div className="empty-state">
          <h2>Aucun manga pour l’instant</h2>
          <p>Décrivez une histoire et laissez le studio dessiner votre première planche.</p>
          <Link to="/creer" className="btn btn-primary">
            Créer un manga
          </Link>
        </div>
      ) : (
        <div className="manga-grid">
          {mangas.map((manga) => {
            const status = STATUS_LABEL[manga.status];
            return (
              <article key={manga.id} className="manga-card">
                <div className="manga-cover">
                  {manga.cover ? (
                    <img
                      src={api.mangas.fileUrl(manga.id, manga.cover, manga.updatedAt)}
                      alt={`Couverture de ${manga.title}`}
                    />
                  ) : (
                    <div className="manga-cover-placeholder">{manga.status === 'generating' ? 'Dessin…' : 'Sans couverture'}</div>
                  )}
                </div>
                <div className="manga-body">
                  <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, alignItems: 'center' }}>
                    <h3>{manga.title}</h3>
                    <span className={status.className}>{status.text}</span>
                  </div>
                  <div className="manga-meta">
                    <span>{manga.pageCount} pages</span>
                    <span>{styleLabel(manga.style)}</span>
                  </div>
                  {manga.status === 'generating' && (
                    <div className="progress">
                      <div style={{ width: `${manga.progress}%` }} />
                    </div>
                  )}
                  <div className="manga-actions">
                    <Link to={`/editeur/${manga.id}`} className="btn btn-sm btn-primary">
                      Ouvrir
                    </Link>
                    <button
                      className="btn btn-sm"
                      disabled={manga.status !== 'ready' || busy === `${manga.id}:pdf`}
                      onClick={() => withManga(manga.id, 'pdf', (full) => downloadPdf(full))}
                    >
                      {busy === `${manga.id}:pdf` ? 'PDF…' : 'PDF'}
                    </button>
                    <button
                      className="btn btn-sm"
                      disabled={manga.status !== 'ready' || busy === `${manga.id}:zip`}
                      onClick={() => withManga(manga.id, 'zip', (full) => downloadZip(full))}
                    >
                      {busy === `${manga.id}:zip` ? 'ZIP…' : 'ZIP'}
                    </button>
                    <button className="btn btn-sm btn-danger" onClick={() => remove(manga.id)}>
                      Supprimer
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {busy && <p className="hint" style={{ marginTop: 16 }}>Export en cours…</p>}
      <p className="hint" style={{ marginTop: 12 }}>
        Astuce : l’export d’une page seule (PNG ou JPG) se fait depuis l’éditeur.
      </p>
    </div>
  );
}
