/**
 * Compresse automatiquement toute image (carrée, 4:5, 9:5 ou paysage) en WebP léger
 * côté navigateur avant l'upload Supabase Storage, afin de rester sur le plan gratuit.
 * Ne rogne jamais l'image : les proportions originales sont conservées.
 */
export async function compressImageToWebP(file, { maxSide = 1200, quality = 0.82 } = {}) {
    if (!file || !file.type.startsWith('image/')) {
        throw new Error('Veuillez sélectionner une image valide (JPG, PNG ou WebP).');
    }

    const bitmapUrl = URL.createObjectURL(file);
    try {
        const img = await new Promise((resolve, reject) => {
            const el = new Image();
            el.onload = () => resolve(el);
            el.onerror = () => reject(new Error('Impossible de lire cette image.'));
            el.src = bitmapUrl;
        });

        const origW = img.naturalWidth || img.width;
        const origH = img.naturalHeight || img.height;
        const scale = Math.min(1, maxSide / Math.max(origW, origH));
        const targetW = Math.max(1, Math.round(origW * scale));
        const targetH = Math.max(1, Math.round(origH * scale));

        const canvas = document.createElement('canvas');
        canvas.width = targetW;
        canvas.height = targetH;

        const ctx = canvas.getContext('2d');
        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = 'high';
        ctx.drawImage(img, 0, 0, targetW, targetH);

        const blob = await new Promise((resolve) => {
            canvas.toBlob((b) => resolve(b), 'image/webp', quality);
        });

        // Fallback JPEG si le navigateur ne supporte pas toBlob('image/webp')
        const finalBlob = blob || await new Promise((resolve) => {
            canvas.toBlob((b) => resolve(b), 'image/jpeg', quality);
        });

        if (!finalBlob) {
            throw new Error('La compression de l’image a échoué.');
        }

        const ext = finalBlob.type === 'image/webp' ? 'webp' : 'jpg';
        return {
            blob: finalBlob,
            ext,
            mimeType: finalBlob.type,
            width: targetW,
            height: targetH,
            originalBytes: file.size,
            compressedBytes: finalBlob.size,
        };
    } finally {
        URL.revokeObjectURL(bitmapUrl);
    }
}

export function formatBytes(bytes) {
    if (!bytes) return '0 Ko';
    if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} Ko`;
    return `${(bytes / (1024 * 1024)).toFixed(2)} Mo`;
}
