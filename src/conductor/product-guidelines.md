# Product Guidelines — ASA Grand Forest Sanctuary

## 1. Brand Identity & Aesthetic Direction

- **Brand Name:** **ASA Grand Forest Sanctuary** (`ASA GRAND — Hotel PMS` in staff workspace).
- **Aesthetic Pillar:** *Poetic Forest Sanctuary* — 5-star editorial hospitality blending serene natural forest tones with warm ivory surfaces and champagne gold accents.
- **Dual-Surface Harmony:**
  - **Guest Portal:** Immersive, poetic, visual storytelling with generous whitespace, calm motion, and effortless booking discovery.
  - **Staff PMS Workspace:** High-contrast, information-dense operational clarity anchored by an `obsidian-950` navigation shell (`AppShell`) paired with crisp `ivory` workspaces, status badges, and slide-over detail drawers.

## 2. Visual System & Tokens

### Color Palette (`WebClient/tailwind.config.js`)
- **Ivory (Primary Canvas & Surfaces):** `#FCFBF8` (`ivory-50`), `#F6F4EF` (`ivory-100`, default body canvas), `#ECE8DF` (`ivory-200`), `#DFD9CC` (`ivory-300`).
- **Obsidian (Staff Shell & Primary Ink):** `#141A23` (body text), `#1B2534` (`obsidian-800`), `#101722` (`obsidian-900`), `#0A0F17` (`obsidian-950`).
- **Forest (Sanctuary Identity & Positive Accents):** `#EEF5F1` (`forest-50`) through `#1D543D` (`forest-600`) to `#05120D` (`forest-950`).
- **Champagne Gold (Luxury Highlights & CTAs):** `#F8F1DF` (`champagne-100`), `#D8B974` (`champagne-400`), `#C8A253` (`champagne-500`), `#A98438` (`champagne-600`).

### Typography
- **UI & Body (`font-sans`):** `Plus Jakarta Sans` (clean geometric legibility for Vietnamese diacritics and data tables).
- **Display Headings (`font-display`):** `Playfair Display` (brand header, section titles, resort identity).
- **Editorial / Poetic Accents (`font-poetic`):** `Cormorant Garamond` (sanctuary storytelling and quotes).
- **Codes, Prices & Room Numbers (`font-mono`):** `JetBrains Mono` (booking codes, monetary figures, room identifiers).

## 3. Language, Voice & Tone

- **Primary UI Language:** Vietnamese (`<html lang="vi">`) with accurate diacritics, natural hospitality phrasing, and VND currency formatting via shared formatters (`WebClient/src/utils/format.ts`).
- **Guest-Facing Tone:** Warm, refined, unhurried, and reassuring — conveys 5-star concierge care without jargon.
- **Staff-Facing Tone:** Concise, actionable, and unambiguous — uses clear operational labels, immediate toast notifications (`ToastContainer`), and explicit confirmation states for destructive or financial actions (check-in, check-out, cancellation, maintenance toggle, staff deactivation).

## 4. UX, Motion & Resilience Principles

- **60fps Compositor-Only Motion:** Animations and scroll reveals MUST only animate `transform` and `opacity` (never `filter`, `blur`, or `clip-path`) to preserve smooth 60fps rendering across devices.
- **Strict Production Truthfulness:** In production builds (`PROD`), never silently fall back to hardcoded mock rooms or menus when APIs are unavailable; display a clear maintenance notice with a manual reload/retry action.
- **Accessible & Responsive Controls:** Include descriptive `aria-label` attributes on icon-only controls, preserve keyboard navigation inside modals/drawers, and support collapsible sidebar navigation for desktop and drawer navigation on mobile.
- **Clear Role Boundaries:** Gate administrative actions (room/type management, staff registration/status toggling, revenue reports) clearly to `Admin` and `Manager` roles in both UI controls and backend authorization policies.
