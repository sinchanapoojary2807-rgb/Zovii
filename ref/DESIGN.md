# DESIGN.md — Premium Fashion & Lifestyle E-commerce Design System

> **Document status:** Design blueprint — ready for implementation planning  
> **Reference analyzed:** Uploaded “Minimalist & Elegant Fashion E-commerce UI/UX Design Concept” screenshot  
> **Reference brand shown:** Maison Claire+  
> **Provisional project category:** Fashion and lifestyle e-commerce  
> **Design direction:** Warm Editorial Minimalism  
> **Important:** This document describes the proposed design system, not the original website’s verified implementation. Values marked **[ESTIMATE]** are visual estimates from the screenshot or recommended starting values. Behaviors marked **[INFERRED / PROPOSED]** are not demonstrated in the static screenshot.

---

## 0. How to read this document

This design system separates three types of information:

- **[VISIBLE]** — directly observable in the supplied screenshot.
- **[ESTIMATE]** — approximate values inferred from the screenshot. They are not extracted source design tokens.
- **[PROPOSED]** — recommended implementation behavior or refinement where a static screenshot cannot establish the original behavior.

The uploaded image is a composite presentation: a desktop storefront occupies the left side, a mobile storefront mockup appears at the upper right, and a decorative brand/style panel appears at the lower right. The mobile view is a design preview, not proof of a tested responsive implementation.

The brand and product category are not yet confirmed by the project owner. This document therefore uses a fashion/lifestyle storefront as its working assumption. Replace the sample brand name, category labels, product content, imagery, and copy with the actual brand identity before launch.

## 1. Design philosophy and visual direction

### 1.1 Design concept

**Warm Editorial Minimalism** combines the restraint of a premium boutique with the clarity and utility of a modern online shop.

The experience should feel:

- Calm rather than visually noisy.
- Premium without feeling inaccessible.
- Editorial and expressive, while remaining easy to shop.
- Product-led, with photography doing much of the visual storytelling.
- Warm and human rather than sterile or overly technical.
- Consistent across desktop and mobile.

The visual identity is based on warm ivory and cream surfaces, muted sage/olive, dusty blush, taupe, dark charcoal, refined serif headlines, and restrained handwritten accents.

### 1.2 Core design principles

1. **Clarity before decoration.** Every visual element must support brand recognition, product understanding, navigation, or purchase confidence.
2. **Photography is a primary interface element.** Product and lifestyle imagery should be high quality, consistently art-directed, and accurately represent the products.
3. **Typography creates character.** Serif display typography supplies editorial personality; a readable sans-serif supports navigation, product data, and utility text.
4. **Whitespace creates perceived quality.** Use deliberate spacing and alignment rather than ornamental borders or excessive cards.
5. **Color is restrained.** Warm neutrals dominate. Sage and blush are supporting brand colors; dark charcoal is reserved for high-contrast text and primary actions.
6. **Commerce remains effortless.** Search, category discovery, variants, cart, and checkout must be immediately understandable.
7. **Motion is subtle and purposeful.** Animation confirms actions and adds polish; it must not slow shopping or obscure content.
8. **Responsive design is intentional.** The mobile experience is a compact, touch-first composition, not simply a scaled-down desktop page.

### 1.3 Brand personality

Suggested attributes:

- Elegant
- Considered
- Contemporary
- Warm
- Timeless
- Approachable-premium

Avoid an overly ornate luxury aesthetic, excessive gold decoration, aggressive gradients, heavy glassmorphism, or highly saturated colors. Those treatments would conflict with the reference’s quiet visual character.

### 1.4 Brand adaptation

The reference presents several product categories (women, men, shoes, bags, accessories, and home decor). Retain only the categories that the actual store sells. Do not preserve categories merely because they appear in the reference.

The reference brand name “Maison Claire+” is sample content and must not be treated as the project’s final brand identity.

---

## 2. Screenshot audit: visible structure and interpretation

### 2.1 Desktop composition

**[VISIBLE]** The desktop storefront is a tall, centered page with a light warm background and a compact header. The page sequence is:

1. Header with wordmark, navigation, and utility icons.
2. Large split hero with editorial headline, CTA, and fashion model imagery.
3. Shop-by-category row with circular image thumbnails.
4. Best Sellers product grid.
5. Two side-by-side promotional/editorial banners.
6. New Arrivals product grid.
7. Service/assurance strip.
8. Dark muted-green footer with brand, link groups, newsletter form, social icons, and payment marks.

**[ESTIMATE]** The desktop mockup is approximately 530 px wide within the 735 px source image. This is a presentation image, not a reliable target viewport width. Do not derive actual CSS breakpoints or page max-width directly from the image.

### 2.2 Mobile composition

**[VISIBLE]** The mobile preview shows:

- Compact top bar with menu control, wordmark, search, favorites, and cart.
- A compressed hero with text and image sharing the available width.
- Horizontally arranged circular category thumbnails.
- Two-column product cards.
- A promotional banner.
- Reduced content density compared with desktop.

**[PROPOSED]** On small screens, preserve hierarchy and shopping actions rather than trying to fit the desktop composition into a narrow viewport. Use a compact header, horizontal category rail, two-column product grid, and appropriately cropped hero imagery.

### 2.3 Decorative brand panel

**[VISIBLE]** The right-hand decorative panel contains a handwritten “Elevated Style” phrase, four palette swatches, and short brand-value statements with line icons. This is a moodboard/brand-presentation area, not a storefront section. It should not appear as a permanent website sidebar unless the project explicitly wants a brand-story panel.

---

