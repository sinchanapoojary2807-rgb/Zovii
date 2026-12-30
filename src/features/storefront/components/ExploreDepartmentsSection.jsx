import React, { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import {
  DEPARTMENT_SPOTLIGHT_TILES,
  LOCAL_CATEGORY_IMAGES,
  applyLocalCategoryImageFallback,
} from '../data/showcaseCatalog';

function resolvePreferredCategoryImage(dbCat, fallbackImage, slug) {
  const dbImg = dbCat?.image_resolved_url || '';
  if (dbImg && !dbImg.toLowerCase().endsWith('.svg')) {
    return dbImg;
  }
  return fallbackImage || LOCAL_CATEGORY_IMAGES[slug] || '/images/prod-fashion.jpg';
}

export function DepartmentCard({ item, index = 0, isVisible = true }) {
  return (
    <Link
      to={`/category/${item.slug}`}
      data-category-id={item.categoryId || undefined}
      style={{
        transitionDelay: isVisible ? `${Math.min(index, 13) * 35}ms` : '0ms',
      }}
      className={`group flex flex-col overflow-hidden rounded-xl border border-border/80 bg-surface shadow-[0_2px_10px_rgba(36,35,31,0.04)] transition-all duration-300 ease-out hover:-translate-y-1 hover:border-taupe hover:shadow-[0_12px_26px_rgba(36,35,31,0.09)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus focus-visible:ring-offset-2 ${
        isVisible ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-3'
      }`}
    >
      {/* Top product studio frame (~72% card height) */}
      <div className="relative aspect-square w-full overflow-hidden bg-[#F4EFE6]">
        <img
          src={item.image}
          alt={item.altText || `${item.name} — ${item.subtitle}`}
          width={720}
          height={720}
          loading={index < 7 ? 'eager' : 'lazy'}
          decoding="async"
          onError={(e) => applyLocalCategoryImageFallback(e, item.slug)}
          className="h-full w-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.06]"
        />
      </div>

      {/* Compact editorial metadata footer */}
      <div className="flex flex-1 items-center justify-between gap-2 px-2.5 sm:px-3 py-2.5 bg-surface">
        <div className="min-w-0">
          <p className="truncate text-xs sm:text-[13px] font-medium text-ink transition-colors duration-200 group-hover:text-sage-dark">
            {item.name}
          </p>
          <p className="truncate text-[11px] text-ink-muted mt-0.5">
            {item.subtitle}
          </p>
        </div>
        <span
          aria-hidden="true"
          className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full border border-border/90 bg-canvas text-ink-muted transition-all duration-300 group-hover:translate-x-0.5 group-hover:border-ink group-hover:bg-ink group-hover:text-surface"
        >
          <ArrowRight className="h-3 w-3" />
        </span>
      </div>
    </Link>
  );
}

export function ExploreDepartmentsSection({
  dbCategories = [],
  departments = DEPARTMENT_SPOTLIGHT_TILES.slice(0, 14),
  title = 'Explore All Departments',
  subtitle = 'Mobiles, dresses, skincare, makeup, kitchen, furniture, jewellery, travel, fitness & more',
  viewAllTo = '/shop',
}) {
  const sectionRef = useRef(null);
  const [isVisible, setIsVisible] = useState(() => {
    if (typeof window === 'undefined') return true;
    const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches;
    return Boolean(reduced || typeof window.IntersectionObserver === 'undefined');
  });

  useEffect(() => {
    if (isVisible || !sectionRef.current || typeof window === 'undefined' || !window.IntersectionObserver) {
      return undefined;
    }
    const observer = new window.IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setIsVisible(true);
          observer.disconnect();
        }
      },
      { threshold: 0.08, rootMargin: '0px 0px -30px 0px' }
    );
    observer.observe(sectionRef.current);
    return () => observer.disconnect();
  }, [isVisible]);

  const categoriesBySlug = new Map(
    (dbCategories || []).map((c) => [c.slug, c])
  );

  const resolvedDepartments = departments.map((dept) => {
    const dbMatch = categoriesBySlug.get(dept.slug);
    return {
      slug: dept.slug,
      categoryId: dbMatch?.id || null,
      name: dbMatch?.name || dept.name,
      subtitle: dept.subtitle,
      altText: dbMatch?.image_alt_text || `${dbMatch?.name || dept.name} — ${dept.subtitle}`,
      image: resolvePreferredCategoryImage(dbMatch, dept.image, dept.slug),
    };
  });

  return (
    <section
      ref={sectionRef}
      aria-labelledby="explore-all-departments-heading"
      className="mx-auto max-w-[1360px] px-4 sm:px-6 lg:px-10 py-6 sm:py-9 overflow-x-clip"
    >
      <div className="mb-5 sm:mb-6 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2
            id="explore-all-departments-heading"
            className="font-serif text-2xl sm:text-[32px] font-medium tracking-[-0.01em] text-ink leading-tight"
          >
            {title}
          </h2>
          <p className="mt-1 text-xs sm:text-sm text-ink-muted max-w-2xl">
            {subtitle}
          </p>
        </div>

        <Link
          to={viewAllTo}
          className="group/all inline-flex items-center gap-1.5 text-xs sm:text-sm font-medium text-ink-muted hover:text-ink underline underline-offset-4 transition-colors py-1"
        >
          <span>Shop all</span>
          <ArrowRight className="h-3.5 w-3.5 transition-transform duration-200 group-hover/all:translate-x-0.5" />
        </Link>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-3 sm:gap-3.5 lg:gap-4">
        {resolvedDepartments.map((dept, index) => (
          <DepartmentCard
            key={dept.categoryId || dept.slug}
            item={dept}
            index={index}
            isVisible={isVisible}
          />
        ))}
      </div>
    </section>
  );
}
