import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { storefrontService } from '../../services/storefrontService';
import { usePageMetadata } from '../../utils/seo';
import { EmptyState, ErrorState } from '../../components/feedback/States';
import { Skeleton } from '../../components/ui/Card';

export function BrandsDirectoryPage() {
  usePageMetadata({ title: 'Brands', description: 'Explore curated brands available on ZOVII.' });
  const [brands, setBrands] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    storefrontService
      .listPublicBrands()
      .then(setBrands)
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="mx-auto max-w-[1320px] px-4 sm:px-6 lg:px-10 py-10">
      <h1 className="font-serif text-3xl sm:text-4xl font-medium text-ink mb-2">Curated Brands</h1>
      <p className="text-sm text-ink-muted mb-8">Shop across verified multi-brand partners.</p>

      {loading ? (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-5">
          {[1, 2, 3, 4].map((n) => <Skeleton key={n} className="h-32 w-full" />)}
        </div>
      ) : error ? (
        <ErrorState message={error} />
      ) : brands.length === 0 ? (
        <EmptyState title="No active brands yet" description="Brands published in Admin will appear here." />
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {brands.map((brand) => (
            <Link
              key={brand.id}
              to={`/brand/${brand.slug}`}
              className="rounded-lg border border-border bg-surface p-5 hover:border-ink transition-colors space-y-2"
            >
              {brand.logo_resolved_url && (
                <img src={brand.logo_resolved_url} alt={brand.name} className="h-10 object-contain mb-1" />
              )}
              <h2 className="font-serif text-xl font-medium text-ink">{brand.name}</h2>
              {brand.description && <p className="text-xs text-ink-muted line-clamp-3">{brand.description}</p>}
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
