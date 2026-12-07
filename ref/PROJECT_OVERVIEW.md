# PROJECT_OVERVIEW.md — Zovi E-commerce Marketplace

> **Project:** Zovi  
> **Tagline:** “Shop Happy, Live Happy.”  
> **Document status:** Initial project overview based on the completed Step 3 questionnaire  
> **Prepared:** 3 December 2026  
> **Initial market:** India  
> **Future ambition:** International expansion  
> **Business model:** B2C multi-brand marketplace (operating details to be confirmed)  
> **Design direction:** Warm Editorial Minimalism  
> **Technology preferences:** React + Vite (interpreted from “Ract+Vite”), Node.js + Express, Supabase  
> **Scope:** Business concept and requirements planning only. This is not code, a coding prompt, or a final technical architecture.

---

## 1. Executive summary

Zovi is planned as an India-first, multi-brand, multi-category B2C e-commerce destination for everyday shopping. Its catalogue is intended to cover fashion, electronics, beauty, home and living, accessories, footwear, and lifestyle products.

Customers should be able to discover products, browse categories, search and filter the catalogue, view product details and images, add products to a cart or wishlist, place orders, pay using digital payment methods or Cash on Delivery (COD), receive home delivery, and track orders. Customer accounts should support order history, reviews, and related shopping features.

The visual direction is **Warm Editorial Minimalism**, adapted from the Step 2 reference. Zovi should feel modern, welcoming, polished, and easy to shop, with a warm neutral palette, editorial imagery, refined typography, clean product cards, and restrained motion. The owner also wants an attractive animated homepage, product-card hover effects, personalized recommendations, smart search, recently viewed products, flash sales, and limited-time offers.

The admin experience should support sales visibility and day-to-day operations: catalogue and category management, inventory, customers, orders and cancellations, payments and refunds, coupons, shipping, reviews, banners, reports, and invoices. Multiple staff roles are desired: Manager, Product Manager, Order Manager, and Support. Seller management is mentioned as a possible requirement, but the exact seller model is not yet confirmed.

**Critical planning issue:** “Multi-brand marketplace” could mean either a platform for independent third-party sellers or a retailer that buys products from multiple brands and resells them. These models differ substantially in seller onboarding, inventory ownership, fulfilment, commissions, settlements, invoices, returns, and GST obligations. This must be resolved before detailed scope and architecture are finalized.

## 2. Requirement confidence labels

This document distinguishes:

- **Confirmed:** Explicitly supplied in the questionnaire.
- **Recommendation:** A proposed approach, not yet approved.
- **Assumption:** A provisional interpretation used to organize the project.
- **Open decision:** Missing or ambiguous information requiring owner confirmation.
- **Future:** Intended for a later phase or possible expansion.

No city, budget, launch date, inventory policy, legal status, seller policy, or business address has been invented.

## 3. Brand and business identity

### 3.1 Confirmed brand details

| Field | Current definition | Status |
|---|---|---|
| Brand name | Zovi | Confirmed |
| Tagline | “Shop Happy, Live Happy.” | Confirmed |
| Store type | Multi-brand marketplace | Confirmed at high level |
| Business model | B2C (Business to Customer) | Confirmed |
| Initial market | India | Confirmed |
| Future market | International | Future |
| Initial language | English | Confirmed |
| Additional languages | Hindi and Kannada | Future |
| Product scope | Broad everyday shopping range | Confirmed |

### 3.2 Brand positioning

**Working positioning statement — recommendation:**

Zovi is an approachable, modern online shopping destination where customers can discover a wide selection of everyday products across multiple categories in one convenient place.

Suggested brand attributes:
- Friendly and welcoming.
- Convenient and accessible.
- Contemporary and polished.
- Broad in choice, clear in presentation.
- Trustworthy and customer-focused.

This positioning is a recommendation based on the name, tagline, product breadth, and audience. It is not a final approved marketing statement.

### 3.3 Brand voice — recommendation

Use a friendly, clear, positive, and helpful voice. Keep product information, offers, order updates, and support messages concise and customer-focused.

## 4. Business model and marketplace operations

### 4.1 Confirmed high-level model

- Multi-brand marketplace.
- B2C sales.
- Online website as the sales channel.
- Customers browse, add products to cart, place orders, pay online or choose COD, and receive home delivery.
- India is the initial market; international expansion is a later ambition.

### 4.2 Critical operating-model decision

The questionnaire does not establish who owns and sells the stock. Choose one primary model:

