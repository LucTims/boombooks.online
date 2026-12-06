import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { supabase } from '../lib/supabaseClient';

const PERIODS = [
    { id: '1', label: 'Aujourd’hui', days: 1 },
    { id: '7', label: '7 jours', days: 7 },
    { id: '30', label: '30 jours', days: 30 },
    { id: 'all', label: 'Tout', days: null },
];

function getCutoffDateIso(days) {
    if (!days) return null;
    const d = new Date();
    d.setUTCHours(0, 0, 0, 0);
    d.setUTCDate(d.getUTCDate() - (days - 1));
    return d.toISOString().slice(0, 10);
}

function formatShortDay(isoDay) {
    if (!isoDay) return '';
    const [, m, d] = String(isoDay).split('-');
    return `${d}/${m}`;
}

function formatNumber(n) {
    return Number(n || 0).toLocaleString('fr-FR');
}

function aggregateMetrics(rows, type, limit = 8) {
    const map = new Map();
    for (const r of rows) {
        if (r.metric_type !== type) continue;
        const prev = map.get(r.metric_key);
        if (prev) {
            prev.count += Number(r.count || 0);
            if (!prev.label && r.label) prev.label = r.label;
        } else {
            map.set(r.metric_key, {
                key: r.metric_key,
                label: r.label || r.metric_key,
                count: Number(r.count || 0),
            });
        }
    }
    return [...map.values()]
        .sort((a, b) => b.count - a.count)
        .slice(0, limit);
}

