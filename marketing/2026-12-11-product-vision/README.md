# Product Vision / third social post

Regenerate from the repository root:

```sh
node marketing/2026-12-11-product-vision/render.cjs
```

Open `exports/index.html` to compare all five compositions. PNG and JPG exports plus editable SVGs are saved locally. The tracked renderer/content JSON, existing approved wordmark, original launch-series artwork and site fonts reproduce them; generated exports are ignored by Git. This is a new composition of the established visual system, not a website redesign or a new logo.

| Destination | Main export | Ratio | Why this choice |
| --- | --- | --- | --- |
| Instagram feed / Threads | instagram-feed.png, 1080 x 1350 | 4:5 | Portrait composition with readable text and a shared asset for both profiles. |
| Instagram native optional | instagram-feed-3x4.png, 1080 x 1440 | 3:4 | Additional taller version; preview its grid crop in the actual publishing app. |
| Instagram Story | instagram-story.png, 1080 x 1920 | 9:16 | Full-height vertical layout with room for a Link sticker. |
| Telegram channel | telegram.png, 1600 x 900 | 16:9 | Readable landscape channel image; this is our design choice, not a mandatory Telegram ratio. |
| X | x.png, 1200 x 675 | 16:9 | Landscape composition, short copy and clear hierarchy in the timeline. |

PNG preserves graphic/text clarity. JPG alternatives at the same dimensions are provided for upload tools that prefer JPEG. Each PNG is checked for dimensions, text escaping/bounds and size below 5 MB. File names identify their intended placement; do not stretch or reuse a Story crop as a feed post.

No single size is mandatory across all organic placements. Native app upload, feed/grid crop and API/ad specifications are different contexts. The optional 3:4 file is not a claim that every scheduling API accepts it. Story safe areas depend on the visible interface and sticker placement; inspect the final preview.

Sources checked December 11, 2026:

- [Instagram Help: image resolution](https://help.instagram.com/1631821640426723) (the page required login during this session).
- [Instagram format overview and linked Help guidance](https://www.overs.studio/guides/instagram-post-sizes).
- [Meta Story creative guide](https://www.facebook.com/business/ads-guide/update/image/instagram-story) (login-limited; ad guidance is not presented as an organic-post requirement).
- [X creative specifications](https://help.x.com/en/business-and-advertising/creative-ad-specifications) (supports landscape 16:9 and PNG/JPEG; distinguishes ad placements).
- [Telegram photo API](https://core.telegram.org/bots/api#sendphoto) (API constraints do not define one required organic channel composition).

Read `posts.md` for final platform-specific copy and the conditional December 11/12 publishing recommendation. Nothing has been published by the agent.