**Model A — Third-party seller marketplace**
- Independent sellers register and list products.
- Sellers may own and fulfil their own inventory.
- Zovi operates the platform and may collect customer payments.
- Seller onboarding, verification, product approval, commissions, settlement, seller invoices, returns responsibility, and seller performance become core requirements.
- Marketplace tax and compliance obligations require professional review.

**Model B — Zovi-operated multi-brand retailer**
- Zovi buys products from brands, distributors, or wholesalers.
- Zovi lists and sells the inventory under its own seller account.
- Zovi controls stock, pricing, fulfilment, customer service, and returns.
- Vendor/purchase management may be useful, but a full seller portal and commission settlement may not be needed.

**Model C — Hybrid**
- Zovi sells its own inventory and also permits approved third-party sellers.
- The system must distinguish owned-stock and seller-stock products, order lines, fulfilment, invoices, returns, and settlement.

**Recommendation:** Resolve this before defining seller management, inventory, order processing, financial settlement, and tax workflows. A hybrid model can be supported later, but it increases initial operational and technical complexity.

### 4.3 Revenue model — open decision

The questionnaire does not state how Zovi will earn revenue. Options to evaluate:
- Retail margin on products purchased and resold by Zovi.
- Commission on third-party seller orders.
- Seller subscription or listing fees.
- Sponsored placements/promoted listings.
- A combination of retail margin and marketplace commission.

Do not assume all revenue streams are required at launch.

### 4.4 Pricing and promotions

**Confirmed:** Coupons/offers, flash sales, and limited-time offers.

**Open decisions:**
- Who controls base product pricing?
- Can sellers create discounts, or only Zovi administrators?
- Who funds a coupon: Zovi, seller, or both?
- Can offers be combined?
- Are there minimum order values, usage limits, or category exclusions?
- Will free shipping be offered above a threshold?

**Recommendation:** Define promotion owner, eligibility, validity, usage limits, exclusions, and funding responsibility for every promotion.

## 5. Products and catalogue

### 5.1 Confirmed product scope

A wide range of everyday products, including fashion, beauty, electronics, home essentials, accessories, and lifestyle products.

### 5.2 Confirmed category hierarchy

| Main category | Subcategories |
|---|---|
| Fashion | Women's wear, men's wear, kids' wear |
| Electronics | Mobiles, headphones, accessories |
| Beauty | Skincare, makeup, personal care |
| Home & Living | Home décor, kitchen, furniture |
| Accessories | Bags, watches, jewellery |
| Footwear | Shoes, sandals, slippers |
| Lifestyle | Fitness, stationery, travel products |

This hierarchy is reproduced from the owner's answer. It can be expanded after the initial catalogue is defined.

### 5.3 Recommended product attributes

Attributes should vary by category. Possible examples:

| Category | Potential attributes |
|---|---|
| Fashion | Brand, size, colour, fabric, fit, age/gender group, pattern |
| Electronics | Brand, model, compatibility, specifications, warranty, colour |
| Beauty | Brand, product type, ingredients, volume/weight, batch/expiry details where applicable |
| Home & Living | Material, dimensions, colour, weight, room/use, assembly information |
| Accessories | Material, dimensions, colour, style, brand |
| Footwear | Size, fit, colour, material, age/gender group |
| Lifestyle | Product type, material, dimensions/size, intended use, brand |

For variant products, each purchasable variant should have a unique SKU or equivalent identifier, price, stock availability, and option values.

### 5.4 Recommended product content

Each listing should ideally include:
- Product name and brand.
- Category and subcategory.
- Description and key features.
- Price and applicable tax display.
- Product images/gallery.
- Variant options, where applicable.
- Availability/stock status.
- Shipping and return information.
- Seller identity, if third-party sellers are used.
- Warranty/care information where relevant.
- Genuine ratings and reviews where available.

### 5.5 Catalogue decisions still required

- Which categories launch first?
- How many products will be available at launch?
- Will all categories launch together or in stages?
- Will brands/sellers be curated or approved?
- Can multiple sellers offer the same product?
- Who creates and approves product listings?
- What SKU/barcode policy will be used?
- What are the product image and content standards?
- Are bundles or product kits needed?

## 6. Target customers

### 6.1 Confirmed audiences

- Students and young adults.
- Working professionals.
- Families.
- Men, women, and children.
- General online shoppers.

### 6.2 Customer needs to validate — recommendation

| Audience | Likely priorities to validate |
|---|---|
| Students and young adults | Easy discovery, value, offers, mobile usability, current styles |
| Working professionals | Fast search, convenience, reliable delivery, simple reordering |
| Families | Broad selection, dependable products, clear pricing, order tracking |
| General shoppers | Trust, understandable product information, convenient checkout, support |

