import { useEffect } from 'react';
import { buildAppUrl } from './appUrl';

export function usePageMetadata({ title, description, canonicalPath, jsonLd }) {
  useEffect(() => {
    const fullTitle = title ? `${title} — ZOVII` : 'ZOVII — Shop Happy, Live Happy.';
    document.title = fullTitle;

    if (description) {
      let meta = document.querySelector('meta[name="description"]');
      if (!meta) {
        meta = document.createElement('meta');
        meta.setAttribute('name', 'description');
        document.head.appendChild(meta);
      }
      meta.setAttribute('content', description);
    }

    if (canonicalPath && typeof window !== 'undefined') {
      let link = document.querySelector('link[rel="canonical"]');
      if (!link) {
        link = document.createElement('link');
        link.setAttribute('rel', 'canonical');
        document.head.appendChild(link);
      }
      link.setAttribute('href', buildAppUrl(canonicalPath));
    }

    const scriptId = 'zovi-structured-data';
    const prevScript = document.getElementById(scriptId);
    if (prevScript) prevScript.remove();

    if (jsonLd) {
      const script = document.createElement('script');
      script.id = scriptId;
      script.type = 'application/ld+json';
      script.textContent = JSON.stringify(jsonLd);
      document.head.appendChild(script);
    }

    return () => {
      const s = document.getElementById(scriptId);
      if (s) s.remove();
    };
  }, [title, description, canonicalPath, jsonLd]);
}
