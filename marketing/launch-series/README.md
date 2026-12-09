# Actmodo launch series and reusable creative kit

Open **index.html** locally for the visual gallery. No social account has been edited and nothing has been published.

## Deliverables

Three launch posts, each in four formats (**12 ready-to-review PNGs**):

1. Introduction — It's time to ACT. / Introducing Actmodo.
2. Brand Manifesto — Activate. Create. Transform.
3. Product Vision — one connected workspace and six explicitly planned capabilities.

| Export              | Size        | Use                                                         |
| ------------------- | ----------- | ----------------------------------------------------------- |
| x.png               | 1200 x 675  | X landscape post                                            |
| telegram.png        | 1600 x 900  | Telegram channel image                                      |
| instagram-feed.png  | 1080 x 1350 | Instagram 4:5 feed                                          |
| instagram-story.png | 1080 x 1920 | Instagram story, critical text within vertical safe margins |

exports/ contains final campaign PNGs, source/ contains corresponding editable SVGs. These are deliberate aspect-ratio compositions, not a single image blindly cropped for all platforms. The gallery links each SVG/PNG. Product Vision is labeled as planned/in development; it makes no claims that AI modules are live.

Six reusable rubric templates, each in four formats (**24 editable SVGs + 24 PNG previews**): Product Updates, Feature Announcements, Development Progress, Coming Soon, Early Access and Educational Content. templates/ holds the editable files; template-previews/ visibly says TEMPLATE — REPLACE COPY BEFORE PUBLISHING. Replace all example copy and confirm actual availability before use.

## Edit and regenerate

1. Edit text in content.json. Each post has headline lines, secondary copy, rubric, optional module labels and a suggested English caption. Templates are in the templates array. Keep headline lines short and check all formats when changing copy.
2. Edit composition/color/typography in render.cjs or edit individual source SVGs in a vector editor. Logo paths are the exact current repository wordmark, not generated approximations. Typography is Space Grotesk + Inter, matching the site. All text remains real SVG text and can be edited. Some vector editors require the corresponding font family installed for text editing; embedded font data renders in the supplied PNGs/browser previews.
3. From the repository root run `npm run marketing:render`. Requires installed npm dependencies and Playwright Chromium (`npx playwright install chromium`). This rewrites the generated source/exports/template previews/manifest/gallery, so save manual SVG changes as a new version or update the generator first.
4. The script rejects text outside the canvas and verifies exact PNG dimensions. Review image/text overlap, small-screen readability and platform crop manually after every material change.

art/ retains three original generated illustrations. They were created with the built-in image_gen tool, not the API/CLI; full prompts are in prompts.md. Exact logo and type are composited in the editable SVG system. fonts/ retains local font subsets and their SIL Open Font License files. No extra font/network fetch is needed to regenerate.

## Publishing state

Owner reports official X and Telegram channel created; Instagram setup is ongoing. No account URLs/handles were supplied: none were guessed. Captions avoid domain migration assumptions and ask followers to use the current official profile/website link. Do not publish a fake launch date, public registration link or unimplemented feature claim. No cross-posting or account changes are authorized by this asset request.