## 3. Color system

All hex values below are **[ESTIMATE]** or **[PROPOSED]** starting tokens. The screenshot does not provide source color values. Calibrate them against approved brand assets and real product photography.

### 3.1 Core palette

| Token | HEX | Role |
|---|---|---|
| `color.canvas` | `#F4F0EA` | Warm page background |
| `color.surface` | `#FBF9F5` | Main cards and content surfaces |
| `color.surface-muted` | `#EAE4DC` | Secondary panels and subtle section backgrounds |
| `color.text` | `#24231F` | Primary text |
| `color.text-muted` | `#77736D` | Secondary text and metadata |
| `color.border` | `#DED8D0` | Subtle dividers and outlines |
| `color.sage` | `#899382` | Brand supporting color |
| `color.sage-dark` | `#596553` | Footer, dark sage panels |
| `color.blush` | `#D9BDB4` | Soft promotional accent |
| `color.taupe` | `#B9A99A` | Neutral supporting accent |
| `color.white` | `#FFFFFF` | High-contrast surface |
| `color.black` | `#171715` | Strong text / icon contrast |

### 3.2 Semantic colors

These are **[PROPOSED]** functional colors and are not prominent in the screenshot.

| Token | HEX | Usage |
|---|---|---|
| `color.success` | `#466B52` | Successful cart / form feedback |
| `color.warning` | `#9A6B2F` | Low stock or caution |
| `color.error` | `#A4473D` | Validation errors |
| `color.info` | `#526B7A` | Informational messages |
| `color.focus` | `#345D85` | Visible keyboard focus ring |

### 3.3 Color usage rules

- Use warm ivory/cream for the primary page canvas.
- Use white or near-white for product cards when separation from the background is needed.
- Use charcoal for body copy and primary buttons.
- Use sage as a supporting brand color, not as the default text color on light surfaces unless contrast is sufficient.
- Use blush and taupe for promotional panels, tags, or decorative details.
- Reserve dark sage for footer or selected brand-story sections.
- Avoid using pale blush or sage for small text unless contrast is checked.
- Do not place important text directly over busy photography without a controlled overlay or solid text surface.

### 3.4 Contrast requirements

Check every foreground/background combination against WCAG 2.2 AA:
- Normal text: contrast ratio at least 4.5:1.
- Large text: at least 3:1.
- Meaningful UI boundaries and graphical controls: at least 3:1 where applicable.
- Do not rely on color alone to communicate sale, error, selection, or stock status.

The estimated muted palette may require darker text or stronger tones for small labels. Accessibility overrides aesthetic fidelity.

### 3.5 Gradients

**[VISIBLE]** No strong gradient treatment is apparent. The reference is primarily flat, warm surfaces and photography.

**[PROPOSED]** Prefer solid colors. If a gradient is useful behind a campaign image, keep it extremely subtle, for example a warm cream-to-blush transition. Do not use neon, high-contrast, or glossy gradients.

---

## 4. Typography system

Exact typefaces cannot be identified from the screenshot. The reference visibly combines editorial serif typography, handwritten/script display lettering, and compact sans-serif utility text.

### 4.1 Recommended font roles

Use licensed or appropriately hosted fonts. Suggested pairings are starting candidates, not confirmed matches:

- **Display serif:** `Cormorant Garamond`, `DM Serif Display`, or `Playfair Display`.
- **Body/UI sans-serif:** `DM Sans`, `Inter`, or `Manrope`.
- **Optional script accent:** a restrained script face such as `Bodoni Moda` is not a script font; choose a genuine script face only after checking legibility and licensing. Use script sparingly for a campaign phrase or brand accent.

Preferred direction: a refined serif headline paired with a neutral sans-serif body. Do not use three font families unless the brand identity justifies it.

### 4.2 Type scale

All sizes are **[PROPOSED]** responsive starting values.

| Token | Desktop | Mobile | Weight / line height | Usage |
|---|---:|---:|---|---|
| `type.display` | 52–64 px | 34–42 px | Serif 400 / 1.05–1.12 | Hero headline |
| `type.h1` | 40–48 px | 30–36 px | Serif 400 / 1.1 | Main page heading |
| `type.h2` | 30–36 px | 25–30 px | Serif 400 / 1.15 | Section headings |
| `type.h3` | 22–26 px | 20–23 px | Serif 400–500 / 1.2 | Editorial cards |
| `type.body-lg` | 16–18 px | 16 px | Sans 400 / 1.5 | Introductory copy |
| `type.body` | 14–16 px | 14–16 px | Sans 400 / 1.5 | Body copy |
| `type.label` | 12–13 px | 12 px | Sans 500 / 1.35 | Navigation, labels |
| `type.caption` | 11–12 px | 11–12 px | Sans 400–500 / 1.35 | Metadata, helper text |
| `type.price` | 14–16 px | 13–15 px | Sans 600 / 1.3 | Product price |

### 4.3 Typography rules

- Use serif for hero and section headings to preserve editorial character.
- Use sans-serif for navigation, product titles, prices, buttons, form labels, and functional messages.
- Use script only as a decorative accent; never use it for product names, prices, navigation, or long-form content.
- Keep navigation labels compact and readable.
- Use sentence case for most UI labels.
- Use consistent line-height and avoid overly tight body text.
- Use tabular numerals for prices, quantities, and cart counts if the chosen font supports them.
- Avoid excessive letter spacing in body copy. Small positive tracking may be used for uppercase eyebrow labels.

---

## 5. Spacing, sizing, and layout system

