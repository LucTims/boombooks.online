import { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { supabase } from '../lib/supabaseClient';
import { formatFrenchDate } from '../lib/articlesStore';

const DECISION_META = {
    published: { label: 'Publié', cls: 'adm-art-badge--pub' },
    skipped_video: { label: 'Vidéo ignorée', cls: 'adm-art-badge--draft' },
    skipped_carousel: { label: 'Carrousel ignoré', cls: 'adm-art-badge--draft' },
    skipped_too_short: { label: 'Trop court', cls: 'adm-art-badge--draft' },
    skipped_duplicate: { label: 'Déjà sur le site', cls: 'adm-art-badge--views' },
    skipped_ai_filter: { label: 'Filtré par l’IA', cls: 'adm-art-badge--draft' },
    error: { label: 'Erreur', cls: 'adm-art-badge--cat' },
};

export default function AdminFacebookSyncPanel({ onArticlesChanged }) {
    const [logs, setLogs] = useState([]);
    const [loadingLogs, setLoadingLogs] = useState(true);
    const [running, setRunning] = useState(false);
    const [statusMsg, setStatusMsg] = useState('');
    const [errorMsg, setErrorMsg] = useState('');
    const [dryRunReport, setDryRunReport] = useState(null);
    const [progress, setProgress] = useState(null); // { batches, published, skipped, remaining, checked }
    const stopRef = useRef(false);

    const fetchLogsFromDb = useCallback(async () => {
        const { data, error } = await supabase
            .from('facebook_synced_posts')
            .select('fb_post_id,fb_created_time,fb_permalink,post_type,decision,reason,article_id,raw_excerpt,synced_at')
            .order('synced_at', { ascending: false })
            .limit(60);
        if (error) throw error;
        return data || [];
    }, []);

    const loadLogs = useCallback(async () => {
        setLoadingLogs(true);
        try {
            const rows = await fetchLogsFromDb();
            setLogs(rows);
        } catch (err) {
            setErrorMsg(err?.message || 'Impossible de charger le journal Facebook.');
        } finally {
            setLoadingLogs(false);
        }
    }, [fetchLogsFromDb]);

    useEffect(() => {
        let active = true;
        fetchLogsFromDb()
            .then((rows) => {
                if (active) setLogs(rows);
            })
            .catch((err) => {
                if (active) setErrorMsg(err?.message || 'Impossible de charger le journal Facebook.');
            })
            .finally(() => {
                if (active) setLoadingLogs(false);
            });
        return () => { active = false; };
    }, [fetchLogsFromDb]);

    const getAdminToken = async () => {
        const { data } = await supabase.auth.getSession();
        const token = data?.session?.access_token;
        if (!token) throw new Error('Session administrateur expirée. Reconnectez-vous.');
        return token;
    };

    const callSyncApi = async (queryString) => {
        const token = await getAdminToken();
        const resp = await fetch(`/api/sync-facebook?${queryString}`, {
            method: 'POST',
            headers: { Authorization: `Bearer ${token}` },
        });
        const data = await resp.json().catch(() => ({}));
        if (!resp.ok) {
            throw new Error(data.message || data.error || `Erreur serveur (${resp.status})`);
        }
        return data;
    };

    const handleDryRun50 = async () => {
        setRunning(true);
        setErrorMsg('');
        setStatusMsg('Analyse des 50 dernières publications de BoomBooksLivres (simulation sans publication)...');
        setDryRunReport(null);
        setProgress(null);

        try {
            const data = await callSyncApi('mode=backfill&limit=50&dryRun=1');
            setDryRunReport(data);
            setStatusMsg(
                `Simulation terminée sur ${data.fetched_from_facebook || 0} publications : ${data.published?.length || 0} éligible(s) à publier, ${data.skipped?.length || 0} ignoré(s), ${data.already_processed || 0} déjà traité(s).`
            );
        } catch (err) {
            setErrorMsg(err.message || 'Erreur lors de la simulation.');
            setStatusMsg('');
        } finally {
            setRunning(false);
        }
    };

    const handleImport50 = async () => {
        const ok = window.confirm(
            'Lancer l’import automatique des 50 dernières publications éligibles de la Page Facebook BoomBooksLivres ?\n\nLes vidéos, carrousels, posts courts et articles déjà en ligne seront ignorés automatiquement.'
        );
        if (!ok) return;

        stopRef.current = false;
        setRunning(true);
        setErrorMsg('');
        setDryRunReport(null);

        let batches = 0;
        let totalPublished = 0;
        let totalSkipped = 0;
        let lastChecked = 0;
        let remaining = 1;

        try {
            while (remaining > 0 && batches < 15 && !stopRef.current) {
                batches += 1;
                setStatusMsg(`Import en cours (lot ${batches}) : révision IA SEO + transfert des images vers Supabase...`);

                const data = await callSyncApi('mode=backfill&limit=50&max=4');
                const pubCount = Array.isArray(data.published) ? data.published.length : 0;
                const skipCount = Array.isArray(data.skipped) ? data.skipped.length : 0;

                totalPublished += pubCount;
                totalSkipped += skipCount;
                lastChecked = data.fetched_from_facebook || lastChecked;
                remaining = Number(data.remaining_pending || 0);

                setProgress({
                    batches,
                    checked: lastChecked,
                    published: totalPublished,
                    skipped: totalSkipped,
                    remaining,
                });

                if (pubCount > 0 && onArticlesChanged) {
                    onArticlesChanged();
                }

                // Sécurité anti-boucle infinie si aucun progrès sur le lot
                if (pubCount === 0 && skipCount === 0) {
                    break;
                }
            }

            await loadLogs();
            setStatusMsg(
                stopRef.current
                    ? `Import arrêté par vos soins : ${totalPublished} article(s) publié(s), ${totalSkipped} post(s) ignoré(s).`
                    : `Import des 50 dernières publications terminé : ${totalPublished} article(s) publié(s) avec succès, ${totalSkipped} ignoré(s) (vidéos, carrousels, courts ou doublons).`
            );
        } catch (err) {
            setErrorMsg(err.message || 'Erreur pendant l’import automatique.');
        } finally {
            setRunning(false);
        }
    };

    const handleStop = () => {
        stopRef.current = true;
        setStatusMsg('Arrêt demandé après la fin du lot en cours...');
    };

    return (
        <section className="adm-stats-wrap" aria-label="Automatisation Page Facebook BoomBooksLivres">
            <div className="adm-art-top-row">
                <div>
                    <h1 className="adm-art-title">Automatisation Facebook</h1>
                    <p className="adm-art-sub">
                        Page connectée :{' '}
                        <a
                            href="https://web.facebook.com/BoomBooksLivres"
                            target="_blank"
                            rel="noopener noreferrer"
                            style={{ color: '#1877F2', fontWeight: 700 }}
                        >
                            facebook.com/BoomBooksLivres ↗
                        </a>{' '}
                        · Synchronisation automatique chaque jour à 19h (heure Cameroun) + import des 50 derniers posts à la demande.
                    </p>
                </div>

                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                    <button
                        type="button"
                        className="adm-art-btn adm-art-btn--ghost"
                        onClick={handleDryRun50}
                        disabled={running}
                    >
                        Simuler (50 posts)
                    </button>
                    {running ? (
                        <button type="button" className="adm-art-btn adm-art-btn--danger" onClick={handleStop}>
                            Arrêter après ce lot
                        </button>
                    ) : (
                        <button type="button" className="adm-art-btn adm-art-btn--blue" onClick={handleImport50}>
                            Importer les 50 derniers posts
                        </button>
                    )}
                </div>
            </div>

            {/* Règles de filtrage actives */}
            <div className="adm-art-card" style={{ marginBottom: 18 }}>
                <h2 className="adm-art-card-title" style={{ marginBottom: 10 }}>
                    Filtres automatiques actifs
                </h2>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, fontSize: 13 }}>
                    <span className="adm-art-badge adm-art-badge--pub">Textes + 1 photo sauvegardés dans Supabase</span>
                    <span className="adm-art-badge adm-art-badge--views">Révision IA Orthographe + SEO + IA</span>
                    <span className="adm-art-badge adm-art-badge--cat">Vidéos &amp; Reels ignorés</span>
                    <span className="adm-art-badge adm-art-badge--cat">Carrousels &amp; albums ignorés</span>
                    <span className="adm-art-badge adm-art-badge--cat">Posts courts (&lt; 160 mots) ignorés</span>
                    <span className="adm-art-badge adm-art-badge--draft">Anti-doublons automatique</span>
                </div>
            </div>

            {statusMsg && <div className="adm-art-alert adm-art-alert--success">{statusMsg}</div>}
            {errorMsg && <div className="adm-art-alert adm-art-alert--err">{errorMsg}</div>}

            {progress && (
                <div className="adm-stats-kpis" style={{ marginBottom: 18 }}>
                    <div className="adm-stats-kpi">
                        <span className="adm-stats-kpi-label">Posts Facebook lus</span>
                        <strong className="adm-stats-kpi-value">{progress.checked}</strong>
                        <span className="adm-stats-kpi-sub">Lot #{progress.batches}</span>
                    </div>
                    <div className="adm-stats-kpi">
                        <span className="adm-stats-kpi-label">Publiés en ligne</span>
                        <strong className="adm-stats-kpi-value adm-stats-kpi-value--blue">{progress.published}</strong>
                        <span className="adm-stats-kpi-sub">Révisés par l’IA + images</span>
                    </div>
                    <div className="adm-stats-kpi">
                        <span className="adm-stats-kpi-label">Ignorés (filtres)</span>
                        <strong className="adm-stats-kpi-value">{progress.skipped}</strong>
                        <span className="adm-stats-kpi-sub">Vidéos, carrousels, courts</span>
                    </div>
                    <div className="adm-stats-kpi">
                        <span className="adm-stats-kpi-label">Restants à importer</span>
                        <strong className="adm-stats-kpi-value adm-stats-kpi-value--red">{progress.remaining}</strong>
                        <span className="adm-stats-kpi-sub">Traitement automatique</span>
                    </div>
                </div>
            )}

            {/* Résultat d'une simulation 50 posts */}
            {dryRunReport && (
                <div className="adm-art-card" style={{ marginBottom: 18 }}>
                    <h2 className="adm-art-card-title">
                        Aperçu simulation ({dryRunReport.published?.length || 0} prêts à publier sur {dryRunReport.fetched_from_facebook || 0})
                    </h2>
                    {dryRunReport.published?.length > 0 ? (
                        <ul className="adm-stats-list" style={{ marginBottom: 16 }}>
                            {dryRunReport.published.map((item) => (
                                <li key={item.fb_post_id} className="adm-stats-list-item">
                                    <div className="adm-stats-list-top">
                                        <span className="adm-stats-list-name" title={item.detected_title}>
                                            <span className="adm-art-badge adm-art-badge--pub" style={{ marginRight: 8 }}>
                                                {item.detected_category}
                                            </span>
                                            {item.detected_title}
                                        </span>
                                        <span style={{ fontSize: 12, color: '#6B7280', whiteSpace: 'nowrap' }}>
                                            {item.stats?.words || 0} mots · {item.has_image ? 'Image OK' : 'Sans image'}
                                        </span>
                                    </div>
                                </li>
                            ))}
                        </ul>
                    ) : (
                        <p className="adm-stats-empty" style={{ marginBottom: 14 }}>
                            Aucun nouveau post éligible trouvé parmi les {dryRunReport.fetched_from_facebook || 0} derniers posts.
                        </p>
                    )}

                    {dryRunReport.skipped?.length > 0 && (
                        <details>
                            <summary style={{ cursor: 'pointer', fontSize: 13, fontWeight: 700, color: '#4B5563' }}>
                                Voir les {dryRunReport.skipped.length} post(s) filtrés / ignorés
                            </summary>
                            <ul className="adm-stats-list" style={{ marginTop: 12 }}>
                                {dryRunReport.skipped.map((item) => {
                                    const meta = DECISION_META[item.decision] || { label: item.decision, cls: 'adm-art-badge--draft' };
                                    return (
                                        <li key={item.fb_post_id} className="adm-stats-list-item">
                                            <div className="adm-stats-list-top">
                                                <span className="adm-stats-list-name">
                                                    <span className={`adm-art-badge ${meta.cls}`} style={{ marginRight: 8 }}>
                                                        {meta.label}
                                                    </span>
                                                    {item.excerpt || '(Post sans texte)'}
                                                </span>
                                            </div>
                                            <span style={{ fontSize: 12, color: '#6B7280' }}>{item.reason}</span>
                                        </li>
                                    );
                                })}
                            </ul>
                        </details>
                    )}
                </div>
            )}

            {/* Journal historique de synchronisation */}
            <div className="adm-art-card">
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 14, gap: 10 }}>
                    <h2 className="adm-art-card-title" style={{ marginBottom: 0 }}>
                        Journal des publications Facebook analysées ({logs.length})
                    </h2>
                    <button
                        type="button"
                        className="adm-art-btn adm-art-btn--ghost"
                        onClick={loadLogs}
                        disabled={loadingLogs}
                    >
                        {loadingLogs ? 'Actualisation...' : 'Actualiser'}
                    </button>
                </div>

                {loadingLogs ? (
                    <p className="adm-stats-empty">Chargement du journal...</p>
                ) : logs.length === 0 ? (
                    <p className="adm-stats-empty">
                        Aucune publication Facebook synchronisée pour le moment. Une fois votre variable{' '}
                        <code>FACEBOOK_PAGE_ACCESS_TOKEN</code> ajoutée dans Vercel, cliquez sur « Simuler (50 posts) » ou « Importer les 50 derniers posts ».
                    </p>
                ) : (
                    <ul className="adm-stats-list">
                        {logs.map((row) => {
                            const meta = DECISION_META[row.decision] || { label: row.decision, cls: 'adm-art-badge--draft' };
                            return (
                                <li
                                    key={row.fb_post_id}
                                    className="adm-stats-list-item"
                                    style={{ paddingBottom: 10, borderBottom: '1px solid #F3F4F6' }}
                                >
                                    <div className="adm-stats-list-top">
                                        <span className="adm-stats-list-name" title={row.raw_excerpt}>
                                            <span className={`adm-art-badge ${meta.cls}`} style={{ marginRight: 8 }}>
                                                {meta.label}
                                            </span>
                                            {row.raw_excerpt || row.fb_post_id}
                                        </span>
                                        <span style={{ fontSize: 12, color: '#6B7280', whiteSpace: 'nowrap' }}>
                                            {formatFrenchDate(row.fb_created_time || row.synced_at)}
                                        </span>
                                    </div>
                                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10, flexWrap: 'wrap' }}>
                                        <span style={{ fontSize: 12.5, color: '#6B7280' }}>{row.reason}</span>
                                        <div style={{ display: 'flex', gap: 10, fontSize: 12.5 }}>
                                            {row.fb_permalink && (
                                                <a
                                                    href={row.fb_permalink}
                                                    target="_blank"
                                                    rel="noopener noreferrer"
                                                    style={{ color: '#1877F2', fontWeight: 600 }}
                                                >
                                                    Post Facebook ↗
                                                </a>
                                            )}
                                            {row.article_id && (
                                                <Link to="/admin/articles" style={{ color: '#111111', fontWeight: 700 }}>
                                                    Voir dans Articles
                                                </Link>
                                            )}
                                        </div>
                                    </div>
                                </li>
                            );
                        })}
                    </ul>
                )}
            </div>
        </section>
    );
}