These are design hypotheses, not research findings. Validate them with customer interviews, surveys, or early analytics.

### 6.3 Experience priorities

1. Find products quickly.
2. Understand product details and price.
3. Compare relevant options.
4. Add items to cart or wishlist.
5. Complete checkout confidently.
6. Understand delivery status.
7. Resolve returns, replacements, or support issues easily.

## 7. Geography and languages

### 7.1 Confirmed

- India initially.
- International expansion later.
- English initially.
- Hindi and Kannada as future language options.
- Specific cities or launch states were not provided.

### 7.2 India-first recommendations

- Treat India as the initial shipping and checkout market.
- Consider INR as the initial currency; this was not explicitly confirmed.
- Support Indian address fields such as PIN code, state, city, locality, and phone number.
- Validate serviceability by PIN code before confirming delivery promises.
- Support UPI and COD where provider and operational eligibility allow.
- Show shipping charges, discounts, taxes, and payable totals clearly before order placement.
- Structure content so Hindi and Kannada can be added without redesigning the interface.

These are recommendations, not additional confirmed answers.

### 7.3 International expansion — future

May require country-specific currencies, taxes/duties, carriers, address formats, payment methods, localization, customs, and return processes. Treat this as a later phase, not part of the initial India scope.

## 8. Design direction and experience

### 8.1 Confirmed preference

**Warm Editorial Minimalism**, inspired by the Step 2 reference image.

Reference characteristics:
- Warm ivory and cream surfaces.
- Muted sage, blush, taupe, and charcoal accents.
- Refined serif headings with clean sans-serif UI typography.
- Editorial hero imagery.
- Circular category imagery.
- Clean product cards and grids.
- Warm promotional banners.
- Restrained line icons.
- Deep sage footer.

### 8.2 Adaptation for Zovi — recommendation

Zovi is a broad multi-category marketplace rather than a fashion-only boutique. Retain the reference's warmth and editorial polish, but make discovery and product information more scalable.

- Use warm neutrals as the visual foundation.
- Use category-appropriate photography and consistent image treatments.
- Make search, filters, and category navigation prominent.
- Keep product grids clean and informative.
- Clearly display prices, discounts, availability, and seller details where applicable.
- Use campaign banners selectively to avoid homepage clutter.
- Give electronics and home products the same visual care as fashion and beauty.
- Keep animations subtle and never delay shopping tasks.

### 8.3 Recommended homepage sequence

1. Optional announcement/promotion strip.
2. Header with logo, navigation, search, account, wishlist, and cart.
3. Main campaign hero with a clear shopping CTA.
4. Shop-by-category navigation.
5. Popular/trending products or curated picks.
6. Promotional campaign banners.
7. Best sellers.
8. New arrivals.
9. Category-specific or personalized recommendations.
10. Recently viewed products, where useful.
11. Trust/service information.
12. Footer with help, policies, and optional newsletter.

This is a recommendation based on Step 2 and the submitted features, not a final approved layout.

### 8.4 Responsive expectations

**Confirmed:** Mobile-friendly responsive design.

**Recommendation:** Treat mobile as a first-class experience. Use compact navigation, accessible search/cart access, horizontal category rails where appropriate, usable product grids and filters, touch-friendly product options, and a clear checkout. Do not rely on hover to expose essential actions.

## 9. Customer-facing features

### 9.1 Confirmed customer requirements

- Customer registration and login.
- Homepage with promotional banners.
- Product categories and subcategories.
- Product search and filters.
- Product details and image gallery.
- Shopping cart.
- Wishlist.
- Secure checkout.
- Online payment and Cash on Delivery.
- Order tracking.
- Order history.
- Product reviews and ratings.
- Discount coupons and offers.
- Related product recommendations.
- Customer support.
- Responsive mobile-friendly design.

### 9.2 Confirmed special experience features

- Attractive and animated homepage.
- Modern product cards with hover effects.
- Personalized product recommendations.
- Smart product search.
- Wishlist and recently viewed products.
- Flash sales and limited-time offers.

### 9.3 Recommended account capabilities

- Profile and contact details.
- Multiple saved delivery addresses.
- Password reset/account recovery.
- Order history and order detail.
- Saved wishlist.
- Review submission for eligible purchases.
- Communication preferences.
- Account privacy and deletion request process.

### 9.4 Recommended discovery capabilities

