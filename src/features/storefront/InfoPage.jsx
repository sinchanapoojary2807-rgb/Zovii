import React from 'react';
import { usePageMetadata } from '../../utils/seo';

const INFO_CONTENT = {
  about: {
    title: 'About ZOVII',
    body: 'ZOVII ("Shop Happy, Live Happy.") is an India-first multi-brand marketplace offering curated fashion, beauty, electronics, footwear, accessories, and home & living essentials.',
  },
  contact: {
    title: 'Contact & Support',
    body: 'Customer support channels and official business contact details are configured in Admin → Website Settings and will be finalized prior to production launch.',
  },
  shipping: {
    title: 'Shipping Policy',
    body: 'Delivery availability, shipping charges, and estimated transit days are checked per Indian PIN code using active shipping zones and rules configured by ZOVII administrators. Final carrier policies are pending owner approval.',
  },
  returns: {
    title: 'Return & Replacement Policy',
    body: 'Return windows, non-returnable categories, and reverse-pickup terms are pending final owner policy sign-off prior to live commercial launch.',
  },
  privacy: {
    title: 'Privacy Policy',
    body: 'ZOVII protects customer account, address, and order data using PostgreSQL Row Level Security. Final legal privacy policy text is pending legal review.',
  },
  terms: {
    title: 'Terms & Conditions',
    body: 'Storefront terms of use, GST invoicing disclosures, and marketplace seller disclosures are pending final legal & GST professional review.',
  },
};

export function InfoPage({ topic = 'about' }) {
  const entry = INFO_CONTENT[topic] || INFO_CONTENT.about;
  usePageMetadata({ title: entry.title });

  return (
    <div className="mx-auto max-w-3xl px-4 sm:px-6 py-14 space-y-4">
      <h1 className="font-serif text-3xl sm:text-4xl font-medium text-ink">{entry.title}</h1>
      <div className="rounded-lg border border-border bg-surface p-6 text-sm text-ink-muted leading-relaxed">
        {entry.body}
      </div>
    </div>
  );
}
