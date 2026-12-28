---
title: "Subrosa Against mbx and Cargo: What Happens When a Rust Build Tool Skips Your Tests"
subtitle: "Subrosa is a new Rust build tool that remembers which tests passed and does not run them again. We timed it on ripgrep beside mbx and plain Cargo, then tried to make it report a pass for a test that fails."
slug: "subrosa-vs-mbx-vs-cargo"
description: "On ripgrep, Subrosa 0.3.0 cuts a repeat test run from 3.4 s to 0.2 s by reusing 1,384 of 1,388 passes. mbx is faster in a second worktree. Subrosa caught eight of nine planted failures. The ninth, a direct system call, is a limit that the project documents. Includes tested advice on writing Rust tests that a tool can safely reuse."
tags: ["rust", "learning-rust", "cargo", "build-tools", "testing", "caching", "subrosa", "mbx", "benchmarks", "ai-agents"]
author: "Dr Alexander Mikhalev"
date: "2026-12-28"
draft: false
---

If you run several coding agents, or just several Git worktrees, you build the same Rust code many times. Build caches fix the compile half of that problem. The tests still run every time.

[Subrosa](https://github.com/rebasedinc/subrosa) goes after the other half. It records what each test reads. If nothing in that record has changed, it reuses the old pass and does not run the test.

We wanted to know two things. How much time does that save? And can we trust a pass that did not happen?

## The short version

- **Repeat test runs are where Subrosa wins.** On ripgrep, a second `test` run took 0.2 s. Cargo took 3.4 s.
- **To build and test in a fresh worktree, mbx was faster.** It took 5.6 s, Subrosa 7.3 s and Cargo 16.1 s.
- **After an edit in a base crate, all three were close.**
- **We made Subrosa report a pass for a failing test, once in nine attempts.** The project documents that limit and ships a command that finds such cases.
- **Our choice:** mbx for everyday builds. Subrosa is worth a trial where slow tests dominate. Before a merge, run the tests for real.

## Three tools, three jobs

| | Cargo | mbx 2.6.1 | Subrosa 0.3.0 |
|---|---|---|---|
| What it is | the standard build tool | a build cache that works with Cargo | a build tool, package manager and test runner |
| Shares compiled code between worktrees | no | yes | yes |
| Skips tests that already passed | no | no | yes |
| Who plans the build | Cargo | Cargo | Subrosa |
| Licence | MIT or Apache-2.0 | MIT | Apache-2.0 |
| First public repository | part of Rust | August 2026 | December 2026 |

[mbx](https://github.com/jdx/mr-boxington), also called mr boxington, keeps Cargo in charge. It restores compiler output from a shared store when the inputs match.

Subrosa (the command is `sr`) replaces Cargo for the build. It can still read a normal Cargo workspace, so you can try it with no changes to your project files. Its authors say that everything is experimental in 0.x.

## What we measured

The workload is [ripgrep 16.0.0](https://github.com/BurntSushi/ripgrep/releases/tag/16.0.0), because anybody can repeat it. The command is `test --workspace --locked`, with four build jobs and Rust 1.97.1 on Linux x86-64.

We ran five rounds and changed the order of the tools each time. Every round used new worktrees and an empty store. All three tools reported 1,388 passing tests.

We timed the public mbx release, 2.6.1. For our own builds we run [our fork of mbx](https://github.com/terraphim/mr-boxington/releases/tag/v2.6.2), which adds limits on the size of its cache metadata. So we are mbx users, and you should read our choice with that in mind.

Median wall time in seconds, with the range in brackets:

| Step | Cargo | mbx | Subrosa |
|---|---|---|---|
| First build and test | **16.4** (15.4 to 29.4) | 27.2 (15.7 to 53.4) | 20.0 (18.0 to 37.2) |
| Same command again | 3.4 (3.2 to 6.1) | 4.5 (3.0 to 5.8) | **0.2** (0.2 to 0.4) |
| New worktree, same code | 16.1 (15.9 to 31.0) | **5.6** (3.6 to 7.2) | 7.3 (6.1 to 15.0) |
| After an edit in `grep-matcher` | 5.9 (4.1 to 8.4) | 6.3 (4.0 to 8.5) | 5.2 (4.3 to 9.8) |

CPU time matters more than wall time when many agents share a machine. Median CPU seconds for the same runs:

| Step | Cargo | mbx | Subrosa |
|---|---|---|---|
| First build and test | 59.1 | 79.4 | 74.9 |
| Same command again | 9.2 | 10.1 | **0.3** |
| New worktree, same code | 59.2 | **12.9** | 18.6 |
| After an edit | 15.7 | 15.0 | 16.7 |

**Read these numbers with care.** The machine was busy with other work, and its load average moved between about 11 and 57. That explains the wide ranges, and it hit some of mbx's first builds hardest. Only two gaps are far larger than that noise:

- the repeat run, where Subrosa is alone
- the new worktree, where both caches beat Cargo

We draw no conclusion from the first-build or edit rows. Subrosa's first build also includes downloading the crate sources, which the other two already had.

### Why the repeat run is so fast

Cargo has nothing to compile on a repeat run, except documentation tests. It still runs every test. Subrosa reused 1,384 of the 1,388 passes.

After the edit it reused 811 passes. It ran the other 577 again, because the edit changed something they depend on.

### Why the new worktree is not

In the new worktree, Subrosa reused compiled code but **none** of the passes. All 1,388 tests ran again. We did not trace the cause. In a separate check, even a test of a pure function ran again in a second directory, so the directory itself seems to count as an input.

So this row measures a build plus a full test run. A build alone may look very different. The Subrosa project [reports 0.109 s against 5.328 s for Cargo](https://github.com/rebasedinc/subrosa/blob/subrosa-v0.3.0/benchmarks/README.md) for building ripgrep in a second worktree on a Mac, from one run of each tool. We did not time a build alone.

A build and test in a new worktree is the case that matters most to us, because each of our agents works in its own worktree. It is also why a cache of compiled code is enough for most of our work.

## How a tool can know that a test would still pass

A test is a program. Its result depends on its code and on everything it reads. Subrosa loads a small library into each test process, using `LD_PRELOAD` on Linux. The library sits between the test and the C library, and notes:

- the files the test opened, and their contents
- the files it looked for and did not find
- the directories it listed
- the environment variables it could see
- the programs it started

Those notes become part of the key for the stored pass. The second item is the one people forget when they design a cache. A test that passes because `config.local` does not exist must run again on the day somebody creates it.

## Trying to fool it

We wrote nine small tests. Each one reads one input in one way. We ran them until Subrosa was reusing every pass, then changed the input so that the test had to fail. Cargo failed all nine, as it should.

| How the test reads its input | Did Subrosa notice the change? |
|---|---|
| `std::fs::read_to_string` | yes |
| a child process, `cat` | yes |
| a statically linked child process | yes |
| listing a directory | yes |
| checking that a file does not exist | yes |
| an environment variable | yes |
| opening a file with the `rustix` crate | yes |
| checking for a missing file with `rustix` | yes |
| **a `syscall` instruction in the test itself** | **no** |

Eight out of nine is a strong result. The statically linked child is hard, because it never loads the recording library. Subrosa watches such programs with a separate supervisor.

The ninth test reads its file with inline assembly:

```rust
std::arch::asm!(
    "syscall",
    inlateout("rax") n => r,
    in("rdi") a, in("rsi") b, in("rdx") c,
    lateout("rcx") _, lateout("r11") _,
    options(nostack),
);
```

This goes straight to the kernel, past the C library, so the recorder never sees it. We changed the file. Subrosa reported "passed (reused)" and exited with 0. Cargo reported a failure.

**This is a known limit, not a discovery.** The [0.3.0 support page](https://github.com/rebasedinc/subrosa/blob/subrosa-v0.3.0/docs/guides/reference/support.md) says that such a test "can be reused after that input changes". It also gives the remedy:

```sh
sr test --verify-reuse
```

This runs the reusable tests again and compares the results. It caught our false pass, named the test and exited with 1.

Few tests contain inline system calls. A dependency might, though. That is why a reused pass is a good hint while you work and poor evidence before a merge.

## Write tests that a tool can reuse

This part is useful even if you never install Subrosa, because the same habits make tests repeatable. We wrote eleven tests with common habits and checked which passes were reused.

| Habit in the test | Reused on the next run? |
|---|---|
| a pure function | yes |
| a `HashMap` | yes |
| `Instant::now()` and `elapsed()` | yes |
| `thread::sleep` | yes |
| starting a child process | yes |
| `env::current_dir()` | yes |
| `env!("CARGO_MANIFEST_DIR")` | yes |
| a temporary directory from the `tempfile` crate | yes |
| a temporary directory named by process ID and a counter | yes |
| a socket on `127.0.0.1` | sometimes |
| **a temporary directory named by `SystemTime::now()`** | **never** |

Before this test, we expected `HashMap`, `Instant` and `tempfile` to block reuse, because they use random seeds or the clock. We were wrong about all three.

The one to avoid looks harmless:

```rust
// The name depends on the wall clock, so no two runs are the same.
let nanos = SystemTime::now()
    .duration_since(UNIX_EPOCH)
    .unwrap()
    .as_nanos();
let dir = std::env::temp_dir().join(format!("test-{nanos}"));
```

We use this pattern in a private Rust workspace with 156 tests. Subrosa could reuse only 66 of them. In a scratch copy we replaced the clock with a process ID and a counter, and that number rose to 112.

The simple fix is the `tempfile` crate. It also removes the directory for you, even when the test panics:

```rust
let dir = tempfile::tempdir().unwrap();
std::fs::write(dir.path().join("input.txt"), "hello").unwrap();
```

## Which one should you use?

- **You use many worktrees or many agents:** start with mbx. It keeps Cargo, and it gave the best result for a new worktree.
- **You run the same slow tests again and again in one checkout:** try Subrosa. This is the case that nothing else here improves.
- **Your tests finish in a second or two:** neither tool can save you much test time. In our private workspace the whole suite runs in about one second, so skipping tests gained nothing.
- **You need evidence before a merge or a release:** run the tests for real, or use `--verify-reuse`.

You can try both without changing your project files. Like Cargo, both run the build scripts and tests of the project, so use a workspace that you trust.

```sh
# mbx
cargo install mbx --locked
mbx test --workspace --locked

# Subrosa: the installer puts sr in ~/.local/bin
curl -fsSL https://github.com/rebasedinc/subrosa/releases/latest/download/install.sh | sh
sr test --workspace --locked
sr test --workspace --locked                  # look for "reused from this machine"
sr test --workspace --locked --verify-reuse   # check the reused passes
```

Subrosa keeps its build output under `target/.subrosa/`.

## What we did not check

- **Only two workspaces, on one Linux machine.** We did not time macOS or Windows.
- **Only release 0.3.0.** Subrosa changes daily, and the recorder has changed a lot on its main branch since that release.
- **Team features.** Both tools can share results between machines. We tested neither.
- **The projects' own benchmarks.** We did not reproduce them.
- **Other caches.** sccache and kache are not in this comparison.

**On lang-bench.dev:** [every post in this series](https://lang-bench.dev/posts/), and our language benchmarks. The Subrosa measurements are only in this post.

An AI coding agent, Claude, ran these measurements and drafted this post.