- Search by product name, brand, category, and relevant attributes.
- Sort by relevance, price, newest, popularity, or rating where data supports it.
- Category-specific filters (for example, size for fashion/footwear, specifications for electronics).
- Applied-filter chips and reset option.
- Useful empty and no-result states.
- Related products based on category or attributes.
- Recently viewed products with privacy-conscious handling.

### 9.5 Recommended checkout journey

1. Customer reviews cart.
2. Customer selects or enters a delivery address.
3. System checks delivery serviceability.
4. Shipping option and charges are shown.
5. Customer applies an eligible coupon.
6. Customer selects online payment or COD, if eligible.
7. Customer reviews the final order total.
8. Order is placed and confirmation is displayed.
9. Payment and order statuses are recorded separately.
10. Customer receives updates and can track delivery.

Plan separate states for order placement, payment, fulfilment, shipment, delivery, cancellation, return, and refund. A successful payment does not mean an order has been delivered.

### 9.6 Customer support — open detail

Support is confirmed, but the channel is not. Options to evaluate include email/contact form, help centre/FAQs, support tickets, phone, WhatsApp, or live chat. Select launch channels based on staffing and response-time commitments.

## 10. Admin dashboard and operations

### 10.1 Confirmed admin requirements

- Dashboard and sales analytics.
- Products and categories.
- Inventory and stock.
- Customer accounts.
- Orders and cancellations.
- Payments and refunds.
- Discounts and coupons.
- Shipping and delivery.
- Product reviews.
- Website banners and promotions.
- Reports and invoices.
- Staff and seller management, if required.

### 10.2 Recommended admin modules

| Module | Recommended responsibilities |
|---|---|
| Dashboard | Sales overview, orders, revenue, fulfilment exceptions, alerts |
| Catalogue | Products, categories, brands, attributes, variants, images |
| Inventory | Stock by SKU/variant/location, adjustments, low-stock alerts |
| Orders | Order detail, status changes, cancellation, return, replacement |
| Customers | Accounts, addresses, order history, support context |
| Payments | Payment status, gateway references, reconciliation, refunds |
| Promotions | Coupons, campaigns, flash sales, eligibility and limits |
| Shipping | Serviceability, shipment creation, tracking, delivery exceptions |
| Reviews | Moderation, reports, response workflow |
| Content | Homepage banners, campaign content, navigation content |
| Reports | Sales, product, inventory, customer, returns, payment, tax exports |
| Invoices | Invoice generation, credit notes, document retrieval, audit trail |
| Staff | User accounts, roles, permissions, activity records |
| Sellers | Onboarding, status, catalogue approval, commission and settlement — only if third-party marketplace is selected |

### 10.3 Recommended dashboard metrics

- Gross order value and net sales.
- Orders placed, fulfilled, cancelled, and returned.
- Average order value.
- Payment success/failure.
- COD share and COD delivery outcomes.
- Best-selling products and categories.
- Low-stock products.
- Refunds and return rates.
- Delivery exceptions.
- Coupon/promotion performance.
- Seller performance, if applicable.

Define metrics consistently; gross order value, collected payments, refunds, and net sales are different measures.

## 11. Staff roles and access control

### 11.1 Confirmed roles

- Manager.
- Product Manager.
- Order Manager.
- Support.

### 11.2 Recommended role definitions

| Role | Suggested permissions |
|---|---|
| Super Admin / Owner | Full configuration, staff access, business settings, financial and operational oversight |
| Manager | Operational oversight and approved management actions; limited sensitive settings |
| Product Manager | Products, categories, variants, images, product content, catalogue quality |
| Order Manager | Orders, fulfilment, shipment status, cancellations and returns within policy |
| Support | Customer enquiries and order lookup; restricted financial and sensitive-data access |

Exact permissions have not been supplied and need approval.

### 11.3 Access-control recommendations

- Apply least-privilege permissions.
- Separate read, create, edit, approve, refund, and delete rights where appropriate.
- Restrict refunds and financial settings to authorized roles.
- Record sensitive admin actions in an audit log.
- Require stronger authentication for privileged accounts.
- Avoid shared admin logins.
- Deactivate staff access promptly when required.

### 11.4 Seller roles

Seller accounts are not confirmed as a definite launch requirement. If third-party sellers are selected, define seller owner/admin, catalogue manager, fulfilment/order user, and finance/settlement user as needed. Seller access must be restricted to that seller's own records.

## 12. Payments and financial operations

### 12.1 Confirmed payment methods

- UPI.
- Debit cards.
- Credit cards.
- Net banking.
- Digital wallets.
- Cash on Delivery.

### 12.2 Payment gateway — open decision

No provider was named.