All measurements are **[PROPOSED]** implementation tokens. They are not exact measurements from the screenshot.

### 5.1 Spacing scale

Use a consistent 4 px base rhythm.

| Token | Value |
|---|---:|
| `space-1` | 4 px |
| `space-2` | 8 px |
| `space-3` | 12 px |
| `space-4` | 16 px |
| `space-5` | 20 px |
| `space-6` | 24 px |
| `space-8` | 32 px |
| `space-10` | 40 px |
| `space-12` | 48 px |
| `space-16` | 64 px |
| `space-20` | 80 px |
| `space-24` | 96 px |

### 5.2 Container and grid

**[PROPOSED]**
- Main desktop content max-width: 1280–1360 px.
- Wide desktop outer padding: 40–56 px.
- Standard desktop outer padding: 24–40 px.
- Tablet outer padding: 24 px.
- Mobile outer padding: 16–20 px.
- Desktop product grid: 4 columns at wide widths; 3 columns where space is constrained.
- Tablet product grid: 2–3 columns depending on available width.
- Mobile product grid: 2 columns by default; use 1 column only for large editorial product presentations.
- Desktop section gaps: 56–80 px.
- Mobile section gaps: 32–48 px.

Use a responsive grid with consistent gutters. Do not force four columns if product cards become too narrow for readable product names and controls.

### 5.3 Alignment

- Align section headings and product grids to the same content container.
- Use consistent left alignment for headings and section copy.
- Align “View all” actions to the right of section headings on desktop; place them below or alongside the title on narrow screens.
- Maintain consistent vertical rhythm between heading, grid, and subsequent section.
- Keep hero copy and image balanced without making the CTA difficult to find.

---

## 6. Page structure and section layouts

### 6.1 Homepage information architecture

Recommended order, based on the visible reference:

1. Optional announcement bar — **[PROPOSED]**, not visible in the screenshot.
2. Header and primary navigation.
3. Hero campaign.
4. Shop by category.
5. Best sellers.
6. Editorial/promotional campaign banners.
7. New arrivals.
8. Optional brand-story or curated collection section — **[PROPOSED]**.
9. Service assurances.
10. Footer and newsletter.

The exact order may change based on the product category, merchandising priorities, and campaign calendar.

### 6.2 Announcement bar

**[VISIBLE]** No distinct announcement bar is shown above the header.

**[PROPOSED]** If needed, add a slim message strip above the header for shipping thresholds, seasonal campaigns, or important store notices.
- Height: 28–36 px.
- Text: 11–12 px sans-serif.
- Keep to one concise message.
- Do not rotate messages automatically if that makes them hard to read.
- Provide a close control only if the message is dismissible and its state is handled accessibly.

### 6.3 Hero section

**[VISIBLE]**
- Large split composition.
- Text on the left, fashion/lifestyle model image on the right.
- Large serif headline with a script word/phrase.
- Short brand or collection descriptor.
- Dark rectangular CTA.
- Circular previous/next controls and pagination dots.

**[ESTIMATE]** The desktop hero occupies a broad, shallow landscape region. Its exact ratio cannot be measured reliably from the composite screenshot.

**[PROPOSED]**
- Desktop: approximately 48/52 or 45/55 text/image split.
- Mobile: stacked or carefully overlaid layout; preserve headline legibility and visible CTA.
- Hero image should be art-directed for the crop and include safe space around the model.
- CTA must have a clear action label such as “Discover the collection.”
- Carousel controls should be keyboard accessible and have accessible names.
- If auto-rotating, pause on hover/focus, allow manual control, respect reduced motion, and avoid rapid rotation. Prefer a static hero if rotation adds little value.
- Ensure slide changes do not unexpectedly move keyboard focus.

### 6.4 Shop-by-category section

**[VISIBLE]**
- Serif section title.
- “View all” link aligned toward the right.
- Circular image thumbnails.
- Short category labels beneath each image.

**[PROPOSED]**
- Desktop: horizontal row of evenly spaced circular thumbnails.
- Image ratio: 1:1, rendered as circles.
- Recommended diameter: 88–112 px desktop; 64–80 px mobile.
- Mobile: horizontal scroll rail with clear affordance and sufficient touch targets.
- Category images should be visually consistent in lighting, crop, and background.
- Category labels should be short and readable.
- Make the whole category item clickable, not only the text.

### 6.5 Best Sellers and New Arrivals

**[VISIBLE]**
- Serif section heading and “View all” link.
- Four product cards in the desktop concept.
- Product image on a pale neutral background.
- Small wishlist heart in the upper-right corner.
- Product title, rating stars, price, and compact cart action below the image.
- A small badge appears on at least one product.

**[PROPOSED]**
- Reuse one product-card component across Best Sellers, New Arrivals, category listings, and recommendations.
- Desktop: 4 columns at wide widths.
- Tablet: 2–3 columns.
- Mobile: 2 columns, with a 1-column editorial alternative only when content requires it.
- Keep image ratio consistent within a collection (recommended 4:5 for fashion products).
- Product names should be limited to approximately two lines before truncation; ensure the full name remains available to assistive technology.
- Price must be visually prominent and close to the product name.
- Ratings should only appear when genuine review data exists.
- Wishlist control must have a clear selected state and accessible label.
- Quick-add should not bypass required variant selection. If size/color selection is necessary, open a variant selector or product detail page.

### 6.6 Promotional banners

**[VISIBLE]**
- Two side-by-side horizontal promotional cards.
- Warm blush/neutral backgrounds.
- Lifestyle or product image on one side.
- Serif headline, short supporting text, and dark CTA.

