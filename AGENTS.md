# Contributor and agent instructions

Every page of the site must have a Markdown version and a link to it in `llms.txt`.
`bun run build` in `astro-site/` generates them (`scripts/llms_md.py`), and CI checks
them on pull requests and before every deployment. Do not exclude content pages.
The build needs `python3` on PATH as well as the JavaScript toolchain.
