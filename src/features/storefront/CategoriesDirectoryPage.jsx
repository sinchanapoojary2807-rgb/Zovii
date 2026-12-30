import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Folder } from 'lucide-react';
import { storefrontService } from '../../services/storefrontService';
import { usePageMetadata } from '../../utils/seo';
import { DEFAULT_CATEGORY_TILES, LOCAL_CATEGORY_IMAGES, applyLocalCategoryImageFallback } from './data/showcaseCatalog';
import { ErrorState } from '../../components/feedback/States';
import { Skeleton } from '../../components/ui/Card';

export function CategoriesDirectoryPage() {
  usePageMetadata({ title: 'Categories', description: 'Explore all ZOVII product categories and subcategories.' });
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    storefrontService
      .listPublicCategories()
      .then((cats) => setCategories(cats?.length ? cats : DEFAULT_CATEGORY_TILES))
      .catch((err) => {
        setError(err.message);
        setCategories(DEFAULT_CATEGORY_TILES);
      })
      .finally(() => setLoading(false));
  }, []);

  const parents = categories.filter((c) => !c.parent_id);

  return (
    <div className="mx-auto max-w-[1320px] px-4 sm:px-6 lg:px-10 py-10">
      <h1 className="font-serif text-3xl sm:text-4xl font-medium text-ink mb-2">All Categories</h1>
      <p className="text-sm text-ink-muted mb-8">Discover everyday essentials organized by category and subcategory.</p>

      {loading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {[1, 2, 3, 4, 5, 6].map((n) => <Skeleton key={n} className="h-44 w-full" />)}
        </div>
      ) : (
        <>
          {error && <ErrorState message={error} />}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {parents.map((parent) => {
              const subs = categories.filter((c) => c.parent_id === parent.id);
              const rawParentImg = parent.image_resolved_url || parent.image || '';
              const imgSrc = rawParentImg && !rawParentImg.toLowerCase().endsWith('.svg') ? rawParentImg : LOCAL_CATEGORY_IMAGES[parent.slug] || '';
              return (
                <div key={parent.id || parent.slug} className="rounded-lg border border-border bg-surface p-5 space-y-4 transition-shadow hover:shadow-subtle">
                  <Link to={`/category/${parent.slug}`} className="flex items-center gap-4 group">
                    <div className="h-20 w-20 shrink-0 overflow-hidden rounded-full border border-border bg-[#FBF9F5] p-1 flex items-center justify-center">
                      {imgSrc ? (
                        <img
                          src={imgSrc}
                          alt={parent.image_alt_text || parent.name}
                          loading="lazy"
                          onError={(e) => applyLocalCategoryImageFallback(e, parent.slug)}
                          className="h-full w-full rounded-full object-cover transition-transform duration-200 group-hover:scale-105"
                        />
                      ) : (
                        <Folder className="h-6 w-6 text-ink-muted" />
                      )}
                    </div>
                    <div>
                      <h2 className="font-serif text-xl font-medium text-ink group-hover:text-sage-dark">{parent.name}</h2>
                      {parent.description && <p className="text-xs text-ink-muted line-clamp-2 mt-0.5">{parent.description}</p>}
                      <span className="inline-block mt-1 text-[11px] font-medium text-sage-dark group-hover:underline">Browse products →</span>
                    </div>
                  </Link>
                  {subs.length > 0 && (
                    <div className="flex flex-wrap gap-2 border-t border-border pt-3">
                      {subs.map((sub) => {
                        const rawSubImg = sub.image_resolved_url || '';
                        const subImg = rawSubImg && !rawSubImg.toLowerCase().endsWith('.svg') ? rawSubImg : LOCAL_CATEGORY_IMAGES[sub.slug] || '';
                        return (
                          <Link
                            key={sub.id}
                            to={`/category/${sub.slug}`}
                            className="inline-flex items-center gap-1.5 rounded-full border border-border bg-canvas pr-3 pl-1 py-1 text-xs text-ink hover:border-sage-dark hover:bg-surface-muted"
                          >
                            {subImg && (
                              <img
                                src={subImg}
                                alt={sub.image_alt_text || sub.name}
                                loading="lazy"
                                onError={(e) => applyLocalCategoryImageFallback(e, sub.slug)}
                                className="h-5 w-5 rounded-full object-cover shrink-0"
                              />
                            )}
                            <span>{sub.name}</span>
                          </Link>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </>
      )}
    </div>
  );
}