**[PROPOSED]**
- Desktop: two equal-width cards with a balanced text/image composition.
- Mobile: stack cards or use a swipeable campaign rail only if there are multiple campaigns.
- Use a consistent banner aspect ratio and content padding.
- Ensure text remains legible when the image is cropped.
- Use meaningful CTA labels and link the entire card only when the interaction is obvious and does not conflict with its button.

### 6.7 Service assurance strip

**[VISIBLE]**
- Four horizontally aligned service assurances: shipping, secure payment, support, and returns.
- Small line icons with compact text.
- Pale warm background.

**[PROPOSED]**
- Desktop: four equal columns.
- Tablet: two columns.
- Mobile: two columns or a compact stacked list.
- Keep icon and label alignment consistent.
- Do not make claims such as “free shipping” or “easy returns” unless they are true for the business.

### 6.8 Footer

**[VISIBLE]**
- Dark muted sage background.
- Brand name and short descriptor.
- Multiple link columns (quick links, customer care).
- Newsletter signup.
- Social icons.
- Copyright and payment marks.

**[PROPOSED]**
- Use a deep sage surface with high-contrast warm-white text.
- Desktop: brand block plus 2–3 link groups and newsletter block.
- Mobile: stacked groups, optionally collapsible only if the interaction remains discoverable and accessible.
- Newsletter form needs a visible label, validation, success/error feedback, and privacy/consent wording where required.
- Social icons need accessible names and meaningful destinations.
- Payment logos must reflect payment methods actually supported.

---

## 7. Header, navigation, and menus

### 7.1 Desktop header

**[VISIBLE]**
- Wordmark at left.
- Navigation links in a horizontal row: Home, Shop, New Arrivals, About, Contact.
- Utility icons at right: search, wishlist, account, cart.
- Light cream/white background.
- Compact height and minimal decoration.

**[ESTIMATE]** Header height appears approximately 40–48 px in the screenshot’s scaled desktop mockup. This is not a reliable production measurement.

**[PROPOSED]**
- Production desktop header height: 68–84 px.
- Use a centered max-width content container.
- Keep logo left, navigation center or near-center, utilities right.
- Use a clear active-page indicator (subtle underline or weight change).
- Keep icon buttons at least 44 × 44 px interactive area even if the icon artwork is smaller.
- Use consistent line icon style and stroke weight.
- Avoid making the header sticky by default unless it improves navigation. If sticky, keep it compact and ensure it does not obscure anchored content.

### 7.2 Mobile header

**[VISIBLE]**
- Menu icon at left.
- Brand wordmark near center.
- Search, wishlist, and cart icons at right.

**[PROPOSED]**
- Use a 56–64 px header height.
- Keep the wordmark centered without overlapping utility controls.
- Use a menu drawer with a clear close action, focus management, and escape-key support.
- Keep cart count visible but unobtrusive.
- Avoid too many top-level icons; account access may live in the menu if space is constrained.

### 7.3 Search

**[PROPOSED]**
- Search opens a dedicated overlay or expandable search field.
- Include a visible label or accessible name.
- Provide clear, keyboard-accessible result suggestions.
- Include empty, loading, no-results, and error states.
- Search results should show product image, name, and price where relevant.
- Do not hide search behind an icon with no accessible label.

### 7.4 Shop navigation

**[PROPOSED]**
- Use a simple dropdown or mega-menu only if category depth requires it.
- Dropdowns should open on click/tap and support keyboard navigation; hover may be an additional desktop affordance, not the only way to open.
- Maintain visible focus states.
- Avoid very large menus that overwhelm a small catalogue.
- Close menus predictably on Escape, outside click, and successful navigation.

---

## 8. Product card and product display system

### 8.1 Product card anatomy

1. Product image container.
2. Optional status badge (New, Bestseller, Sale).
3. Wishlist button.
4. Optional secondary image on hover — **[PROPOSED]**.
5. Product name.
6. Optional rating/review count.
7. Price and optional compare-at price.
8. Optional quick-add or variant selector.

### 8.2 Image treatment

**[VISIBLE]** Product images are isolated on pale neutral backgrounds, with a consistent visual scale and uncluttered presentation.

**[PROPOSED]**
- Fashion apparel: 4:5 portrait ratio.
- Shoes/bags/accessories: 1:1 or 4:5 depending on image composition.
- Use `object-fit: contain` for isolated product cutouts; use `cover` for lifestyle/editorial imagery.
- Keep product scale consistent within a row.
- Use a consistent background treatment across product photography.
- Do not crop product details such as handles, shoe soles, garment hems, or important accessories.
- Provide multiple product images on the detail page, including front/back/detail views when available.

### 8.3 Product card states

Define and design:
- Default.
- Hover/focus.
- Wishlist selected.
- Out of stock.
- Sale/discount.
- New arrival.
- Quick-add open.
- Loading.
- Error feedback.

Hover behavior is not visible in the source screenshot; all such behavior is **[PROPOSED]**.

### 8.4 Product detail page

The screenshot does not show a product detail page. The following is a **[PROPOSED]** page structure consistent with the visual system:

- Breadcrumbs.
- Product image gallery.
- Product title and rating.
- Price and discount information, if applicable.
- Color/size/material options.
- Size guide or product specification link.
- Quantity control.
- Primary Add to Cart action.
- Wishlist action.
- Delivery/returns information.
- Product description and materials/care details.
- Reviews.
- Related or recently viewed products.

On desktop, use a two-column gallery/details layout. On mobile, prioritize the gallery, title, price, variant selection, and purchase action. A sticky purchase bar may be used after the primary CTA scrolls out of view, provided it does not cover content or controls.