**Recommendation:** Compare India-supported gateways on payment-method coverage, onboarding eligibility, settlement timelines, reconciliation, refund support, webhook reliability, fees, support, and integration requirements. COD is generally an operational/logistics workflow rather than an online payment method.

### 12.3 Recommended payment states

Pending, initiated/authorized where relevant, successful/captured, failed, cancelled/expired, partially refunded, and refunded.

Keep payment state separate from order state. Use verified provider notifications and reconciliation rather than trusting only the browser response.

### 12.4 COD decisions

Define PIN-code/courier eligibility, order-value limits, product/location restrictions, confirmation process, failed-delivery/return-to-origin handling, remittance reconciliation, and any COD fee disclosure.

## 13. Shipping, delivery, returns, and replacements

### 13.1 Confirmed requirements

- Delivery across India.
- Standard and express delivery options.
- Shipping charge calculation.
- Order tracking.
- Delivery status updates.
- Return and replacement support.

### 13.2 Logistics provider — open decision

No courier or aggregator was selected.

**Recommendation:** Compare PIN-code coverage, standard/express availability, COD, reverse pickup, replacement handling, tracking/webhooks, rates/surcharges, claims process, reporting, and support.

### 13.3 Recommended shipping rules

- Check serviceability before promising a delivery date.
- Calculate shipping using configured rules and/or carrier quotes.
- Show charges before payment.
- Present estimated delivery windows as estimates unless guaranteed contractually.
- Store shipment and tracking identifiers.
- Record delivery events and exceptions.
- Support split shipments if an order contains products from multiple sellers or fulfilment locations.

### 13.4 Returns and replacements — open policy

The capability is confirmed, but policy details are not. Decide:
- Return window.
- Returnable/non-returnable categories.
- Eligibility conditions.
- Replacement eligibility.
- Who pays return shipping.
- Refund method and expected processing time.
- Damaged, defective, incorrect, or missing-item process.
- Seller versus Zovi responsibility.
- Reverse-pickup coverage.
- Dispute/escalation process.

Publish clear policies before launch.

## 14. GST, invoices, and compliance planning

### 14.1 Current owner status

The owner selected “Not sure — recommend for me.” No GST registration status, GSTIN, legal entity, HSN policy, or invoice workflow was supplied.

### 14.2 Marketplace operator versus seller

For a multi-brand marketplace, assess at least two parties separately:

1. **Zovi as the platform/e-commerce operator.**
2. **Each seller/supplier making the underlying supply.**

The exact obligations depend on the operating model, who makes the supply, who collects consideration, the nature and location of supplies, applicable notifications, and the law in force.

CBIC defines an e-commerce operator as a person who owns, operates, or manages a digital/electronic platform for e-commerce. CBIC's sectoral FAQ states that e-commerce operators are subject to registration requirements under Section 24(x), and explains that Section 52 TCS applies to taxable supplies made through the operator by other suppliers where the operator collects consideration. See the official [CBIC Sectoral FAQs — E-Commerce](https://cbic-gst.gov.in/sectoral-faq.html).

