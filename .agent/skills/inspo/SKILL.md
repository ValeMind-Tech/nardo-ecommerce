---
name: inspo
description: >-
  Use before writing or planning frontend UI to study real production websites via the
  Inspo MCP server (https://inspomcp.dev/api/mcp — 832 production sites, 2,320 desktop/mobile
  captures, 68 canonical reference components). Fetches moodboards, macrostructures, color-matched
  palettes, typography ramps, DESIGN.md tokens, and composition rules (heroGuidance and spacingGuidance).
---

# Inspo — Real Production Website Reference Archive

Inspo (`Nutlope/inspo`) provides a curated archive of 832 real production websites (2,320 desktop + mobile captures and 68 canonical reference components) over MCP so agents ground UI design in shipped, high-craft examples rather than generic defaults.

## Setup

The hosted Streamable HTTP MCP server is configured in `~/.gemini/config/mcp_config.json`:

```json
{
  "mcpServers": {
    "inspo": {
      "url": "https://inspomcp.dev/api/mcp"
    }
  }
}
```

Reload Antigravity (or inspect **Additional Options (...) > MCP Servers**) to expose all 15 Inspo MCP tools directly in the session.

## Recommended Workflow Before Writing UI

1. **Start with a one-call moodboard:**
   - Call `recommend(brief, macrostructure?, pageType?, mode?, vibe?, color?, device?)` with the product brief, target mode (`light`/`dark`), and brand accent/vibe.
   - Review the returned macrostructure pick, 5 exemplars, reference components, palette suggestion, and built-in `heroGuidance` + `spacingGuidance`.
2. **Match brand colors to real shipped palettes:**
   - Call `find_by_color(hex, tolerance?, limit?)` using the brand's primary hex colors to see how real production sites balance saturation, neutral grounds, and contrast.
3. **Inspect design systems & components:**
   - Call `get_design_system(slug)` on the best exemplar(s) to extract semantic palette roles, font pairings, type ramps, and spacing scales.
   - Call `find_reference_components(type?, macro?)` and `get_reference_jsx(type, id)` for canonical section macrostructures (heroes, navs, product grids, footers, pricing).
4. **Explore multi-page flows & responsive pairs:**
   - Call `get_site_pages(siteSlug)` and `search_screens(...)` (which returns desktop + mobile pairs) to preserve visual consistency across home, catalog, product detail, and checkout routes.

## Core Composition Rules (from Inspo)

- **`heroGuidance`:** Compose the hero to fit cleanly inside the first viewport (`~1280x800` / `100svh`) — never overflow it or push the primary value proposition and CTA below the fold.
- **`spacingGuidance`:** Separate major sections with deliberate block space (`80–160px` on desktop) and keep copy inside a centered, consistently padded container — never cram sections together or let text collide with viewport edges.
- **Combine with Impeccable:** Use Inspo to ground macrostructure, proportions, and real-world visual references, and Impeccable to enforce brand-specific craft, design tokens (`PRODUCT.md` / `DESIGN.md`), and anti-slop audits.
