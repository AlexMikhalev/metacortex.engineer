---
title: "Blood Against Goose and Rattle: a Rust-Speed Port with Runtime Contracts and No Proofs"
subtitle: "Anomaly published Blood on 12 December and Anthropic published Rattle on 17 December. We checked out Blood, ported our bit-exact substrate benchmark to pure Blood, and measured it on a pinned Linux core beside Goose. Rattle stays a design comparison: it has no release binary, and its README sets a 4 to 6 hour Bazel bootstrap."
slug: "blood-vs-goose-rattle"
description: "A pure Blood port of the Aho-Corasick, aHash, FxHash and B+ tree benchmark matches the Rust sinks bit for bit and runs at 0.21x to 1.11x of our Rust reference across eight workloads on a pinned x86-64 Linux core. Goose builds the same automaton 21x slower. Rattle, Anthropic's proved Rust-like language, was not benchmarked; its own documents list what a verified build still does not promise."
tags: ["blood", "goose", "rattle", "rust", "benchmarks", "programming-languages", "aho-corasick", "ahash", "b-tree", "formal-methods", "ai-agents"]
author: "Dr Alexander Mikhalev"
date: "2026-12-23"
draft: false
---

On 12 December [anomalyco](https://github.com/anomalyco/blood) published **Blood**, a systems programming language with compile-time ownership, typed effects and a self-hosting compiler. On 17 December Anthropic published [Rattle](/post/rattle-vs-goose-proofs-that-reach-the-bytes/), a Rust-like language whose contracts are turned into proofs that reach the x86 executable. We already port our substrate benchmark (Aho-Corasick, aHash, FxHash, a B+ tree) to [Goose](/post/goose-substrate-packages-bitexact-rust-port/) and [five other languages](/post/six-languages-one-bit-exact-benchmark/). So we checked out Blood at its current HEAD, installed release 0.0.20, ported the benchmark to pure Blood, and timed it against Rust and Goose on the same pinned core.

## The short version

- **Blood is fast in our benchmark.** A pure Blood port matches the Rust sinks bit for bit, on the default seeds and on two alternate seed sets, and sits at **0.21x to 1.11x of our Rust reference** across the eight timed workloads. It is the second port, after Cleverlang, to hold every cell at or below 1.11x of Rust, and it is faster than our Rust reference on seven of the eight.
- **Blood against Goose.** Blood builds the Aho-Corasick automaton about 20x faster than Goose (0.45 ms against 9.0 ms), scans the haystack about twice as fast (38.0 ms against 79.2 ms) and walks the ordered map about 1.4x faster. Goose is faster at FxHash, insert and remove, and ties on get.
- **Blood proves nothing.** Its `requires` and `ensures` contracts are checked while the program runs. Its security policy says they are not proofs. Testing leans on services, property tests and a finite-model checking library. The ownership checker has known gaps, and the project says not to use Blood in production.
- **Rattle was not benchmarked.** It has no release binary and its README describes a 4 to 6 hour Bazel bootstrap. Our comparison with Rattle is on design, from its documents and the AnTT probe in our [previous post](/post/rattle-vs-goose-proofs-that-reach-the-bytes/).

## What Blood is

Facts at checkout `ec95781` (23 December 2026, 16:06 UTC), release `v0.0.20` (published 23 December, 16:02 UTC):

- The repository was created on 12 December 2026, is MIT licensed and had 6,215 stars and 168 forks when we looked.
- It holds 5,924 `.blood` files (3.88 million lines) and 68 `.c` files (68,000 lines).
- The compiler is self-hosting: written in Blood, with native host bindings.
- It compiles to native code and WebAssembly.
- Prebuilt toolchains install with one script on macOS 15+ (Apple Silicon) and Linux x86-64 or arm64. Windows support is experimental. Our compiler reports `blood 0.0.20 (#46d1449e)` on Linux and `#9858feae` on macOS.

The design choices that matter in our benchmark:

- **Memory safety by ownership, without lifetime parameters.** A place is a local or a path into one; the checker works out where each view came from. There is no garbage collector and no hidden reference counting. Unsafe operations need `std.Unsafe`, which only `std`, the compiler and local packages declaring `ffi` may use.
- **Typed services.** Functions list what they need, such as `needs { std.sys.Clock }`, and the compiler resolves those calls at compile time. A test can replace the clock, the file system or the network.
- **Contracts are runtime checks.** The security policy lists `requires` and `ensures` under "what Blood does and doesn't protect": "checked while the program runs. They are not proofs."
- **Testing tools.** Property-based tests with shrinking, and model checking of a finite model through the `verify` library. Neither is a proof about the program.
- **Batteries included.** The repository ships libraries for native UI, SQL, HTTP, SQLite, compression and more.

The README's own warning is worth keeping in view: **"Blood is early pre-alpha and will change a lot, with no backward compatibility before 1.0. The ownership checker has known gaps. The cryptography and TLS are unaudited. Do not use them in production."**

## The benchmark and the port

The workload is the same as in the [six-language post](/post/six-languages-one-bit-exact-benchmark/):

- **Aho-Corasick:** 500 patterns, 4 to 15 letters, scanned over a 1 MiB haystack ten times, overlapping matches.
- **Hashing:** one million keys of 8 to 31 bytes, hashed with aHash 0.8.12 (`RandomState::with_seeds(0,0,0,0)`) and with FxHash from rustc-hash 2.1.3.
- **Ordered map:** 200,000 inserts, 200,000 lookups, 100,000 removals and an ordered walk, on an `i64 -> u64` map.

Each implementation prints checksums. The harness refuses a session on any sink mismatch against Rust.

**How the port was made.** The Blood port was written by a Devin subagent (SWE-2.1, running locally) from the Rust reference and our Cleverlang port. A second Devin subagent then audited a copy of the port read-only.

- **957 lines** across six `.blood` files, standard library only. No `extern`, no FFI, no linked C objects, no `std.Unsafe`.
- A byte-class **Aho-Corasick DFA** with failure links and inherited outputs, reporting overlapping matches in end-position order.
- **aHash 0.8.12** through the folded-multiply path our Rust reference build uses, and **FxHasher** with the rotate-left-by-26 finish.
- A **B+ tree**, fanout 64, doubly linked leaves, insert with overwrite, get, remove with borrow and merge rebalance, and an ordered leaf walk.
- Optional `WORD_SEED_MUL`, `AC_HAY_SEED`, `BT_SEED` and `RM_ITERS` read from the environment, as in the seed-parametrised Rust reference.

The finish gate on the Linux host: `blood check` ok, `blood test` 6 of 6 passed, `blood lint` 0 findings, `blood build --release` built the entry into a 164 KB binary.

### Bit-exact check

The three stable sink lines were compared with the Rust reference for each seed set:

| Seed set | `ac_hits` | `hash_sink` (aHash : FxHash) | `bt_sink` (hit : removed : sum) |
|---|---|---|---|
| Default | 841350 | 11301470468987156445 : 564254278625338495 | 44189 : 20760 : 1993056232726732516 |
| A (`12345`, `99`, `42`, `70000`) | 841920 | 10051075873315552006 : 300594504347704601 | 44383 : 14626 : 13089318882954355711 |
| B (`99991`, `4242`, `987654321`, `50000`) | 843700 | 16841788470046538033 : 11850651856068733779 | 43876 : 10797 : 10978404095042816444 |

Every cell equals the Rust reference. Every round of both timing sessions also checked the default sinks: no mismatches. The auditor ran a fourth seed set with no oracle and got exit 0 with plausible values.

**Where the port differs from `bench.rs`, without changing a sink:**

- The port reuses one match buffer across the ten timed scans and clears it; Rust collects a fresh `Vec<Match>` on each scan. The first timed scan grows the buffer and later scans reuse its allocation.
- The ordered map is our own B+ tree, not `std::collections::BTreeMap`.
- Keys live in one flat byte buffer with a length table, not one `Vec` per key.
- There is no untimed warm-up scan, matching the Rust reference.
- aHash reproduces the folded-multiply path that the reference build of ahash 0.8.12 takes; on this Rust build the crate does not take an AES path.

## Results

**Setup.** An Intel i9-12900K running Ubuntu 24.04, kernel 6.8, CPU governor `performance`. Every process is pinned to one core (CPU 10) with `taskset`. Each round runs every language once, in shuffled order. The one-minute load stayed between 1.0 and 1.4 in session 1 and 1.4 and 1.6 in session 2, below the gate of 4. There were two sessions: 31 rounds and 11 rounds.

The table shows each language's median divided by Rust's median, session 1 / session 2. The Rust medians are in milliseconds.

| Workload | Rust median (ms) | **Blood** | Goose, C tier | Goose, pure |
|---|---|---|---|---|
| AC build | 0.42 | **1.09 / 1.11** | 21.73 / 22.69 | 21.46 / 22.28 |
| AC scan | 46.19 | **0.82 / 0.82** | 1.71 / 1.72 | 1.78 / 1.79 |
| aHash | 2.70 | **0.74 / 0.75** | 0.81 / 0.81 | 1.84 / 1.85 |
| FxHash | 2.53 | **0.86 / 0.85** | 0.66 / 0.65 | 1.77 / 1.73 |
| Map insert | 22.66 | **0.79 / 0.81** | 0.74 / 0.74 | 0.74 / 0.73 |
| Map get | 16.49 | **0.89 / 0.90** | 0.90 / 0.90 | 0.89 / 0.89 |
| Map remove | 8.40 | **0.98 / 0.99** | 0.90 / 0.88 | 0.89 / 0.88 |
| Ordered walk | 0.43 | **0.21 / 0.21** | 0.30 / 0.30 | 0.30 / 0.30 |

The two sessions agree within 0.02x of Rust on almost every cell.

**Reading the numbers.** A ratio below 1.0 means the port ran faster than our Rust reference code, not that the language beat Rust. The Rust side calls the crates the way an application would: it collects matches into a new vector on each scan, hashes each key through the `Hasher` API and uses `std::collections::BTreeMap`. The Blood side is one tuned programme with a reused match buffer and its own B+ tree.

With that in mind:

- **Blood is quick everywhere.** Its slowest cells against Rust are the automaton build (1.09x, 0.45 ms) and map removal (0.98x). Its scan is 0.82x of the Rust crate's iterator and 2.1x faster than Goose's scan.
- **Blood beats Goose where algorithms differ most.** Automaton build 0.45 ms against 9.06 ms; scan 38.0 ms against 79.2 ms; ordered walk 0.09 ms against 0.13 ms. Goose's packed scan, which counts hits without materialising matches, is 42.8 ms (0.93x Rust); Blood still scans faster while building match triples.
- **Goose is faster at FxHash (0.66x against 0.86x), insert (0.74x against 0.79x) and remove (0.90x against 0.98x).** Blood takes aHash (0.74x against 0.81x) and ties on get.
- **Goose's C tier only moves hashing.** Its pure numbers are 1.8x on the hashes and identical for the tree and automaton, as in December's six-language run.

## Three languages, three questions

Rattle's documents and our AnTT probe from 18 December are the source for its column. Nothing in the Rattle column was benchmarked here.

| | Goose | Blood | Rattle |
|---|---|---|---|
| Question | how fast can the safe default be, with no annotations | can a full systems language be fast with ownership, effects and no lifetime syntax | can a proof reach the bytes of the executable |
| Memory model | data stacks, no heap, no GC, no destructors, no unsafe | compile-time ownership with views and holders, no GC, no lifetime parameters, `std.Unsafe` gated | Rust's ownership, borrow checker after Polonius, a heap allocator |
| How safety is obtained | type and lifetime rules, roots inferred by the compiler | ownership checks in the compiler; the project lists known gaps | a per-program proof over MIR, `unsafe` blocks included |
| Functional correctness | none beyond `assert` | tests, property tests and finite-model checking; `requires` and `ensures` checked at runtime, not proofs | contracts proved by AnTT |
| Backend | emits C | native code and WebAssembly; release binary 164 KB here | verified backend to an x86-64 Linux executable |
| Check loop | `goose check` about 12 ms (their figure) | incremental `blood check` and `blood test`; their figure 0.2 s on their own 3.6M lines | aim under 100 ms incremental; first check about 5 minutes |
| What you trust | Goose compiler and the C compiler | the compiler, runtime, std, LLVM and any native code; the ownership checker is early | the front end, AnTT, the x86 and Linux model, the bootstrap |
| Platforms | emits C; we ran it on macOS and Linux | macOS 15+ on Apple Silicon, Linux x86-64 and arm64; Windows experimental | x86-64 Linux only |
| Project state | created August 2026, Apache-2.0, commits daily | created 12 December 2026, MIT, v0.0.20, pre-alpha, no back compatibility before 1.0 | created 17 December 2026, Apache-2.0, "Research preview. Not maintained and not accepting contributions." |
| Measured here | 0.66x to 21.7x of Rust across these eight cells | 0.21x to 1.11x of Rust | not built, not benchmarked |

Blood and Goose both make memory safety a type-checking question, but they answer it differently: Goose removes the heap and most of the language to make the safe default cheap; Blood keeps a full systems language and moves the proof of ownership onto the compiler, without making the programmer write lifetimes. Neither proves what a function computes. Rattle asks whether the function meets its contract for every input, and pays for that with a proof assistant, a verified backend and a toolchain measured in hours.

## What we take

- **Blood's service typing is the closest thing here to a trust base in a signature.** `needs { std.sys.Clock }` says on the function what it depends on, the compiler resolves it at compile time, and a test can replace that service. It is a useful design for any harness. It does not say the function is correct.
- **Contracts checked at runtime are tests, not proofs.** Blood's policy says this itself. The distinction from Rattle is worth keeping straight when a language uses the same words, `requires` and `ensures`.
- **Do not adopt Blood for production yet.** The project says it is early pre-alpha, has no backward compatibility before 1.0, has known ownership gaps, and ships unaudited cryptography and TLS. Those are the project's own words.
- **For our substrate work**, Blood joins Cleverlang as a fast measured port to watch. Goose runs today on both our platforms, but our B+ tree port has an open fault (see "Alternate seeds" below). Rattle stays a design comparison until someone pays for the bootstrap.

## What we did not check

- **Blood's own claims.** We did not reproduce its 0.2 s incremental check on 3.6 million lines, its WebAssembly size figure (25% to 27% smaller than Rust after gzip), or any of its published benchmarks.
- **Most of the standard library and packages.** UI, SQL, HTTP, compression, structured concurrency, property-based tests and the `verify` model checker were not exercised. Our port uses only bytes, vectors, strings, the clock, environment variables and stdio.
- **One host, one compiler build, one setting.** Linux x86-64 only for the timings, Blood 0.0.20 build `46d1449e`, `blood build --release`. The port also ran bit-exact on macOS arm64, unmeasured.
- **Rattle.** Not built and not benchmarked. It has no release binary, and its documented Bazel bootstrap takes 4 to 6 hours on 12 cores with 32 GiB. The AnTT probe results are the ones from our 18 December post.
- **Match positions.** Aho-Corasick is compared by the hit-count sink and a port unit test for overlap order, not position by position against Rust.
- **Alternate seeds.** Two sets against the Rust reference, plus one auditor-chosen set without an oracle. The port reads its seeds from the environment for more. **Added 26 December 2026:** the Goose port was timed and checked on the default seeds only. We have since run its B+ tree with one other seed, and it stops with an index-out-of-bounds error, cause not yet found. The Goose timings above are for the default seeds, where its outputs match Rust.

**On lang-bench.dev:** [the current Blood verdicts and results](https://lang-bench.dev/languages/blood/), from the raw session files.
