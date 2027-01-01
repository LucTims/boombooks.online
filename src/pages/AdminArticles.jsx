import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { supabase } from '../lib/supabaseClient';
import { cleanFacebookPost, estimateReadTime, slugify } from '../lib/facebookPostCleaner';
import { compressImageToWebP, formatBytes } from '../lib/imageCompress';
import { CTA_PRESETS, formatFrenchDate, invalidateArticlesCache } from '../lib/articlesStore';
import AdminStatsPanel from '../components/AdminStatsPanel';
import AdminFacebookSyncPanel from '../components/AdminFacebookSyncPanel';
import './AdminArticles.css';

const PLACEMENT_OPTIONS = [
    {
        id: 'hero',
        title: 'Grand Titre (Principal)',
        desc: 'Apparaît en grand format principal (jusqu’à 3 par page : le plus récent passe en #1, les précédents descendent en #2 et #3).',
    },
    {
        id: 'side',
        title: 'Colonne de droite',
        desc: 'Apparaît dans les 2 articles empilés à droite d’un Grand Titre.',
    },
    {
        id: 'grid',
        title: 'Grille de 3 en bas',
        desc: 'Apparaît dans la ligne de 3 articles sous chaque Grand Titre.',
    },
];

const PLACEMENT_LABELS = {
    hero: 'Grande Une',
    side: 'Colonne droite',
    grid: 'Grille 3 col.',
};

const EMPTY_FORM = {
    id: null,
    title: '',
    slug: '',
    excerpt: '',
    content: '',
    category: 'batisseurs',
    image_url: '',
    image_alt: '',
    read_time: '4 min',
    home_placement: 'grid',
    status: 'published',
    cta_preset: 'pggi',
    cta_title: '',
    cta_text: '',
    cta_button_label: '',
    cta_button_url: '',
};

