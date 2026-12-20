# Mandatory next-release branding sync — 20 Dec 2026

Owner approved exact master: [06_logo.png](https://drive.google.com/file/d/1CjdeACXoltDDP6shkTIQdPUcY4uoipTi/view), SHA-256 `4ce80646ae6319d03cb9ffcd84cc96c97d81c18307334f72df7586049d26b7d2`. Do not choose by filename or modification date. The gold snake ring has a multicoloured DNA strand woven into it and the central helix, with **MJB ADHD** wording. [Current Brand Assets](https://drive.google.com/drive/folders/19UGAV3y5TQEM4AqohZd8VDu7sqb6k7p1) is the canonical asset folder.

**Status: staged, not live.** Required in next website update. Use [draft PR #12](https://github.com/mattbayliss99-eng/mjb-adhd/pull/12) / asset-only commit `95086d57d0bdb65e7b3747e1ac7e4a8cbb02ca77` on the release candidate. If a newer offline/other branch is the real release source, apply this commit's assets at its corresponding paths, not an older codebase. Do not reset or merge unrelated old code.

Replaced paths: `public/assets/mjb-emblem.jpg`, `public/media/mjb-emblem.jpg`, `public/assets/icon-512.jpg`, `public/assets/icon-192.jpg`, `public/assets/apple-touch-icon.png`, `public/__grok/icon-180.png`, `public/assets/og-share.jpg`, `public/og.jpg`, `public/favicon.svg`, `public/favicon.ico`, `public/assets/mjb-title-banner.webp`. The tiny emblem/favicon versions are cropped from the approved master for legibility; full wordmark preserved on share cards and full-size icons. The title banner is a new layout using the approved art, not a change to the master.

Release gate: verify desktop/mobile header, favicon, PWA/touch icons, title banner where used, sharing previews (including LinkedIn), image dimensions and alt text. Check all generated/static copies use the same source, including any older site/ tree if it remains a release input. Preserve existing layout, accessibility, routes and scientific content. Verify actual deployment URL and revision; update link preview caches where supported.

Do not deploy until the normal release approval.