CBIC also distinguishes a platform selling its own products from supplies made by other suppliers through the platform. This distinction is relevant to Section 52 TCS. See [CBIC Sectoral FAQs — E-Commerce, own-account sales and TCS](https://cbic-gst.gov.in/hindi/sectoral-faq.html).

### 14.3 Recommendation

Before onboarding sellers or accepting live orders, consult a qualified Indian GST professional to determine:
- The correct legal entity and GST registration position for Zovi.
- Whether Zovi operates as an electronic commerce operator for the chosen model.
- Whether and when Section 52 TCS obligations apply.
- Seller registration and eligibility requirements, including current exemptions/enrolment procedures.
- Whether Zovi collects customer consideration or sellers collect it directly.
- Who issues the customer tax invoice for each order line.
- How seller invoices, platform fees, commissions, refunds, credit notes, and settlements are treated.
- Required GST returns, statements, reconciliations, and records.
- Applicable GST rates and HSN classification for products.
- Interstate and future international supply implications.

**Do not assume every marketplace seller must always register without checking current amendments and notifications.** Seller eligibility and exemptions can depend on the exact arrangement and current law. Confirm the rules in force at launch.

### 14.4 Recommended invoice/tax capabilities

Subject to professional advice, plan for:
- Seller identity and GSTIN where applicable.
- Zovi legal entity details and GSTIN where applicable.
- Invoice number and date.
- Customer/billing/shipping details as legally required.
- Product description and quantity.
- Taxable value, discounts, tax rate, and tax amount.
- HSN/SAC where applicable.
- CGST/SGST or IGST treatment as applicable.
- Shipping/other charges and tax treatment where applicable.
- Credit notes/refund documentation where required.
- Downloadable invoice documents.
- Order-level and seller-level tax reports.
- Audit trail for invoice corrections and cancellations.

This is a requirements checklist, not tax advice or a declaration that every field applies to every transaction.

### 14.5 Official references

- [CBIC — Sectoral FAQs (E-Commerce)](https://cbic-gst.gov.in/sectoral-faq.html)
- [CBIC — CGST Act, including Section 24](https://cbic-gst.gov.in/hindi/CGST-bill-e.html)
- [GST Portal — Registration guidance](https://tutorial.gst.gov.in/userguide/registration/Apply_for_Registration_Normal_Taxpayer.htm)

Tax law, notifications, and portal procedures can change. Verify the rules in force at registration and launch.

## 15. Inventory and fulfilment model

### 15.1 Current status

Inventory and stock management are requested in the admin panel, but the inventory operating model was not provided.

### 15.2 Decisions required

- Does Zovi own and store inventory?
- Do sellers store and dispatch their own products?
- Will there be a Zovi warehouse, seller warehouses, or both?
- Is stock tracked by SKU, variant, warehouse, or seller?
- Who is responsible for stock accuracy?
- How frequently is stock synchronized?
- Can multiple sellers offer the same product?
- Can a customer order split into multiple shipments?
- What happens when stock becomes unavailable after checkout?

### 15.3 Recommendation

If third-party sellers are included, attribute inventory to the relevant seller and fulfilment location. If Zovi owns stock, warehouse/location tracking may still be useful. Prevent overselling through a clearly defined stock reservation/decrement policy.

## 16. Special features and differentiation

### 16.1 Confirmed special ideas

- Attractive and animated homepage.
- Modern product cards with hover effects.
- Personalized product recommendations.
- Smart product search.
- Wishlist.
- Recently viewed products.
- Flash sales.
- Limited-time offers.

### 16.2 Recommended first definitions

| Feature | Recommended initial approach |
|---|---|
| Animated homepage | Subtle transitions and campaign motion; keep content and CTA immediately usable |
| Product hover effects | Optional image swap or restrained feedback on pointer devices; do not hide essential content |
| Personalized recommendations | Start with understandable rules such as category, related products, and popular items; expand later |
| Smart search | Begin with typo-tolerant text search, category/brand matching, filters, and useful no-result handling |
| Wishlist | Save products to a customer account; decide guest behavior separately |
| Recently viewed | Store a limited, privacy-conscious browsing history |
| Flash sales | Define start/end time, stock limits, eligibility, and time-zone behavior |
| Limited-time offers | Show clear validity and terms; avoid misleading countdowns |

### 16.3 Possible future enhancements — not confirmed

- Loyalty/rewards programme.
- Referral programme.
- Seller portal and seller analytics.
- Multi-currency and international checkout.
- AI-assisted search/recommendations.
- WhatsApp order notifications/support.
- Gift cards and gift packaging.
- Product comparison.
- Subscription/repeat-purchase ordering.
- Mobile application.

These are future ideas, not confirmed launch requirements.

## 17. Technical preferences

### 17.1 Owner-supplied preferences

| Layer | Stated preference | Status |
|---|---|---|
| Frontend | “Ract+Vite” | Interpreted as React + Vite; confirm |
| Backend | Node.js + Express | Confirmed preference |
| Data/backend platform | Supabase | Confirmed preference |

The spelling “Ract+Vite” appears to mean **React + Vite**. This document normalizes the likely intended name but flags it for confirmation.

### 17.2 High-level direction — recommendation

A possible division of responsibilities:
- React + Vite for the customer storefront and admin interface.
- Node.js + Express for server-side business workflows and integrations where a dedicated API layer is needed.
- Supabase for selected managed capabilities such as PostgreSQL database, authentication, storage, and access policies, subject to architecture review.

This is a recommended interpretation, not an approved architecture. Decide which responsibilities belong in Supabase and which belong in Express. Avoid duplicating business logic across both.

### 17.3 Technical decisions still open

- Hosting and deployment provider.
- Domain and business email provider.
- Supabase project/environment strategy.
- Authentication methods and account security.
- Payment gateway.
- Shipping/logistics integration.
- Search technology and indexing strategy.
- Image storage/transformation approach.
- Analytics and error monitoring.
- Backup, restore, and retention policy.
- Security review and access-control model.
- Transactional email/SMS/WhatsApp provider.
- Development, staging, and production environments.

No provider has been selected for these items.

## 18. Security, privacy, and operational quality

Recommended baseline requirements:
- Secure authentication and account recovery.
- Authorization enforced server-side and at the data layer, not only by hiding UI controls.
- Role-based access for staff and sellers.
- Seller access restricted to their own records, if applicable.
- Trusted validation of prices, discounts, stock, shipping charges, and order totals.
- Do not store raw card details; use a compliant payment provider/tokenized flow.
- Verify payment webhooks and prevent duplicate order/payment processing.
- Protect customer personal information and restrict internal access.
- Use HTTPS and appropriate secret management.
- Keep audit records for important admin, refund, and seller actions.
- Provide privacy, terms, shipping, cancellation, return, and refund policies.
- Define data retention and account deletion/request handling.
- Back up critical business data and test recovery.
- Monitor errors, payment failures, and fulfilment exceptions.

These are planning recommendations, not a security certification or legal compliance assessment.

## 19. Initial scope recommendation

The final launch scope depends on the marketplace operating model and available budget. The following phases are recommendations to reduce risk.

### Phase 1 — Business and operational decisions

Resolve:
1. Third-party marketplace, Zovi-owned inventory, or hybrid.
2. Seller onboarding and responsibility, if applicable.
3. Inventory ownership and fulfilment.
4. Revenue model and pricing control.
5. GST/legal structure and invoice responsibilities.
6. Initial product categories and launch catalogue.
7. Payment gateway and logistics providers.
8. Return/refund and customer support policies.

### Phase 2 — Minimum viable storefront

Recommended baseline:
- Responsive homepage and navigation.
- Category/subcategory browsing.
- Product listing and detail pages.
- Search and essential filters.
- Customer registration/login.
- Cart and checkout.
- Online payment and COD if operationally supported.
- Order confirmation and order history.
- Basic order tracking/status.
- Customer support contact.
- Admin product/category/order/customer management.
- Basic stock management.
- Essential reports and invoice capability as determined by tax advice.

### Phase 3 — Marketplace operations

If third-party sellers are confirmed:
- Seller onboarding and verification.
- Seller product submission and approval.
- Seller-specific stock and fulfilment.
- Seller order views.
- Commission and settlement statements.
- Seller support and performance controls.
- Seller-specific return/refund workflows.
- Applicable tax and marketplace reporting workflows.

### Phase 4 — Growth and merchandising

- Advanced promotions and flash sales.
- Personalized recommendations.
- Recently viewed products.
- Enhanced search and ranking.
- Review moderation and richer review displays.
- Advanced analytics.
- Additional languages.
- Operational automation.

### Phase 5 — International expansion

After India operations are stable:
- Country-specific checkout and currency.
- International logistics.
- Tax/customs review.
- Localization.
- Country-specific payment methods and policies.

## 20. Risks and dependencies

| Risk / dependency | Why it matters | Recommended response |
|---|---|---|
| Marketplace model undefined | Changes seller, order, inventory, settlement, invoice, and tax workflows | Decide before detailed architecture |
| GST position unknown | May affect registration, TCS, seller onboarding, invoices, and reporting | Consult an Indian GST professional |
| Inventory ownership unknown | Affects stock accuracy, fulfilment, and returns | Define stock owner and dispatch responsibility |
| Broad product range | Categories require different attributes and policies | Launch with a curated catalogue |
| Payment gateway not selected | Checkout, refunds, and reconciliation depend on provider | Compare providers and confirm eligibility |
| Courier partner not selected | Serviceability, shipping cost, tracking, and reverse pickup depend on carrier | Validate PIN-code coverage and integration |
| Return policy undefined | Trust and operating costs depend on clear rules | Approve category-specific policies |
| Budget not decided | Affects scope, integrations, and schedule | Set a budget before committing to scope |
| Launch date not fixed | Delivery plan cannot be baselined | Set milestones after scope decisions |
| Personalization needs data | Quality depends on catalogue and customer-event data | Start with simpler recommendations |

## 21. Confirmed requirements vs recommendations vs assumptions vs open decisions

### 21.1 Confirmed by the owner

- Brand: Zovi.
- Tagline: “Shop Happy, Live Happy.”
- Store: Multi-brand marketplace.
- Business: B2C.
- Products: Fashion, beauty, electronics, home essentials, accessories, lifestyle, and related everyday products.
- Categories: The seven main categories and subcategories in Section 5.
- Audience: Students, young adults, working professionals, families, men, women, children, and general online shoppers.
- Market: India initially; international later.
- Language: English initially; Hindi and Kannada later.
- Design: Warm Editorial Minimalism inspired by Step 2.
- Sales channel: Online website with browsing, cart, orders, payments, and home delivery.
- Customer features: The list in Section 9.
- Admin features: The list in Section 10.
- Staff roles: Manager, Product Manager, Order Manager, Support.
- Payments: UPI, debit cards, credit cards, net banking, digital wallets, COD.
- Delivery: India-wide intent, standard/express, shipping calculation, tracking, status updates, returns and replacements.
- Special ideas: Animated homepage, product-card hover effects, personalized recommendations, smart search, wishlist, recently viewed, flash sales, limited-time offers.
- Technology preferences: likely React + Vite, Node.js + Express, Supabase.

### 21.2 Recommendations in this document

- Confirm the marketplace operating model before designing seller workflows.
- Start with a curated catalogue and staged category launch.
- Use category-specific product attributes.
- Design mobile as a first-class experience.
- Use a consistent warm editorial design system.
- Start recommendations with explainable rules before advanced personalization.
- Compare payment and logistics providers before selecting integrations.
- Define return, refund, COD, coupon, and promotion policies.
- Consult a qualified GST professional before launch.
- Use role-based access control and audit logs.
- Phase the project to control scope.

### 21.3 Assumptions used

- “Ract+Vite” means React + Vite.
- Zovi intends to operate a customer-facing online storefront in India.
- INR is a likely initial currency, but was not explicitly confirmed.
- “Delivery across India” means broad intended serviceability, subject to courier coverage.
- Step 2's visual direction should be adapted for a multi-category marketplace, not copied as a fashion-only boutique.

### 21.4 Open decisions

1. Is Zovi a third-party seller marketplace, a multi-brand retailer selling its own stock, or a hybrid?
2. Will third-party sellers register and manage their own products?
3. Who owns inventory and who fulfils orders?
4. What is Zovi's revenue model: retail margin, commission, seller fees, or a combination?
5. Which categories and how many products launch first?
6. Which cities/states or PIN codes are the initial launch area, if not all India?
7. Which payment gateway will be used?
8. Which courier aggregator/carriers will be used?
9. What are the shipping fee, free-shipping, COD, and express-delivery rules?
10. What are the cancellation, return, replacement, and refund policies?
11. What is the legal entity and GST registration position?
12. Who issues customer invoices, and how are seller invoices/commissions handled?
13. What inventory model and SKU/variant rules will be used?
14. What are the exact staff permissions?
15. Which customer-support channels will launch?
16. What is the initial project budget?
17. What is the target launch date?
18. Is React + Vite the intended frontend choice?
19. Which hosting, email, SMS, analytics, and monitoring providers are preferred?
20. What are the final logo, approved palette, typography, and photography guidelines?

## 22. Immediate next-step decision list

Prioritize these decisions before detailed technical planning:

1. **Marketplace operating model:** Third-party sellers, Zovi-owned inventory, or hybrid.
2. **Fulfilment and inventory:** Who stores, packs, ships, and handles returns?
3. **Legal and GST setup:** Legal entity, operator obligations, seller requirements, TCS, and invoice flows.
4. **Launch catalogue:** Which categories and products are in the first release?
5. **Payments and logistics:** Select providers after checking eligibility and coverage.
6. **Policies:** Shipping, COD, cancellations, returns, replacements, refunds, privacy, and terms.
7. **Scope and budget:** Separate launch essentials from later enhancements.
8. **Brand assets:** Final logo, approved palette, typography, and photography direction.

## 23. Conclusion

Zovi is envisioned as a modern, India-first multi-brand B2C shopping platform for everyday products across fashion, electronics, beauty, home and living, accessories, footwear, and lifestyle categories. Its customer experience should combine broad product discovery and convenient shopping functionality with the warm, polished visual character of Warm Editorial Minimalism.

The submitted requirements establish a strong initial product vision and a broad set of customer and admin capabilities. The most consequential unresolved issue is the actual marketplace operating model. That decision determines how sellers, stock, fulfilment, payments, commissions, refunds, invoices, and GST workflows should be designed.

The recommended path is to resolve the business and compliance model first, define a focused India launch catalogue, confirm payment and logistics partners, and then prioritize the core shopping and admin experience. Advanced personalization, richer promotions, additional languages, and international expansion can follow once the initial operating model is stable.

**This document records the current project understanding. It is a planning artifact, not legal/tax advice, a final architecture, a coding prompt, or an implementation specification.**

---

**End of PROJECT_OVERVIEW.md**