export default function AdminArticles({ initialView = 'list' }) {
    const [view, setView] = useState(initialView); // 'list' | 'editor' | 'stats'
    const [viewsBySlug, setViewsBySlug] = useState({});
    const [articles, setArticles] = useState([]);
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [revisingAi, setRevisingAi] = useState(false);
    const [syncingFb, setSyncingFb] = useState(false);
    const [uploading, setUploading] = useState(false);
    const [uploadNote, setUploadNote] = useState('');
    const [rawFacebookPost, setRawFacebookPost] = useState('');
    const [form, setForm] = useState(EMPTY_FORM);
    const [feedback, setFeedback] = useState(null); // { type: 'success'|'error', text, slug? }

    useEffect(() => {
        document.title =
            view === 'stats'
                ? 'Visites & Clics · Admin BoomBooks'
                : view === 'facebook'
                    ? 'Auto Facebook · Admin BoomBooks'
                    : 'Publier un article · Admin BoomBooks';
    }, [view]);

    useEffect(() => {
        let active = true;
        supabase
            .from('media_metric_counts')
            .select('metric_key,count')
            .eq('metric_type', 'article')
            .limit(4000)
            .then(({ data }) => {
                if (!active || !Array.isArray(data)) return;
                const totals = {};
                for (const r of data) {
                    totals[r.metric_key] = (totals[r.metric_key] || 0) + Number(r.count || 0);
                }
                setViewsBySlug(totals);
            })
            .catch(() => {});
        return () => { active = false; };
    }, []);

    const fetchArticlesFromDb = useCallback(async () => {
        const { data, error } = await supabase
            .from('media_articles')
            .select('*')
            .order('published_at', { ascending: false });
        if (error) throw error;
        return data || [];
    }, []);

    const loadArticles = useCallback(async () => {
        setLoading(true);
        try {
            const list = await fetchArticlesFromDb();
            setArticles(list);
        } catch (err) {
            setFeedback({ type: 'error', text: err.message || 'Impossible de charger les articles.' });
        } finally {
            setLoading(false);
        }
    }, [fetchArticlesFromDb]);

    useEffect(() => {
        let active = true;
        fetchArticlesFromDb()
            .then((list) => {
                if (active) setArticles(list);
            })
            .catch((err) => {
                if (active) setFeedback({ type: 'error', text: err.message || 'Impossible de charger les articles.' });
            })
            .finally(() => {
                if (active) setLoading(false);
            });
        return () => { active = false; };
    }, [fetchArticlesFromDb]);

    const openNewEditor = () => {
        setForm(EMPTY_FORM);
        setRawFacebookPost('');
        setUploadNote('');
        setFeedback(null);
        setView('editor');
        window.scrollTo({ top: 0, behavior: 'smooth' });
    };

    const openEditEditor = (row) => {
        setForm({
            id: row.id,
            title: row.title || '',
            slug: row.slug || '',
            excerpt: row.excerpt || '',
            content: row.content || '',
            category: row.category || 'batisseurs',
            image_url: row.image_url || '',
            image_alt: row.image_alt || '',
            read_time: row.read_time || '4 min',
            home_placement: ['hero', 'side', 'grid'].includes(row.home_placement)
                ? row.home_placement
                : row.is_featured
                    ? 'hero'
                    : 'grid',
            status: row.status || 'published',
            cta_preset: row.cta_preset || 'pggi',
            cta_title: row.cta_title || '',
            cta_text: row.cta_text || '',
            cta_button_label: row.cta_button_label || '',
            cta_button_url: row.cta_button_url || '',
        });
        setRawFacebookPost('');
        setUploadNote('');
        setFeedback(null);
        setView('editor');
        window.scrollTo({ top: 0, behavior: 'smooth' });
    };

    const handleAutoCleanFacebook = () => {
        const cleaned = cleanFacebookPost(rawFacebookPost);
        if (!cleaned) {
            setFeedback({ type: 'error', text: 'Collez d’abord votre post Facebook dans la zone ci-dessus.' });
            return;
        }
        setForm((prev) => ({
            ...prev,
            title: cleaned.title,
            slug: prev.id ? prev.slug : cleaned.slug,
            excerpt: cleaned.excerpt,
            content: cleaned.content,
            category: cleaned.category,
            read_time: cleaned.readTime,
            cta_preset: cleaned.ctaPreset,
            image_alt: cleaned.title,
        }));
        setFeedback({
            type: 'success',
            text: 'Post nettoyé automatiquement : polices Unicode converties, mots censurés réparés, CTA Facebook et fautes courantes corrigés.',
        });
    };

    const handleAiReviseFacebook = async () => {
        const sourceText = rawFacebookPost.trim()
            || [form.title.trim(), form.content.trim()].filter(Boolean).join('\n\n');
        if (!sourceText) {
            setFeedback({ type: 'error', text: 'Collez d’abord votre post Facebook ou saisissez un texte à réviser.' });
            return;
        }

        setRevisingAi(true);
        setFeedback(null);

        try {
            const { data: sessionData } = await supabase.auth.getSession();
            const accessToken = sessionData?.session?.access_token;
            if (!accessToken) {
                throw new Error('Session administrateur expirée. Reconnectez-vous.');
            }

            const resp = await fetch('/api/revise-article', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    Authorization: `Bearer ${accessToken}`,
                },
                body: JSON.stringify({ raw_text: sourceText }),
            });
            const data = await resp.json().catch(() => ({}));
            if (!resp.ok) {
                throw new Error(data.error || `Erreur serveur (${resp.status})`);
            }

            setForm((prev) => ({
                ...prev,
                title: data.title || prev.title,
                slug: prev.id ? prev.slug : (data.slug || prev.slug),
                excerpt: data.excerpt || prev.excerpt,
                content: data.content || prev.content,
                category: data.category || prev.category,
                read_time: data.readTime || prev.read_time,
                cta_preset: data.ctaPreset || prev.cta_preset,
                image_alt: data.imageAlt || data.title || prev.image_alt,
            }));

            setFeedback({
                type: 'success',
                text: data.aiNote || 'Article révisé : orthographe corrigée, traces Facebook supprimées et structure SEO/IA appliquée.',
            });
        } catch (err) {
            setFeedback({ type: 'error', text: err.message || 'Impossible de lancer la révision IA.' });
        } finally {
            setRevisingAi(false);
        }
    };

    const handleImageUpload = async (e) => {
        const file = e.target.files?.[0];
        if (!file) return;
        setUploading(true);
        setUploadNote('');
        setFeedback(null);

        try {
            const compressed = await compressImageToWebP(file, { maxSide: 1200, quality: 0.82 });
            const baseName = slugify(form.title || file.name.replace(/\.[^.]+$/, '')) || 'article';
            const path = `${baseName}-${Date.now()}.${compressed.ext}`;

            const { error: upErr } = await supabase.storage
                .from('article-images')
                .upload(path, compressed.blob, {
                    contentType: compressed.mimeType,
                    cacheControl: '31536000',
                    upsert: false,
                });
            if (upErr) throw upErr;

            const { data } = supabase.storage.from('article-images').getPublicUrl(path);
            setForm((prev) => ({
                ...prev,
                image_url: data.publicUrl,
                image_alt: prev.image_alt || prev.title,
            }));
            setUploadNote(
                `Image compressée : ${formatBytes(compressed.originalBytes)} → ${formatBytes(compressed.compressedBytes)} (${compressed.width}×${compressed.height}px)`
            );
        } catch (err) {
            setFeedback({ type: 'error', text: err.message || 'Erreur lors de l’envoi de l’image.' });
        } finally {
            setUploading(false);
            e.target.value = '';
        }
    };

    const handleSave = async (targetStatus) => {
        const cleanTitle = form.title.trim();
        const cleanContent = form.content.trim();
        if (!cleanTitle || !cleanContent) {
            setFeedback({ type: 'error', text: 'Le titre et le contenu sont obligatoires avant de publier.' });
            return;
        }

        setSaving(true);
        setFeedback(null);

        try {
            const finalSlug = slugify(form.slug || cleanTitle) || `article-${Date.now()}`;
            const finalReadTime = form.read_time.trim() || estimateReadTime(cleanContent);
            const finalExcerpt =
                form.excerpt.trim() ||
                cleanContent.split('\n').find((l) => l.trim() && !l.trim().startsWith('## '))?.slice(0, 210) ||
                '';

            const payload = {
                title: cleanTitle,
                slug: finalSlug,
                excerpt: finalExcerpt,
                content: cleanContent,
                category: ['batisseurs', 'histoire', 'livres'].includes(form.category) ? form.category : 'batisseurs',
                image_url: form.image_url.trim(),
                image_alt: form.image_alt.trim() || cleanTitle,
                read_time: finalReadTime,
                is_featured: form.home_placement === 'hero',
                home_placement: form.home_placement || 'grid',
                status: targetStatus,
                cta_preset: form.cta_preset || 'pggi',
                cta_title: form.cta_title.trim(),
                cta_text: form.cta_text.trim(),
                cta_button_label: form.cta_button_label.trim(),
                cta_button_url: form.cta_button_url.trim(),
                updated_at: new Date().toISOString(),
            };

            let savedRow;
            if (form.id) {
                const { data, error } = await supabase
                    .from('media_articles')
                    .update(payload)
                    .eq('id', form.id)
                    .select()
                    .single();
                if (error) throw error;
                savedRow = data;
            } else {
                const { data, error } = await supabase
                    .from('media_articles')
                    .insert({ ...payload, published_at: new Date().toISOString() })
                    .select()
                    .single();
                if (error) throw error;
                savedRow = data;
            }

            invalidateArticlesCache();
            await loadArticles();
            setView('list');
            setFeedback({
                type: 'success',
                text:
                    targetStatus === 'published'
                        ? `Article « ${savedRow.title} » publié en direct sur BoomBooks !`
                        : `Brouillon « ${savedRow.title} » enregistré.`,
                slug: targetStatus === 'published' ? savedRow.slug : null,
            });
            window.scrollTo({ top: 0, behavior: 'smooth' });
        } catch (err) {
            const msg = err?.code === '23505'
                ? 'Cette URL (slug) existe déjà. Modifiez légèrement le champ URL.'
                : err.message || 'Erreur lors de la sauvegarde.';
            setFeedback({ type: 'error', text: msg });
        } finally {
            setSaving(false);
        }
    };

    const handleSyncFacebookNow = async () => {
        setSyncingFb(true);
        setFeedback(null);
        try {
            const { data: sessionData } = await supabase.auth.getSession();
            const accessToken = sessionData?.session?.access_token;
            if (!accessToken) {
                throw new Error('Session administrateur expirée. Reconnectez-vous.');
            }
            const resp = await fetch('/api/sync-facebook', {
                method: 'POST',
                headers: {
                    Authorization: `Bearer ${accessToken}`,
                },
            });
            const data = await resp.json().catch(() => ({}));
            if (!resp.ok) {
                throw new Error(data.message || data.error || `Erreur serveur (${resp.status})`);
            }
            const pubCount = Array.isArray(data.published) ? data.published.length : 0;
            const skipCount = Array.isArray(data.skipped) ? data.skipped.length : 0;
            if (pubCount > 0) {
                invalidateArticlesCache();
                await loadArticles();
            }
            setFeedback({
                type: 'success',
                text:
                    pubCount > 0
                        ? `Sync Facebook terminée : ${pubCount} nouvel article publié automatiquement (${skipCount} post(s) ignoré(s) : vidéos, carrousels ou courts).`
                        : `Sync Facebook terminée : aucun nouvel article long à publier (${skipCount} ignoré(s), ${data.already_processed || 0} déjà traité(s)).`,
                slug: pubCount === 1 ? data.published[0]?.slug : null,
            });
        } catch (err) {
            setFeedback({ type: 'error', text: err.message || 'Impossible de synchroniser Facebook.' });
        } finally {
            setSyncingFb(false);
        }
    };

    const handleDelete = async (row) => {
        const ok = window.confirm(`Supprimer définitivement l’article « ${row.title} » ?`);
        if (!ok) return;
        try {
            const { error } = await supabase.from('media_articles').delete().eq('id', row.id);
            if (error) throw error;
            invalidateArticlesCache();
            await loadArticles();
            setFeedback({ type: 'success', text: `Article « ${row.title} » supprimé.` });
        } catch (err) {
            setFeedback({ type: 'error', text: err.message || 'Erreur lors de la suppression.' });
        }
    };

    return (
        <div className="adm-art-page">
            <header className="adm-art-header">
                <div className="adm-art-header-inner">
                    <div className="adm-art-brand">
                        <Link to="/" className="adm-art-logo">
                            BoomBooks
                        </Link>
                        <nav className="adm-art-nav" aria-label="Navigation administration">
                            <Link to="/admin/articles" className={`adm-art-nav-link ${view !== 'stats' && view !== 'facebook' ? 'is-active' : ''}`} onClick={() => setView('list')}>
                                Articles
                            </Link>
                            <Link to="/admin/stats" className={`adm-art-nav-link ${view === 'stats' ? 'is-active' : ''}`} onClick={() => setView('stats')}>
                                Visites & Clics
                            </Link>
                            <button
                                type="button"
                                className={`adm-art-nav-link ${view === 'facebook' ? 'is-active' : ''}`}
                                style={{ background: 'none', border: 'none', cursor: 'pointer', fontFamily: 'inherit' }}
                                onClick={() => setView('facebook')}
                            >
                                Auto Facebook
                            </button>
                            <Link to="/admin" className="adm-art-nav-link">
                                Leads PGGI
                            </Link>
                        </nav>
                    </div>

                    <div style={{ display: 'flex', gap: 8 }}>
                        <Link to="/" className="adm-art-btn adm-art-btn--ghost">
                            Voir le site
                        </Link>
                        {view !== 'editor' && (
                            <button
                                type="button"
                                className="adm-art-btn adm-art-btn--ghost"
                                onClick={handleSyncFacebookNow}
                                disabled={syncingFb}
                            >
                                {syncingFb ? 'Sync Facebook...' : 'Sync Facebook'}
                            </button>
                        )}
                        {view !== 'editor' && (
                            <button type="button" className="adm-art-btn adm-art-btn--blue" onClick={openNewEditor}>
                                + Nouvel article
                            </button>
                        )}
                    </div>
                </div>
            </header>

            <main className="adm-art-container">
                {feedback && (
                    <div className={`adm-art-alert adm-art-alert--${feedback.type}`} role="status">
                        <span>{feedback.text}</span>
                        {feedback.slug && (
                            <Link to={`/article/${feedback.slug}`} className="adm-art-btn adm-art-btn--blue">
                                Voir l’article publié →
                            </Link>
                        )}
                    </div>
                )}

                {view === 'stats' ? (
                    <AdminStatsPanel articles={articles} />
                ) : view === 'facebook' ? (
                    <AdminFacebookSyncPanel
                        onArticlesChanged={() => {
                            invalidateArticlesCache();
                            loadArticles();
                        }}
                    />
                ) : view === 'list' ? (
                    <>
                        <div className="adm-art-top-row">
                            <div>
                                <h1 className="adm-art-title">Studio de publication</h1>
                                <p className="adm-art-sub">
                                    Collez vos posts Facebook, corrigez tout en 1 clic et publiez directement sur BoomBooks.
                                </p>
                            </div>
                            <button type="button" className="adm-art-btn adm-art-btn--blue" onClick={openNewEditor}>
                                + Publier un nouveau post
                            </button>
                        </div>

                        {loading ? (
                            <div className="adm-art-card" style={{ textAlign: 'center', color: '#5A5A5A' }}>
                                Chargement de vos articles...
                            </div>
                        ) : articles.length === 0 ? (
                            <div className="adm-art-card" style={{ textAlign: 'center', padding: '48px 24px' }}>
                                <h2 className="adm-art-card-title" style={{ marginBottom: 8 }}>
                                    Aucun article publié depuis le studio pour l’instant
                                </h2>
                                <p className="adm-art-sub" style={{ marginBottom: 20 }}>
                                    Cliquez sur le bouton ci-dessous pour coller votre premier post Facebook (par exemple
                                    votre Top 10 du Burkina Faso) et le publier en 30 secondes.
                                </p>
                                <button type="button" className="adm-art-btn adm-art-btn--blue" onClick={openNewEditor}>
                                    + Créer mon premier article
                                </button>
                            </div>
                        ) : (
                            <div className="adm-art-list">
                                {articles.map((row) => (
                                    <div key={row.id} className="adm-art-row">
                                        <div className="adm-art-thumb">
                                            {row.image_url ? (
                                                <img src={row.image_url} alt={row.title} />
                                            ) : null}
                                        </div>

                                        <div className="adm-art-row-info">
                                            <div className="adm-art-badges">
                                                <span className="adm-art-badge adm-art-badge--cat">
                                                    {row.category === 'livres' ? 'Livres' : row.category === 'histoire' ? 'Histoire' : 'Bâtisseurs'}
                                                </span>
                                                <span
                                                    className={`adm-art-badge ${
                                                        row.status === 'published'
                                                            ? 'adm-art-badge--pub'
                                                            : 'adm-art-badge--draft'
                                                    }`}
                                                >
                                                    {row.status === 'published' ? 'Publié' : 'Brouillon'}
                                                </span>
                                                {(row.home_placement === 'hero' || row.is_featured) && (
                                                    <span className="adm-art-badge adm-art-badge--feat">
                                                        {PLACEMENT_LABELS.hero}
                                                    </span>
                                                )}
                                                {row.home_placement === 'side' && (
                                                    <span className="adm-art-badge adm-art-badge--side">
                                                        {PLACEMENT_LABELS.side}
                                                    </span>
                                                )}
                                                {(!row.home_placement || row.home_placement === 'grid') && !row.is_featured && (
                                                    <span className="adm-art-badge adm-art-badge--draft">
                                                        {PLACEMENT_LABELS.grid}
                                                    </span>
                                                )}
                                            </div>
                                            <h3 className="adm-art-row-title">{row.title}</h3>
                                            {viewsBySlug[row.slug] > 0 && (
                                                <span className="adm-art-badge adm-art-badge--views" style={{ display: 'inline-block', marginBottom: 4, marginRight: 6 }}>
                                                    {viewsBySlug[row.slug]} {viewsBySlug[row.slug] > 1 ? 'lectures' : 'lecture'}
                                                </span>
                                            )}
                                            {Number(row.likes_count || 0) > 0 && (
                                                <span className="adm-art-badge adm-art-badge--cat" style={{ display: 'inline-block', marginBottom: 4 }}>
                                                    ♥ {row.likes_count}
                                                </span>
                                            )}
                                            <div className="adm-art-row-meta">
                                                {formatFrenchDate(row.published_at || row.created_at)} · {row.read_time} · /article/{row.slug}
                                            </div>
                                        </div>

                                        <div className="adm-art-row-actions">
                                            {row.status === 'published' && (
                                                <Link
                                                    to={`/article/${row.slug}`}
                                                    className="adm-art-btn adm-art-btn--ghost"
                                                >
                                                    Voir
                                                </Link>
                                            )}
                                            <button
                                                type="button"
                                                className="adm-art-btn adm-art-btn--dark"
                                                onClick={() => openEditEditor(row)}
                                            >
                                                Modifier
                                            </button>
                                            <button
                                                type="button"
                                                className="adm-art-btn adm-art-btn--danger"
                                                onClick={() => handleDelete(row)}
                                            >
                                                Supprimer
                                            </button>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        )}
                    </>
                ) : (
                    <>
                        <div className="adm-art-top-row">
                            <div>
                                <h1 className="adm-art-title">
                                    {form.id ? 'Modifier l’article' : 'Publier un nouvel article'}
                                </h1>
                                <p className="adm-art-sub">
                                    Tout lien (boutique ou WhatsApp) collé dans le texte devient automatiquement cliquable.
                                </p>
                            </div>
                            <button
                                type="button"
                                className="adm-art-btn adm-art-btn--ghost"
                                onClick={() => setView('list')}
                            >
                                ← Retour à la liste
                            </button>
                        </div>

                        {/* Étape 1 : Coller un post Facebook brut */}
                        <section className="adm-art-fb-box">
                            <div className="adm-art-fb-head">
                                <h2>1. Coller votre post Facebook (correction & révision SEO)</h2>
                                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                                    <button
                                        type="button"
                                        className="adm-art-btn adm-art-btn--ghost"
                                        onClick={handleAutoCleanFacebook}
                                        disabled={revisingAi}
                                    >
                                        Nettoyage rapide
                                    </button>
                                    <button
                                        type="button"
                                        className="adm-art-btn adm-art-btn--blue"
                                        onClick={handleAiReviseFacebook}
                                        disabled={revisingAi}
                                    >
                                        {revisingAi ? 'Révision IA en cours...' : 'Réviser avec l’IA (Orthographe + SEO)'}
                                    </button>
                                </div>
                            </div>
                            <p className="adm-art-fb-note">
                                Collez votre texte tel quel : polices Unicode, mots censurés (r!chesse, @rgent, m!ll!ons...),
                                appels « en commentaire », CTA Facebook (abonne-toi, like, partage, hashtags) et fautes
                                d’orthographe sont corrigés et restructurés pour Google et les moteurs IA.
                            </p>
                            <textarea
                                className="adm-art-textarea"
                                rows={6}
                                value={rawFacebookPost}
                                onChange={(e) => setRawFacebookPost(e.target.value)}
                                placeholder="Collez ici votre post Facebook brut..."
                            />
                        </section>

                        {/* Étape 2 : Image (compression WebP auto pour rester gratuit) */}
                        <section className="adm-art-card">
                            <h2 className="adm-art-card-title">2. Image de l’article (carrée, 4:5 ou paysage)</h2>
                            <div className="adm-art-upload-row">
                                <div className="adm-art-preview">
                                    {form.image_url ? (
                                        <img src={form.image_url} alt="Aperçu" />
                                    ) : (
                                        <span style={{ fontSize: 12.5, color: '#767676', padding: 12, textAlign: 'center' }}>
                                            Aucune image
                                        </span>
                                    )}
                                </div>

                                <div className="adm-art-upload-controls">
                                    <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap', marginBottom: 12 }}>
                                        <label className="adm-art-btn adm-art-btn--blue">
                                            {uploading ? 'Compression & envoi...' : 'Importer une image'}
                                            <input
                                                type="file"
                                                accept="image/*"
                                                hidden
                                                disabled={uploading}
                                                onChange={handleImageUpload}
                                            />
                                        </label>
                                        {form.image_url && (
                                            <button
                                                type="button"
                                                className="adm-art-btn adm-art-btn--ghost"
                                                onClick={() => {
                                                    setForm((p) => ({ ...p, image_url: '' }));
                                                    setUploadNote('');
                                                }}
                                            >
                                                Retirer
                                            </button>
                                        )}
                                    </div>
                                    <p className="adm-art-help" style={{ marginBottom: 10 }}>
                                        Compressée automatiquement en WebP léger (~80 Ko) pour économiser votre stockage
                                        gratuit Supabase, et affichée sans rognage sur la page de lecture.
                                    </p>
                                    {uploadNote && <span className="adm-art-savings">{uploadNote}</span>}

                                    <div className="adm-art-field" style={{ marginTop: 14, marginBottom: 0 }}>
                                        <label htmlFor="adm-img-url">Ou coller un lien d’image (optionnel)</label>
                                        <input
                                            id="adm-img-url"
                                            type="text"
                                            className="adm-art-input"
                                            value={form.image_url}
                                            onChange={(e) => setForm((p) => ({ ...p, image_url: e.target.value }))}
                                            placeholder="https://... ou /images/media/..."
                                        />
                                    </div>
                                </div>
                            </div>
                        </section>

                        {/* Étape 3 : Titre, Rubrique & Contenu */}
                        <section className="adm-art-card">
                            <h2 className="adm-art-card-title">3. Contenu et mise en page</h2>

                            <div className="adm-art-field">
                                <label htmlFor="adm-title">Titre de l’article *</label>
                                <input
                                    id="adm-title"
                                    type="text"
                                    className="adm-art-input"
                                    value={form.title}
                                    onChange={(e) => {
                                        const val = e.target.value;
                                        setForm((p) => ({
                                            ...p,
                                            title: val,
                                            slug: p.id ? p.slug : slugify(val),
                                        }));
                                    }}
                                    placeholder="Ex. Top 10 des plus grandes fortunes du Burkina Faso"
                                />
                            </div>

                            <div className="adm-art-grid-3">
                                <div className="adm-art-field">
                                    <label htmlFor="adm-category">Rubrique</label>
                                    <select
                                        id="adm-category"
                                        className="adm-art-select"
                                        value={form.category}
                                        onChange={(e) => setForm((p) => ({ ...p, category: e.target.value }))}
                                    >
                                        <option value="batisseurs">Bâtisseurs</option>
                                        <option value="histoire">Histoire</option>
                                        <option value="livres">Livres (Résumés)</option>
                                    </select>
                                </div>

                                <div className="adm-art-field">
                                    <label htmlFor="adm-readtime">Temps de lecture</label>
                                    <input
                                        id="adm-readtime"
                                        type="text"
                                        className="adm-art-input"
                                        value={form.read_time}
                                        onChange={(e) => setForm((p) => ({ ...p, read_time: e.target.value }))}
                                        placeholder="Ex. 5 min"
                                    />
                                </div>

                                <div className="adm-art-field">
                                    <label htmlFor="adm-slug">Lien URL (slug)</label>
                                    <input
                                        id="adm-slug"
                                        type="text"
                                        className="adm-art-input"
                                        value={form.slug}
                                        onChange={(e) => setForm((p) => ({ ...p, slug: slugify(e.target.value) }))}
                                        placeholder="top-10-fortunes-burkina-faso"
                                    />
                                </div>
                            </div>

                            <div className="adm-art-field">
                                <label htmlFor="adm-excerpt">Début du post (affiché sur l’Accueil)</label>
                                <textarea
                                    id="adm-excerpt"
                                    rows={2}
                                    className="adm-art-textarea"
                                    value={form.excerpt}
                                    onChange={(e) => setForm((p) => ({ ...p, excerpt: e.target.value }))}
                                    placeholder="Les 2 premières phrases d’accroche visibles avant « Voir plus »..."
                                />
                            </div>

                            <div className="adm-art-field">
                                <label htmlFor="adm-content">Texte complet de l’article *</label>
                                <textarea
                                    id="adm-content"
                                    rows={14}
                                    className="adm-art-textarea"
                                    value={form.content}
                                    onChange={(e) =>
                                        setForm((p) => ({
                                            ...p,
                                            content: e.target.value,
                                            read_time: estimateReadTime(e.target.value),
                                        }))
                                    }
                                    placeholder="Utilisez ## pour un sous-titre, - pour une liste, > pour une citation. Vous pouvez coller un lien https://boombooks.shop/... ou https://wa.me/... directement dans le texte."
                                />
                                <span className="adm-art-help">
                                    Astuce : collez directement vos liens boutique ou WhatsApp dans le texte (ou sous la
                                    forme [Obtenir le livre](https://boombooks.shop/...)), ils seront automatiquement
                                    cliquables en bleu.
                                </span>
                            </div>

                            <div className="adm-art-field" style={{ marginBottom: 0 }}>
                                <label>Position sur la page d’accueil</label>
                                <div className="adm-art-placement-grid" role="radiogroup" aria-label="Position sur la page d'accueil">
                                    {PLACEMENT_OPTIONS.map((opt) => {
                                        const active = form.home_placement === opt.id;
                                        return (
                                            <button
                                                key={opt.id}
                                                type="button"
                                                role="radio"
                                                aria-checked={active}
                                                className={`adm-art-placement-card${active ? ' is-active' : ''}`}
                                                onClick={() => setForm((p) => ({ ...p, home_placement: opt.id }))}
                                            >
                                                <div className={`adm-art-placement-wire adm-art-placement-wire--${opt.id}`} aria-hidden="true">
                                                    {opt.id === 'hero' && (
                                                        <>
                                                            <div className="adm-art-wire-box is-on" />
                                                            <div className="adm-art-wire-stack">
                                                                <div className="adm-art-wire-box" />
                                                                <div className="adm-art-wire-box" />
                                                            </div>
                                                        </>
                                                    )}
                                                    {opt.id === 'side' && (
                                                        <>
                                                            <div className="adm-art-wire-box" />
                                                            <div className="adm-art-wire-stack">
                                                                <div className="adm-art-wire-box is-on" />
                                                                <div className="adm-art-wire-box is-on" />
                                                            </div>
                                                        </>
                                                    )}
                                                    {opt.id === 'grid' && (
                                                        <>
                                                            <div className="adm-art-wire-box is-on" />
                                                            <div className="adm-art-wire-box is-on" />
                                                            <div className="adm-art-wire-box is-on" />
                                                        </>
                                                    )}
                                                </div>
                                                <span className="adm-art-placement-title">{opt.title}</span>
                                                <span className="adm-art-placement-desc">{opt.desc}</span>
                                            </button>
                                        );
                                    })}
                                </div>
                            </div>
                        </section>

                        {/* Étape 4 : Encart CTA en bas d'article */}
                        <section className="adm-art-card">
                            <h2 className="adm-art-card-title">4. Encart d’action en bas de l’article</h2>
                            <div className="adm-art-field">
                                <label htmlFor="adm-cta-preset">Type d’encart (fond blanc, boutons bleus)</label>
                                <select
                                    id="adm-cta-preset"
                                    className="adm-art-select"
                                    value={form.cta_preset}
                                    onChange={(e) => setForm((p) => ({ ...p, cta_preset: e.target.value }))}
                                >
                                    {Object.values(CTA_PRESETS).map((preset) => (
                                        <option key={preset.id} value={preset.id}>
                                            {preset.label}
                                        </option>
                                    ))}
                                </select>
                            </div>

                            {form.cta_preset === 'custom' && (
                                <div className="adm-art-grid-2">
                                    <div className="adm-art-field">
                                        <label htmlFor="adm-cta-title">Titre de l’encart</label>
                                        <input
                                            id="adm-cta-title"
                                            type="text"
                                            className="adm-art-input"
                                            value={form.cta_title}
                                            onChange={(e) => setForm((p) => ({ ...p, cta_title: e.target.value }))}
                                            placeholder="Ex. En route vers la liberté financière"
                                        />
                                    </div>
                                    <div className="adm-art-field">
                                        <label htmlFor="adm-cta-btn-label">Texte du bouton bleu</label>
                                        <input
                                            id="adm-cta-btn-label"
                                            type="text"
                                            className="adm-art-input"
                                            value={form.cta_button_label}
                                            onChange={(e) => setForm((p) => ({ ...p, cta_button_label: e.target.value }))}
                                            placeholder="Ex. Obtenir le livre (655 FCFA) →"
                                        />
                                    </div>
                                    <div className="adm-art-field">
                                        <label htmlFor="adm-cta-text">Courte description</label>
                                        <input
                                            id="adm-cta-text"
                                            type="text"
                                            className="adm-art-input"
                                            value={form.cta_text}
                                            onChange={(e) => setForm((p) => ({ ...p, cta_text: e.target.value }))}
                                            placeholder="Ex. Le guide pratique pour maîtriser son budget et épargner."
                                        />
                                    </div>
                                    <div className="adm-art-field">
                                        <label htmlFor="adm-cta-url">Lien du bouton (boutique ou WhatsApp)</label>
                                        <input
                                            id="adm-cta-url"
                                            type="text"
                                            className="adm-art-input"
                                            value={form.cta_button_url}
                                            onChange={(e) => setForm((p) => ({ ...p, cta_button_url: e.target.value }))}
                                            placeholder="https://boombooks.shop/... ou https://wa.me/237674246355"
                                        />
                                    </div>
                                </div>
                            )}

                            <div className="adm-art-submit-bar">
                                <button
                                    type="button"
                                    className="adm-art-btn adm-art-btn--ghost"
                                    disabled={saving}
                                    onClick={() => setView('list')}
                                >
                                    Annuler
                                </button>
                                <button
                                    type="button"
                                    className="adm-art-btn adm-art-btn--dark"
                                    disabled={saving}
                                    onClick={() => handleSave('draft')}
                                >
                                    Enregistrer en brouillon
                                </button>
                                <button
                                    type="button"
                                    className="adm-art-btn adm-art-btn--blue"
                                    disabled={saving}
                                    onClick={() => handleSave('published')}
                                >
                                    {saving ? 'Publication...' : form.id ? 'Enregistrer & Publier' : 'Publier sur le site →'}
                                </button>
                            </div>
                        </section>
                    </>
                )}
            </main>
        </div>
    );
}