---

## 9. Buttons, badges, icons, and UI components

### 9.1 Button styles

**Primary button — [VISIBLE]**
- Dark charcoal/near-black fill.
- Light text.
- Compact rectangular shape.
- Minimal radius.

**[PROPOSED] button tokens**
- Height: 44–48 px standard; 48–52 px for prominent purchase CTA.
- Horizontal padding: 18–24 px.
- Radius: 4–8 px.
- Label: 13–14 px, medium weight.
- Primary hover: slightly lighter or darker charcoal; no dramatic glow.
- Focus: visible 2–3 px focus ring with offset.
- Disabled: reduced contrast and clear disabled semantics.

Secondary button:
- Transparent or warm surface.
- 1 px subtle border.
- Charcoal label.
- Same height and radius as primary.

Text link:
- No container.
- Underline on hover/focus or a clear visual affordance.
- Adequate spacing around adjacent links.

### 9.2 Badges

**[VISIBLE]** A small muted badge appears on a product card.

**[PROPOSED]**
- Use short labels such as “New”, “Bestseller”, or “Sale”.
- Small pill or softly rounded rectangle.
- Muted sage, taupe, or charcoal surface.
- Ensure sufficient contrast.
- Never use badges as the only way to communicate stock or discount details.

### 9.3 Icons

**[VISIBLE]** Fine line icons are used for search, heart, account, cart, shipping, payment/security, support, returns, and social links.

**[PROPOSED]**
- Use one coherent outline icon family.
- Recommended visual stroke: 1.5–1.8 px at a 20–24 px icon size.
- Keep icon bounding boxes consistent.
- Use filled or alternate icon state for selected wishlist/cart interactions only if the family supports it.
- Every icon-only button needs an accessible name and visible focus state.
- Avoid mixing filled, outlined, and hand-drawn icon families without a deliberate system.

### 9.4 Form controls

**[PROPOSED]**
- Inputs: 44–48 px minimum height.
- Border: subtle warm gray.
- Surface: white or warm off-white.
- Label: persistent and visible; do not rely only on placeholder text.
- Focus: strong visible ring.
- Error: inline text and icon/state, not color alone.
- Checkbox/radio controls: clear selected state and usable touch target.

### 9.5 Dividers and borders

Use 1 px warm neutral borders sparingly. The reference relies more on spacing and background separation than heavy card outlines. Avoid enclosing every content block in a border.

---

## 10. Backgrounds, shadows, glass effects, and depth

### 10.1 Background system

**[VISIBLE]**
- Warm beige outer presentation background.
- Light cream storefront surfaces.
- Pale neutral product image backgrounds.
- Blush-toned promotional panels.
- Deep sage footer.

**[PROPOSED]**
- Keep most page sections flat and calm.
- Use a slightly different surface tone to separate category or campaign areas.
- Use photography as the main source of visual richness.
- Avoid decorative texture behind product grids if it competes with product images.

### 10.2 Shadows

Strong shadows are not visibly prominent. **[PROPOSED]** use very restrained shadows only for overlays, dropdowns, drawers, and elevated controls.

Suggested starting values:
- Subtle card/overlay: `0 2px 10px rgba(36, 35, 31, 0.06)`.
- Drawer/popover: `0 8px 28px rgba(36, 35, 31, 0.12)`.
- Focus should be communicated by a focus ring, not shadow alone.

These are proposed values, not extracted values.

### 10.3 Glassmorphism and glow

No obvious glassmorphism, blur, neon glow, or luminous effects are visible in the reference.

**Recommendation:** Do not introduce glassmorphism as a default visual language. If a translucent sticky header is explored, maintain text contrast and avoid blurring product imagery or navigation labels.

### 10.4 Depth hierarchy

Create depth through:
1. Image scale and composition.
2. Tonal surface differences.
3. Whitespace.
4. Subtle overlay shadows where needed.
5. Clear foreground/background layering.

Do not add unnecessary floating cards or decorative glow effects.

---

## 11. Animation and interaction specifications

The screenshot is static. It cannot establish actual hover, transition, carousel, scroll, menu, or cart behavior. The following are **[INFERRED / PROPOSED]** interaction recommendations.

### 11.1 Motion principles

- Motion should feel quiet, smooth, and deliberate.
- Keep feedback immediate.
- Avoid long entrance animations that delay content access.
- Do not animate every element on every scroll.
- Respect `prefers-reduced-motion`.
- Ensure all functionality works without animation.
- Avoid auto-playing motion that distracts from product discovery.

### 11.2 Motion tokens

**[PROPOSED]**

| Token | Duration | Easing | Usage |
|---|---:|---|---|
| `motion.fast` | 120–160 ms | ease-out | Icon/button feedback |
| `motion.standard` | 180–240 ms | ease-in-out | Hover, dropdown, tabs |
| `motion.smooth` | 280–360 ms | cubic-bezier(0.2, 0.7, 0.2, 1) | Drawer, modal, image reveal |
| `motion.editorial` | 400–600 ms | restrained ease | Hero/section reveal, used sparingly |

### 11.3 Recommended interactions

**Navigation**
- Active link underline/weight transition.
- Dropdown opens with a subtle fade and short vertical movement.
- Mobile drawer slides in or fades in, with focus trapped while open and returned to the trigger when closed.

**Product cards**
- Optional image swap or very slight scale on pointer hover.
- Wishlist toggles with immediate visual and accessible state feedback.
- Quick-add reveals variant selection if needed.
- Avoid making essential information appear only on hover; touch users must access it too.

