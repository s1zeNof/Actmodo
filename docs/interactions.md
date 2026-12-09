# Interaction and responsive behavior

Preserve approved layouts, palette, hero entry and typing animation. Use restrained transitions in response to user actions; avoid adding decorative section animations.

## Shared rules

- Colors/borders/opacity normally transition in 200-240ms. Animate only named properties, not transition: all.
- Header crossfades two preloaded vector images in the same grid cell; geometry stays fixed. Dark compact mode adapts menu, CTA, mobile dropdown and focus colors.
- Mobile navigation uses visibility/opacity/transform transitions. Hidden links must not receive pointer or keyboard focus. Escape closes and returns focus to the toggle; navigation selection closes; desktop resize resets mobile open state.
- Keep visible focus rings with sufficient contrast. Match hover and keyboard-focus behavior where appropriate. Controls must remain usable on touch without hover.
- Respect prefers-reduced-motion: disable nonessential transitions/spinners and smooth scroll. Status text must communicate loading without relying on animation.
- Form loading has explicit text, aria-busy and disabled submission controls. Keep values on failure, allow retry and show genuine success only after the server succeeds. Timeouts recover to a readable error. Never add simulated successful submissions.
- Verify at small mobile, tablet and desktop sizes; avoid overflow, clipped dropdowns and layout shifts. Test both header themes and reduced motion.

## Future pages and navigation

The landing remains one page with section anchors. Phase 2 now authorizes a separate /app with real loading/error boundaries. Do not add fake page loaders or delay navigation for animation. See docs/application-foundation.md.

When routes are introduced: use Next.js Link for internal navigation and preserve browser back/forward, URLs and focus behavior. Add route-level loading.tsx/Suspense only for genuine asynchronous work; skeletons should match destination layout dimensions. Add meaningful error/retry and empty states. Existing page content should remain usable during transitions; avoid blank full-screen overlays and artificial minimum loading delays. Route transitions, if justified, must respect reduced motion, avoid delaying content and be checked on slow/mobile networks. Auth and callback decisions still follow docs/domains.md.
