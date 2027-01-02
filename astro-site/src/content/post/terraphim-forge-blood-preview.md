---
title: "Terraphim Agents Forge adds Blood support to Gitea"
subtitle: "Try the public preview with a Blood repository, a working CI workflow and a Robot API for AI agents."
slug: "terraphim-forge-blood-preview"
description: "Explore a Blood repository on Terraphim Agents Forge. See syntax highlighting, inspect the CI runs and check how three jobs fit on two runners."
tags: ["blood", "bloodlang", "programming-languages", "gitea", "terraphim", "ci", "ai-agents"]
author: "Dr Alexander Mikhalev"
date: "2027-01-02"
draft: false
---

We have opened the [public preview of Terraphim Agents Forge](https://demo.terraphim-forge.com/), our GitHub alternative built on Gitea. Forge recognises Blood at repository level and highlights `.blood` files. AI agents can use the [Robot API](https://terraphim-forge.com/) to triage issues and claim work.

Thanks to [Kit Langton](https://kitlangton.com/) and the team at [Anomaly](https://github.com/anomalyco/blood) for building the Blood programming language.

## Can three jobs finish in 37 seconds?

Open [main.blood](https://demo.terraphim-forge.com/samples/blood-language-example/src/branch/main/main.blood#L50). Line 50 gives the program three jobs in order.

| Job | Duration |
| --- | ---: |
| Check | 12 seconds |
| Test | 30 seconds |
| Build | 25 seconds |

One runner takes 67 seconds. With two runners, check and test start together. After 12 seconds, the first runner starts the build. It finishes at 37 seconds, seven seconds after the test.

Those times come from the sample inputs. To see what the CI system actually ran, open [Actions](https://demo.terraphim-forge.com/samples/blood-language-example/actions). On each push, the [workflow](https://demo.terraphim-forge.com/samples/blood-language-example/src/branch/main/.gitea/workflows/blood.yml) calls a [script](https://demo.terraphim-forge.com/samples/blood-language-example/src/branch/main/ci/blood.sh) that runs `blood check`, `blood test` and `blood run`. The script checks both answers.

## Try it

[Watch the 16-second preview](https://mastodon.social/@alexmikhalev/117889704548773123) or use the [public login in the announcement comments](https://github.com/orgs/terraphim/discussions/37#discussioncomment-21001164).

Access is HTTPS only. Everyone shares the demo, which resets daily at 04:00 UTC. Use sample data and keep private code and credentials out of it. Each managed customer gets their own Firecracker VM.