**Buttons**
- Subtle background and border transition.
- Press state may scale very slightly (e.g. 0.98) if it does not cause layout shift.
- Loading state prevents duplicate submissions and communicates progress.

**Cart**
- Add-to-cart gives clear confirmation.
- Cart count updates without requiring a full page refresh.
- Optional cart drawer opens from the cart side, with focus management and an accessible close action.
- Quantity changes and item removal provide immediate feedback.
- Never rely only on a brief toast to confirm a high-impact cart change.

**Hero carousel**
- Manual controls and pagination.
- Suggested transition: short crossfade or restrained slide.
- Pause autoplay on hover/focus if autoplay exists.
- Disable autoplay when reduced motion is requested.
- Do not rotate too quickly; user control is primary.

**Scroll reveals**
- Optional low-distance fade/translate for editorial content.
- Avoid hiding core content until animation triggers.
- Ensure content is visible when JavaScript or animation support is unavailable.

### 11.4 Interaction state coverage

Every interactive component should define:
- Default.
- Hover (pointer devices).
- Focus-visible (keyboard).
- Active/pressed.
- Selected/expanded.
- Disabled.
- Loading.
- Success.
- Error, where relevant.

---

## 12. Responsive design rules and breakpoints

The screenshot shows desktop and mobile compositions, but no tablet state or exact breakpoints. The following are **[PROPOSED]** breakpoints and should be adjusted after testing real content.

| Name | Viewport | Layout guidance |
|---|---:|---|
| Small mobile | 320–374 px | Compact header; 2-column grid only if cards remain usable |
| Mobile | 375–767 px | Mobile navigation; 2-column product grid |
| Tablet | 768–1023 px | Reduced navigation; 2–3 product columns |
| Desktop | 1024–1439 px | Full navigation; 3–4 product columns |
| Wide desktop | 1440 px+ | Centered max-width container; 4 columns |

### 12.1 Responsive behavior

- Reflow content; do not simply shrink desktop elements.
- Maintain readable line lengths.
- Avoid horizontal page overflow.
- Category rail may scroll horizontally on mobile.
- Product grid remains two columns on typical phones if image and label sizes remain comfortable.
- Promotional banners stack on narrow screens.
- Footer columns stack and preserve clear grouping.
- Hero image crop must preserve the model/product focal point.
- Keep primary purchase actions accessible without excessive scrolling where practical.
- Use responsive image sources and appropriately sized assets.

### 12.2 Tablet considerations

- Header may transition to a condensed navigation or menu button depending on available width.
- Product grid should not leave awkward large gaps.
- Keep category thumbnails large enough for touch.
- Maintain sufficient spacing between hero copy and image.
- Do not force desktop mega-menus into narrow tablet widths.

---

## 13. Mobile-specific UI/UX behavior

The mobile preview is a key part of the reference and should receive equal design attention.

### 13.1 Mobile header

- Menu button at left.
- Centered or balanced brand wordmark.
- Search and cart visible; wishlist/account may be retained if space permits.
- Interactive targets at least 44 × 44 CSS px.
- Cart count should remain legible.

### 13.2 Mobile hero

- Use a stacked or carefully composed split layout.
- Headline should not cover the model/product focal point.
- CTA should remain visible without requiring an awkward scroll.
- Do not shrink the desktop headline until it becomes cramped.
- If carousel controls are present, make them touch-friendly.

### 13.3 Category rail

- Horizontal swipe with partial next item as a visual affordance.
- Use large circular thumbnails and short labels.
- Avoid tiny category labels.
- Ensure keyboard and assistive-technology access to all items.

### 13.4 Product grid

- Two columns as the default.
- Maintain consistent image ratio.
- Product title, price, and essential status remain visible.
- Wishlist button has a sufficiently large touch target.
- Do not rely on hover to expose quick-add or secondary images.

### 13.5 Cart and checkout

- Use a clear full-page cart or accessible bottom sheet/drawer.
- Keep quantity, remove, subtotal, shipping estimate, and checkout action easy to locate.
- Checkout should minimize distractions and unnecessary navigation.
- Show validation inline and preserve user-entered information after recoverable errors.

---

## 14. Image and asset guidelines

### 14.1 Art direction

The reference uses clean product imagery and editorial fashion/lifestyle photography.

Recommended visual direction:
- Soft natural or studio lighting.
- Warm neutral backgrounds.
- Consistent exposure and white balance.
- Product colors represented accurately.
- Clean compositions with deliberate negative space.
- Editorial model imagery that feels natural and aspirational.
- Consistent crop and scale across each product category.

### 14.2 Asset types

Prepare:
- Brand logo/wordmark in SVG or high-resolution raster format.
- Hero campaign image.
- Category thumbnails.
- Product listing images.
- Product detail gallery images.
- Promotional banner imagery.
- Optional lifestyle/brand-story photography.
- Social sharing image and favicon.
- Payment and assurance icons where relevant.

### 14.3 Image ratios and guidance

These are **[PROPOSED]** asset guidelines:

| Asset | Suggested ratio | Notes |
|---|---|---|
| Hero desktop | 16:7 to 16:9 | Wide editorial crop |
| Hero mobile | 4:5 or 3:4 | Separate crop/art direction recommended |
| Category thumbnail | 1:1 | Circular display |
| Apparel product | 4:5 | Full garment visible |
| Accessories | 1:1 or 4:5 | Preserve silhouette and details |
| Promo banner | 16:7 or 3:1 | Ensure text-safe area |
| Brand story | 4:5 or 3:2 | Editorial crop |

