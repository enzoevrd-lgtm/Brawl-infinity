import { useEffect, useState } from 'react';
import type { EngineSettings, EngineStatus } from '../../shared/types';
import { api } from '../lib/api';

export default function Settings() {
  const [settings, setSettings] = useState<EngineSettings | null>(null);
  const [status, setStatus] = useState<EngineStatus | null>(null);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function refreshStatus() {
    try {
      setStatus(await api.engines.status());
    } catch {
      setStatus(null);
    }
  }

  useEffect(() => {
    api.settings.get().then(setSettings).catch((err) => setError(err instanceof Error ? err.message : 'Erreur'));
    void refreshStatus();
  }, []);

  function set<K extends keyof EngineSettings>(key: K, value: EngineSettings[K]) {
    setSettings((current) => (current ? { ...current, [key]: value } : current));
    setSaved(false);
  }

  async function save() {
    if (!settings) return;
    setBusy(true);
    setError('');
    try {
      const updated = await api.settings.save(settings);
      setSettings({ ...settings, ...updated });
      setSaved(true);
      await refreshStatus();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Enregistrement impossible');
    } finally {
      setBusy(false);
    }
  }

  if (!settings) {
    return <p className="hint">{error || 'Chargement des réglages…'}</p>;
  }

  return (
    <div>
      <div className="page-head">
        <h1>Paramètres</h1>
        <p>Configurez les moteurs locaux. Tout est optionnel : le studio fonctionne sans aucun service externe.</p>
      </div>

      {error && (
        <div className="error-banner">
          <span>{error}</span>
          <button className="btn btn-sm" onClick={() => setError('')}>
            Fermer
          </button>
        </div>
      )}

      <div className="card" style={{ marginBottom: 18 }}>
        <div className="section-title">
          <h2>État des moteurs</h2>
          <button className="btn btn-sm" onClick={refreshStatus}>
            Tester
          </button>
        </div>
        <div className="status-row">
          <span className={`badge ${status?.text.available ? 'badge-ok' : 'badge-warn'}`}>
            {status?.text.available ? 'LLM détecté' : 'Hors-ligne'}
          </span>
          <div>
            <strong>{status?.text.label || '—'}</strong>
            <div>
              <span>{status?.text.detail || 'Vérification…'}</span>
            </div>
          </div>
        </div>
        <div className="status-row">
          <span className={`badge ${status?.image.available ? 'badge-ok' : 'badge'}`}>
            {status?.image.available ? 'Diffusion détectée' : 'Procédural'}
          </span>
          <div>
            <strong>{status?.image.label || '—'}</strong>
            <div>
              <span>{status?.image.detail || 'Vérification…'}</span>
            </div>
          </div>
        </div>
      </div>

      <div className="split">
        <div className="card">
          <div className="section-title">
            <h2>Scénario (texte)</h2>
          </div>
          <label className="field">
            <span>Moteur par défaut</span>
            <select
              value={settings.textEngine}
              onChange={(event) => set('textEngine', event.target.value as EngineSettings['textEngine'])}
            >
              <option value="auto">Automatique (LLM local si disponible)</option>
              <option value="offline">Moteur hors-ligne intégré</option>
              <option value="ollama">Ollama</option>
              <option value="openai">API compatible OpenAI</option>
            </select>
          </label>
          <div className="form-row">
            <label className="field">
              <span>URL Ollama</span>
              <input type="url" value={settings.ollamaBaseUrl} onChange={(e) => set('ollamaBaseUrl', e.target.value)} />
            </label>
            <label className="field">
              <span>Modèle Ollama</span>
              <input type="text" value={settings.ollamaModel} onChange={(e) => set('ollamaModel', e.target.value)} />
            </label>
          </div>
          <div className="form-row">
            <label className="field">
              <span>URL compatible OpenAI</span>
              <input type="url" value={settings.openaiBaseUrl} onChange={(e) => set('openaiBaseUrl', e.target.value)} />
            </label>
            <label className="field">
              <span>Modèle</span>
              <input type="text" value={settings.openaiModel} onChange={(e) => set('openaiModel', e.target.value)} />
            </label>
          </div>
          <label className="field">
            <span>Clé API (si nécessaire)</span>
            <input
              type="password"
              value={settings.openaiApiKey}
              onChange={(e) => set('openaiApiKey', e.target.value)}
              placeholder="Laisser vide pour un serveur local"
            />
          </label>
        </div>

        <div className="card">
          <div className="section-title">
            <h2>Images</h2>
          </div>
          <label className="field">
            <span>Moteur d’images par défaut</span>
            <select
              value={settings.imageEngine}
              onChange={(event) => set('imageEngine', event.target.value as EngineSettings['imageEngine'])}
            >
              <option value="procedural">Rendu procédural local</option>
              <option value="sdwebui">Stable Diffusion WebUI (A1111 / Forge)</option>
              <option value="openai-image">API compatible OpenAI /v1/images</option>
            </select>
            <small>Le rendu procédural ne simule pas l’IA : il dessine réellement les cases, instantanément.</small>
          </label>
          <div className="form-row">
            <label className="field">
              <span>URL Stable Diffusion</span>
              <input type="url" value={settings.sdWebuiUrl} onChange={(e) => set('sdWebuiUrl', e.target.value)} />
            </label>
            <label className="field">
              <span>Checkpoint (optionnel)</span>
              <input type="text" value={settings.sdModel} onChange={(e) => set('sdModel', e.target.value)} />
            </label>
          </div>
          <div className="form-row">
            <label className="field">
              <span>Étapes</span>
              <input type="number" value={settings.sdSteps} onChange={(e) => set('sdSteps', Number(e.target.value))} />
            </label>
            <label className="field">
              <span>CFG</span>
              <input type="number" value={settings.sdCfg} onChange={(e) => set('sdCfg', Number(e.target.value))} />
            </label>
          </div>
          <div className="form-row">
            <label className="field">
              <span>URL API images</span>
              <input
                type="url"
                value={settings.imageApiBaseUrl}
                onChange={(e) => set('imageApiBaseUrl', e.target.value)}
              />
            </label>
            <label className="field">
              <span>Modèle images</span>
              <input type="text" value={settings.imageApiModel} onChange={(e) => set('imageApiModel', e.target.value)} />
            </label>
          </div>
          <label className="field">
            <span>Clé API images</span>
            <input
              type="password"
              value={settings.imageApiKey}
              onChange={(e) => set('imageApiKey', e.target.value)}
              placeholder="Laisser vide pour un serveur local"
            />
          </label>
        </div>
      </div>

      <div className="inspector-actions" style={{ marginTop: 18 }}>
        <button className="btn btn-primary" onClick={save} disabled={busy}>
          {busy ? 'Enregistrement…' : 'Enregistrer les réglages'}
        </button>
        {saved && <span className="badge badge-ok">Réglages enregistrés</span>}
      </div>

      <div className="card" style={{ marginTop: 24 }}>
        <div className="section-title">
          <h2>Installer un moteur local gratuit</h2>
        </div>
        <div className="grid grid-2">
          <div>
            <h3 style={{ fontSize: 14, marginBottom: 6 }}>Scénario — Ollama</h3>
            <p className="hint">
              Téléchargez Ollama, puis récupérez un modèle de texte. Fonctionne sans GPU pour les modèles 3B/7B
              quantifiés.
            </p>
            <pre>
              <code>{`# https://ollama.com/download
ollama pull llama3.2
ollama serve   # http://127.0.0.1:11434`}</code>
            </pre>
          </div>
          <div>
            <h3 style={{ fontSize: 14, marginBottom: 6 }}>Images — Stable Diffusion WebUI</h3>
            <p className="hint">
              Nécessite idéalement un GPU (6 Go de VRAM minimum pour SD 1.5). Lancez le serveur avec l’API activée.
            </p>
            <pre>
              <code>{`# https://github.com/AUTOMATIC1111/stable-diffusion-webui
./webui.sh --api --listen
# modèles : https://civitai.com (SD 1.5 / SDXL)`}</code>
            </pre>
          </div>
        </div>
        <p className="hint" style={{ marginTop: 14 }}>
          Sans ces moteurs, le studio reste entièrement fonctionnel : scénario par le moteur hors-ligne et planches par le
          rendu procédural, avec les mêmes exports PNG, JPG, PDF et ZIP.
        </p>
      </div>
    </div>
  );
}
