# Forge article review
## Recording Context
2027-01-02. Issue 13. Branch task/13-forge-blood-tags at 4e63b7a2eb4df4bfb8149f979c9c8dcaece5ec80.
Use Python 3 with Playwright and Chromium, Bun and FFmpeg. Run from the evidence branch.

    (cd astro-site && bun install --frozen-lockfile && bun run build) && python3 docs/designs/forge-tags/record.py astro-site/dist

## Storyboard
1/4 Open the existing Terraphim Agents Forge preview.
2/4 Check the Blood, BloodLang and programming language tags.
3/4 Check the link to Kit Langton’s website.
4/4 Check that Anomaly links to the Blood repository.

## Coverage Shown
- The original preview includes all seven tags.
- The attribution links point to the two expected URLs.

## Scope Boundary
The recording shows local HTML and link targets. It does not test remote sites or production deployment.

## Verification
FFprobe confirmed H.264, yuv420p, 1280 by 900 pixels at 25 frames per second, 60.08 seconds and 865319 bytes.