### 14.4 Performance and accessibility

- Use modern image formats such as AVIF or WebP where supported.
- Provide responsive image sizes.
- Lazy-load below-the-fold imagery.
- Prioritize the main hero image appropriately.
- Set image dimensions or aspect ratio to reduce layout shift.
- Use meaningful alt text for informative images.
- Use empty alt text for purely decorative images.
- Do not encode important product information only inside an image.
- Ensure image compression does not damage product detail or color accuracy.

---

## 15. Component design specifications

Build a consistent component inventory before implementing individual pages.

| Component | Required variants/states | Notes |
|---|---|---|
| Announcement bar | Default, dismissible (optional) | Only for genuine notices |
| Desktop header | Default, sticky (optional) | Logo, nav, utilities |
| Mobile header | Default, menu open | Touch-first |
| Navigation item | Default, active, focus | Clear current page |
| Search overlay | Empty, typing, results, no results, error | Accessible results |
| Hero | Static, carousel (optional) | Editorial split layout |
| Category item | Default, hover/focus, selected | Circular image |
| Section heading | Standard, with action | Serif title + optional link |
| Product card | Default, hover, wishlist, sale, out of stock | Reusable |
| Product badge | New, bestseller, sale | Semantic text |
| Price | Regular, discounted | Clear hierarchy |
| Rating | Rated, unrated | Only real review data |
| Wishlist button | Unselected, selected, loading | Accessible label |
| Quick-add | Closed, open, variant selection, success, error | Do not skip required options |
| Campaign banner | Standard, hover/focus | Text and image |
| Service assurance | Default | Only accurate claims |
| Newsletter form | Default, invalid, submitting, success, error | Persistent label |
| Footer | Desktop, mobile | Link groups and legal info |
| Cart drawer/page | Empty, populated, updating, error | Accessible state management |
| Toast/status message | Success, info, error | Announced to assistive technology |
| Modal/dialog | Open, closing | Focus management and Escape support |

### 15.1 Component consistency rules

- Reuse spacing, typography, colors, and radius tokens.
- Avoid one-off button styles on different pages.
- Maintain consistent product card anatomy.
- Use consistent icon sizes and alignment.
- Define component states before visual polish.
- Keep content-driven components flexible for longer product names, variable prices, and missing ratings.
- Design empty, loading, and error states, not only ideal populated states.

---

## 16. Accessibility and usability guidelines

Accessibility is part of the design system, not a final QA patch.

### 16.1 Keyboard and focus

- All links, buttons, menus, carousel controls, form fields, and dialogs must be keyboard accessible.
- Use a visible `:focus-visible` style.
- Maintain logical focus order.
- Do not trap focus except within an active modal/drawer, and restore focus when it closes.
- Support Escape to close menus, drawers, and dialogs where appropriate.

### 16.2 Semantics and assistive technology

- Use semantic headings in logical order.
- Use actual buttons for actions and links for navigation.
- Provide accessible names for icon-only controls.
- Announce cart updates and important status messages.
- Label form controls and associate validation messages.
- Provide descriptive alt text for informative product and campaign images.

### 16.3 Touch and motion

- Aim for at least 44 × 44 CSS px touch targets.
- Keep adequate space between adjacent controls.
- Respect `prefers-reduced-motion`.
- Do not use color as the only indicator of state.
- Avoid flashing or unnecessarily moving content.

### 16.4 Shopping usability

- Show total price and relevant costs clearly.
- Make size/color selection explicit.
- Clearly identify unavailable variants.
- Do not conceal shipping, return, or important product information.
- Keep search and category discovery straightforward.
- Preserve cart state through ordinary navigation.
- Use clear error recovery and confirmation feedback.

---

## 17. Frontend implementation recommendations

This section provides implementation guidance for the design system; it intentionally does not prescribe application code.

### 17.1 Design tokens first

Create a single source of truth for:
- Color tokens.
- Typography tokens.
- Spacing scale.
- Container widths.
- Border radii.
- Shadows.
- Motion durations/easing.
- Breakpoints.
- Layering/z-index values.

Use semantic names such as `surface`, `text-primary`, `brand-sage`, and `border-subtle` rather than scattering raw hex values throughout components.

### 17.2 Component architecture

Organize the interface around reusable, content-driven components:
- Site header and navigation.
- Hero/campaign.
- Category rail.
- Product card and product grid.
- Section heading.
- Promotional banner.
- Service assurance strip.
- Footer and newsletter.
- Search overlay.
- Cart and wishlist controls.
- Product detail gallery and purchase panel.

Keep data and presentation separate. Product cards should receive product information rather than contain hardcoded product-specific content.

### 17.3 Responsive implementation

- Use fluid layouts and CSS grid/flex patterns.
- Use `clamp()`-style fluid type and spacing where useful.
- Use content-based breakpoints where layout constraints change.
- Test at narrow widths, tablet widths, laptop widths, and large desktop screens.
- Test long product names, missing images, multiple currencies, and translated content.

### 17.4 Performance

- Prioritize the hero image and avoid loading unnecessary large assets above the fold.
- Lazy-load lower-page images.
- Reserve image dimensions to prevent layout shift.
- Avoid shipping large animation libraries for simple transitions.
- Keep animation work off expensive layout properties where possible.
- Ensure the site remains usable on mid-range mobile devices and slower networks.

### 17.5 Interaction architecture