export default function AdminStatsPanel({ articles = [] }) {
    const [periodId, setPeriodId] = useState('7');
    const [dailyRows, setDailyRows] = useState([]);
    const [metricRows, setMetricRows] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');

    const articleTitleBySlug = useMemo(() => {
        const m = new Map();
        for (const a of articles) {
            if (a.slug) m.set(a.slug, a.title);
        }
        return m;
    }, [articles]);

    const fetchStats = useCallback(async (selectedPeriodId) => {
        const period = PERIODS.find((p) => p.id === selectedPeriodId) || PERIODS[1];
        const cutoff = getCutoffDateIso(period.days);

        let dailyQ = supabase
            .from('media_daily_stats')
            .select('day,page_views,unique_visitors,article_views,total_clicks,mobile_views,desktop_views')
            .order('day', { ascending: true })
            .limit(365);

        let metricsQ = supabase
            .from('media_metric_counts')
            .select('day,metric_type,metric_key,label,count')
            .limit(4000);

        if (cutoff) {
            dailyQ = dailyQ.gte('day', cutoff);
            metricsQ = metricsQ.gte('day', cutoff);
        }

        const [dailyRes, metricsRes] = await Promise.all([dailyQ, metricsQ]);
        if (dailyRes.error) throw dailyRes.error;
        if (metricsRes.error) throw metricsRes.error;

        return {
            daily: dailyRes.data || [],
            metrics: metricsRes.data || [],
        };
    }, []);

    useEffect(() => {
        let active = true;
        fetchStats(periodId)
            .then(({ daily, metrics }) => {
                if (active) {
                    setDailyRows(daily);
                    setMetricRows(metrics);
                    setError('');
                }
            })
            .catch((err) => {
                if (active) setError(err?.message || 'Impossible de charger les statistiques.');
            })
            .finally(() => {
                if (active) setLoading(false);
            });
        return () => { active = false; };
    }, [periodId, fetchStats]);

    const handlePeriodChange = (nextId) => {
        if (nextId === periodId) return;
        setLoading(true);
        setPeriodId(nextId);
    };

    const handleRefresh = () => {
        setLoading(true);
        fetchStats(periodId)
            .then(({ daily, metrics }) => {
                setDailyRows(daily);
                setMetricRows(metrics);
                setError('');
            })
            .catch((err) => setError(err?.message || 'Impossible de charger les statistiques.'))
            .finally(() => setLoading(false));
    };

    const totals = useMemo(() => {
        return dailyRows.reduce(
            (acc, r) => ({
                pageViews: acc.pageViews + Number(r.page_views || 0),
                uniqueVisitors: acc.uniqueVisitors + Number(r.unique_visitors || 0),
                articleViews: acc.articleViews + Number(r.article_views || 0),
                totalClicks: acc.totalClicks + Number(r.total_clicks || 0),
                mobileViews: acc.mobileViews + Number(r.mobile_views || 0),
                desktopViews: acc.desktopViews + Number(r.desktop_views || 0),
            }),
            { pageViews: 0, uniqueVisitors: 0, articleViews: 0, totalClicks: 0, mobileViews: 0, desktopViews: 0 }
        );
    }, [dailyRows]);

    const chartRows = useMemo(() => dailyRows.slice(-14), [dailyRows]);
    const maxDailyViews = useMemo(
        () => Math.max(1, ...chartRows.map((r) => Number(r.page_views || 0))),
        [chartRows]
    );

    const topArticles = useMemo(() => aggregateMetrics(metricRows, 'article', 8), [metricRows]);
    const topClicks = useMemo(() => aggregateMetrics(metricRows, 'click', 8), [metricRows]);
    const topReferrers = useMemo(() => aggregateMetrics(metricRows, 'referrer', 8), [metricRows]);
    const topPages = useMemo(() => aggregateMetrics(metricRows, 'page', 8), [metricRows]);

    const totalDevices = totals.mobileViews + totals.desktopViews;
    const mobilePct = totalDevices > 0 ? Math.round((totals.mobileViews / totalDevices) * 100) : 0;
    const desktopPct = totalDevices > 0 ? 100 - mobilePct : 0;

    return (
        <section className="adm-stats-wrap" aria-label="Statistiques de visites et clics BoomBooks">
            <div className="adm-art-top-row">
                <div>
                    <h1 className="adm-art-title">Visites & Clics</h1>
                    <p className="adm-art-sub">
                        Suivi en direct de votre audience sur boombooks.online, des lectures d’articles et des clics vers la Boutique, WhatsApp et le Test PGGI.
                    </p>
                </div>

                <div className="adm-stats-controls">
                    <div className="adm-stats-pills" role="tablist" aria-label="Période">
                        {PERIODS.map((p) => (
                            <button
                                key={p.id}
                                type="button"
                                role="tab"
                                aria-selected={periodId === p.id}
                                className={`adm-stats-pill ${periodId === p.id ? 'is-active' : ''}`}
                                onClick={() => handlePeriodChange(p.id)}
                            >
                                {p.label}
                            </button>
                        ))}
                    </div>
                    <button
                        type="button"
                        className="adm-art-btn adm-art-btn--ghost"
                        onClick={handleRefresh}
                        disabled={loading}
                    >
                        {loading ? 'Actualisation...' : 'Actualiser'}
                    </button>
                </div>
            </div>

            {error && <div className="adm-art-alert adm-art-alert--err">{error}</div>}

            {/* 4 cartes KPI principales */}
            <div className="adm-stats-kpis">
                <div className="adm-stats-kpi">
                    <span className="adm-stats-kpi-label">Visites (pages vues)</span>
                    <strong className="adm-stats-kpi-value">{formatNumber(totals.pageViews)}</strong>
                    <span className="adm-stats-kpi-sub">Total des pages chargées</span>
                </div>
                <div className="adm-stats-kpi">
                    <span className="adm-stats-kpi-label">Visiteurs uniques</span>
                    <strong className="adm-stats-kpi-value adm-stats-kpi-value--blue">
                        {formatNumber(totals.uniqueVisitors)}
                    </strong>
                    <span className="adm-stats-kpi-sub">Somme journalière sans doublon</span>
                </div>
                <div className="adm-stats-kpi">
                    <span className="adm-stats-kpi-label">Articles lus</span>
                    <strong className="adm-stats-kpi-value">{formatNumber(totals.articleViews)}</strong>
                    <span className="adm-stats-kpi-sub">Lectures de pages /article/...</span>
                </div>
                <div className="adm-stats-kpi">
                    <span className="adm-stats-kpi-label">Clics enregistrés</span>
                    <strong className="adm-stats-kpi-value adm-stats-kpi-value--red">
                        {formatNumber(totals.totalClicks)}
                    </strong>
                    <span className="adm-stats-kpi-sub">Boutique, WhatsApp, PGGI, partages</span>
                </div>
            </div>

            {/* Évolution journalière + Appareils */}
            <div className="adm-art-card">
                <div className="adm-stats-chart-head">
                    <h2 className="adm-art-card-title" style={{ marginBottom: 0 }}>
                        Évolution des visites (jusqu’à 14 derniers jours)
                    </h2>
                    {totalDevices > 0 && (
                        <div className="adm-stats-devices">
                            <span>Mobile : <strong>{mobilePct} %</strong></span>
                            <span>Ordinateur : <strong>{desktopPct} %</strong></span>
                        </div>
                    )}
                </div>

                {chartRows.length === 0 ? (
                    <p className="adm-stats-empty">Aucune visite enregistrée sur cette période pour le moment.</p>
                ) : (
                    <div className="adm-stats-bars" role="img" aria-label="Graphique des visites quotidiennes">
                        {chartRows.map((row) => {
                            const views = Number(row.page_views || 0);
                            const clicks = Number(row.total_clicks || 0);
                            const heightPct = Math.max(4, Math.round((views / maxDailyViews) * 100));
                            return (
                                <div
                                    key={row.day}
                                    className="adm-stats-bar-col"
                                    title={`${row.day} : ${views} visites, ${row.unique_visitors} visiteurs, ${clicks} clics`}
                                >
                                    <span className="adm-stats-bar-num">{views}</span>
                                    <div className="adm-stats-bar-track">
                                        <div
                                            className="adm-stats-bar-fill"
                                            style={{ height: `${heightPct}%` }}
                                        />
                                    </div>
                                    <span className="adm-stats-bar-day">{formatShortDay(row.day)}</span>
                                </div>
                            );
                        })}
                    </div>
                )}
            </div>

            {/* Grilles détaillées : Top Articles + Top Clics */}
            <div className="adm-stats-grid-2">
                <div className="adm-art-card" style={{ marginBottom: 0 }}>
                    <h2 className="adm-art-card-title">Articles les plus lus</h2>
                    {topArticles.length === 0 ? (
                        <p className="adm-stats-empty">Aucune lecture d’article sur cette période.</p>
                    ) : (
                        <ul className="adm-stats-list">
                            {topArticles.map((item) => {
                                const maxCount = topArticles[0].count || 1;
                                const pct = Math.max(6, Math.round((item.count / maxCount) * 100));
                                const title = articleTitleBySlug.get(item.key) || item.label || item.key;
                                return (
                                    <li key={item.key} className="adm-stats-list-item">
                                        <div className="adm-stats-list-top">
                                            <Link
                                                to={`/article/${item.key}`}
                                                className="adm-stats-list-link"
                                                title={title}
                                            >
                                                {title}
                                            </Link>
                                            <strong className="adm-stats-list-count">
                                                {formatNumber(item.count)}
                                            </strong>
                                        </div>
                                        <div className="adm-stats-meter">
                                            <div className="adm-stats-meter-fill" style={{ width: `${pct}%` }} />
                                        </div>
                                    </li>
                                );
                            })}
                        </ul>
                    )}
                </div>

                <div className="adm-art-card" style={{ marginBottom: 0 }}>
                    <h2 className="adm-art-card-title">Clics sur vos boutons & liens</h2>
                    {topClicks.length === 0 ? (
                        <p className="adm-stats-empty">
                            Les clics (Boutique boombooks.shop, WhatsApp, Test PGGI, Partages, liens d’articles) s’afficheront ici dès les prochains clics visiteurs.
                        </p>
                    ) : (
                        <ul className="adm-stats-list">
                            {topClicks.map((item) => {
                                const maxCount = topClicks[0].count || 1;
                                const pct = Math.max(6, Math.round((item.count / maxCount) * 100));
                                return (
                                    <li key={item.key} className="adm-stats-list-item">
                                        <div className="adm-stats-list-top">
                                            <span className="adm-stats-list-name" title={item.key}>
                                                {item.key}
                                            </span>
                                            <strong className="adm-stats-list-count adm-stats-list-count--red">
                                                {formatNumber(item.count)}
                                            </strong>
                                        </div>
                                        <div className="adm-stats-meter">
                                            <div
                                                className="adm-stats-meter-fill adm-stats-meter-fill--red"
                                                style={{ width: `${pct}%` }}
                                            />
                                        </div>
                                    </li>
                                );
                            })}
                        </ul>
                    )}
                </div>
            </div>

            {/* Grilles détaillées : Sources de trafic + Pages les plus visitées */}
            <div className="adm-stats-grid-2" style={{ marginTop: 18 }}>
                <div className="adm-art-card" style={{ marginBottom: 0 }}>
                    <h2 className="adm-art-card-title">Sources de trafic</h2>
                    {topReferrers.length === 0 ? (
                        <p className="adm-stats-empty">
                            Les provenances (Facebook, Google, WhatsApp, ChatGPT/IA, Direct) s’enregistrent en direct à partir d’aujourd’hui.
                        </p>
                    ) : (
                        <ul className="adm-stats-list">
                            {topReferrers.map((item) => {
                                const maxCount = topReferrers[0].count || 1;
                                const pct = Math.max(6, Math.round((item.count / maxCount) * 100));
                                return (
                                    <li key={item.key} className="adm-stats-list-item">
                                        <div className="adm-stats-list-top">
                                            <span className="adm-stats-list-name">{item.key}</span>
                                            <strong className="adm-stats-list-count">
                                                {formatNumber(item.count)}
                                            </strong>
                                        </div>
                                        <div className="adm-stats-meter">
                                            <div className="adm-stats-meter-fill" style={{ width: `${pct}%` }} />
                                        </div>
                                    </li>
                                );
                            })}
                        </ul>
                    )}
                </div>

                <div className="adm-art-card" style={{ marginBottom: 0 }}>
                    <h2 className="adm-art-card-title">Pages les plus visitées</h2>
                    {topPages.length === 0 ? (
                        <p className="adm-stats-empty">Aucune page enregistrée sur cette période.</p>
                    ) : (
                        <ul className="adm-stats-list">
                            {topPages.map((item) => {
                                const maxCount = topPages[0].count || 1;
                                const pct = Math.max(6, Math.round((item.count / maxCount) * 100));
                                const label =
                                    item.key.startsWith('/article/')
                                        ? articleTitleBySlug.get(item.key.slice('/article/'.length)) || item.label
                                        : item.label || item.key;
                                return (
                                    <li key={item.key} className="adm-stats-list-item">
                                        <div className="adm-stats-list-top">
                                            <span className="adm-stats-list-name" title={item.key}>
                                                {label}
                                            </span>
                                            <strong className="adm-stats-list-count">
                                                {formatNumber(item.count)}
                                            </strong>
                                        </div>
                                        <div className="adm-stats-meter">
                                            <div className="adm-stats-meter-fill" style={{ width: `${pct}%` }} />
                                        </div>
                                    </li>
                                );
                            })}
                        </ul>
                    )}
                </div>
            </div>
        </section>
    );
}