- Use explicit state for menus, dialogs, variants, wishlist, cart, and form feedback.
- Keep state changes predictable and reversible where possible.
- Ensure every interactive state has a visual and accessible representation.
- Provide graceful fallback when JavaScript-dependent enhancement is unavailable.
- Never make core product information or purchase actions dependent on hover.

### 17.6 Design fidelity

- Implement the documented tokens and component anatomy consistently.
- Compare actual pages against the approved moodboard and visual reference.
- Do not interpret “premium” as adding more decoration.
- Treat product photography, content quality, spacing, and typography as primary fidelity factors.

---

## 18. Design quality checklist

### Visual identity
- [ ] Warm editorial minimalism is consistent across pages.
- [ ] Neutral palette is dominant and accent colors are restrained.
- [ ] Serif and sans-serif typography roles are consistent.
- [ ] Script typography, if used, is decorative and limited.
- [ ] Product photography has consistent lighting and treatment.

### Layout and hierarchy
- [ ] Header, hero, categories, products, campaigns, assurances, and footer have clear hierarchy.
- [ ] Sections align to a consistent content container.
- [ ] Spacing follows the documented scale.
- [ ] Product grids adapt cleanly to viewport width.
- [ ] Content does not feel crowded or excessively sparse.

### Components
- [ ] Product cards share one consistent system.
- [ ] Buttons have consistent size and states.
- [ ] Badges are restrained and meaningful.
- [ ] Icon family and stroke style are consistent.
- [ ] Empty, loading, success, disabled, and error states are designed.

### Responsive experience
- [ ] Mobile navigation is easy to use.
- [ ] Category rail works with touch and keyboard.
- [ ] Product cards remain readable on small screens.
- [ ] Hero image crop and text remain clear.
- [ ] No horizontal overflow occurs.
- [ ] Footer and forms work on mobile.

### Accessibility
- [ ] Text and controls meet contrast requirements.
- [ ] Keyboard focus is visible.
- [ ] Icon-only controls have accessible names.
- [ ] Images have appropriate alt text.
- [ ] Forms have labels and useful error messages.
- [ ] Reduced-motion preference is respected.
- [ ] Touch targets are sufficiently large.

### Performance and polish
- [ ] Images are optimized and responsive.
- [ ] Layout shift is minimized.
- [ ] Animations are subtle and performant.
- [ ] No essential interaction depends only on hover.
- [ ] Real product information and accurate store policies are used.

---

## 19. Implementation priorities

Use the following order to preserve design consistency and reduce rework.

### Priority 1 — Foundation
1. Confirm actual brand name, product category, target audience, and brand positioning.
2. Approve the color palette and typography pairing.
3. Establish spacing, grid, container, radius, and motion tokens.
4. Confirm product image art direction and asset requirements.

### Priority 2 — Core storefront structure
1. Header and navigation.
2. Hero campaign.
3. Category discovery.
4. Reusable product card and product grid.
5. Promotional banners.
6. Footer and service assurances.

### Priority 3 — Commerce experience
1. Product detail page.
2. Variant selection.
3. Wishlist.
4. Cart and cart feedback.
5. Search and filtering.
6. Checkout and order feedback.

### Priority 4 — Responsive and interaction refinement
1. Mobile header and menu.
2. Mobile category rail and product grid.
3. Tablet layout.
4. Hover/focus/pressed states.
5. Drawer, modal, and carousel behavior.
6. Reduced-motion and keyboard behavior.

### Priority 5 — Visual polish and validation
1. Refine image crops and product consistency.
2. Tune typography and whitespace.
3. Check color contrast.
4. Test real content and edge cases.
5. Validate performance and responsive behavior.
6. Compare completed pages against the approved design direction.

---

## 20. Decisions still requiring project-owner confirmation

The screenshot alone cannot establish these project-specific details. Confirm them before treating this document as final brand policy:

| Decision | Current working assumption |
|---|---|
| Actual brand name | Not provided; “Maison Claire+” is reference-only |
| Product category | Fashion and lifestyle |
| Product catalogue | Clothing, shoes, bags, accessories; home decor only if relevant |
| Audience | Premium, style-conscious shoppers |
| Price positioning | Mid-to-premium; unconfirmed |
| Brand logo | Wordmark direction; final asset not provided |
| Font licenses | Must be checked before use |
| Exact palette | Estimated starting tokens; brand approval required |
| Ecommerce platform | Not specified |
| Payment/shipping/returns | Must reflect actual business policies |
| Product reviews | Display only if real review data is available |
| Sticky header/cart drawer | Proposed, not visible behavior |
| Carousel autoplay | Optional; manual controls preferred |
| Breakpoints | Proposed starting points; validate with real layouts |

## 21. Final design direction summary

The implementation should translate the reference into a distinctive **Warm Editorial Minimalist** fashion/lifestyle storefront:

- Cream and warm ivory as the dominant surfaces.
- Muted sage, dusty blush, taupe, and charcoal as supporting colors.
- Refined serif headlines paired with clean sans-serif UI typography.
- A split editorial hero with a clear collection CTA.
- Circular category imagery.
- Consistent product cards and uncluttered product grids.
- Warm campaign banners with strong photography.
- A deep sage footer and restrained line icons.
- Subtle transitions and useful shopping feedback.
- A carefully composed mobile-first shopping experience.
- Accessible controls, readable contrast, and performant imagery.

The final result should preserve the reference’s calm, elegant, boutique character while improving practical shopping usability and adapting the identity to the actual brand. Use this document as the primary design-system blueprint, and treat all **[ESTIMATE]** and **[PROPOSED]** values as reviewable starting points rather than facts about the original design.

---

**End of DESIGN.md**
