---
title: "Six Languages, One Bit-Exact Benchmark: Cleverlang, Strata, Goose, V and Osprey Against Rust"
subtitle: "We re-ran our Goose substrate benchmark with two new verified languages. On the benchmark's default seeds, every port matches the Rust crates bit for bit. Cleverlang, with its checks left on, runs at or below our Rust baseline on Linux."
slug: "six-languages-one-bit-exact-benchmark"
description: "A follow-up to the Goose Rust-port post. Aho-Corasick, aHash, FxHash and a B+ tree ported to Cleverlang and Strata, checked bit for bit against the Rust crates, and timed on a pinned Linux core and on macOS. The post also covers what the October 'faster than Rust' hash result really measured."
tags: ["cleverlang", "strata", "goose", "rust", "benchmarks", "verification", "aho-corasick", "programming-languages"]
author: "Dr Alexander Mikhalev"
date: "2026-12-04"
draft: false
---

**Correction, 26 December 2026:** this post first said that every port computes exactly what the Rust crates compute. That holds for the default seeds, which are the only ones we had run for Goose, V and Osprey. We have since run our Goose port of the B+ tree with one other seed. It stops with an index-out-of-bounds error where Rust's `BTreeMap` completes. We have not found the cause, which may be in our library or in the generated C. The timings below use the default seeds, where the outputs match, so they do not change.

In October we [ported three Rust substrates to Goose](/post/goose-substrate-packages-bitexact-rust-port/) and checked them against the real crates, on test corpora and the default seeds. The three were:

- `aho-corasick`;
- `ahash` and `rustc-hash`;
- `std::BTreeMap`.

This post re-runs that benchmark with six languages. Two of them are new verification-first languages: **Cleverlang** and **Strata**.

## The short version

**Correctness.** On the default seeds, every port in all six languages computes exactly what the Rust crates compute, on every timed run. Cleverlang and Strata also match on a second seed set. Our Goose B+ tree does not: see the correction above. V and Osprey were not run on other seeds.

**Cleverlang** is the stand-out.
- It is pure Cleverlang, with overflow and bounds checks left on.
- On a quiet, pinned Linux core it runs at 0.81x to 0.99x of our Rust baseline on every timed workload. The exception is building the Aho-Corasick automaton, at about 1.5x.
- Its proof reports say what each proof assumed.

**Strata** reproduces the outputs exactly. In 0.5.8 every function call is expensive, though, and the faithful hash port runs at about 85x Rust.

**Goose:** our October "faster than Rust" hash result was its **C tier**.
- Pure Goose hashes and scans at about 1.8x to 1.9x Rust.
- Its B+ tree is among the fastest maps here, at 0.73x to 0.88x.

**The platform moves the results.** Cleverlang's scan is 0.82x Rust on Linux with clang 18, and 1.3x to 1.4x on macOS with Apple clang 21.

## The benchmark

The workload is fixed and comes from a linear congruential generator, so every language builds the same data:

- **Aho-Corasick:** 500 patterns, scanned over a 1 MiB haystack ten times, with overlapping matches.
- **Hashing:** one million keys of 8 to 31 bytes, hashed with aHash (`RandomState::with_seeds(0,0,0,0)`) and with FxHash.
- **Ordered map:** 200,000 inserts, 200,000 lookups, 100,000 removals and a full ordered walk, on an `i64 → u64` map.

**Sinks.** Each implementation prints three output checksums:

- the hit count;
- a XOR of every hash;
- the tree's counts and a checksum.

The runner refuses to print timings unless all three equal Rust's. The oracle is the real crate, as in the October post.

**Ports**

- **V and Osprey** ports already existed.
- **Strata and Cleverlang** ports are new in this round. Each was written by a coding agent against the V port as the template, and took 16 to 17 minutes of agent time to reach a correct port.
- **A different-seed check.** To rule out a port that simply prints the expected outputs, I re-ran both new ports with seeds the agents never saw, against a seed-parametrised copy of the Rust reference. Both matched. I did not run this check on the Goose, V or Osprey ports at the time.

## Linux: the clean run

The host was an Intel i9-12900K running Ubuntu 24.04, with the CPU governor set to `performance`.

- **Pinning.** Every benchmark process was pinned to one 5.2 GHz performance core with `taskset`.
- **Order.** Each round runs every language once, in shuffled order.
- **Load gate.** A round waits while the one-minute load is above 4. The load stayed at 3.2 to 4.0, so no round was gated.

There were two sessions of 11 rounds. The table shows each median divided by Rust's median, as session 1 / session 2.

| | Goose, C tier | Goose, pure | V | Osprey | **Cleverlang** |
|---|---|---|---|---|---|
| AC build | 21.5 / 22.1 | 20.6 / 21.4 | 3.95 / 4.13 | 3.61 / 3.79 | **1.47 / 1.48** |
| AC scan | 1.83 / 1.82 (packed 0.94 / 0.93) | 1.88 / 1.90 | 0.94 / 0.93 | 4.03 / 4.31 | **0.82 / 0.81** |
| aHash | 0.83 / 0.78 | 1.89 / 1.84 | 3.19 / 3.07 | 5.35 / 5.23 | **0.82 / 0.82** |
| FxHash | 0.66 / 0.67 | 1.82 / 1.78 | 1.72 / 1.64 | 5.11 / 5.00 | **0.95 / 0.93** |
| Map insert | 0.75 / 0.72 | 0.73 / 0.73 | 1.87 / 1.83 | 1.70 / 1.65 | **0.93 / 0.92** |
| Map get | 0.89 / 0.88 | 0.88 / 0.88 | 1.39 / 1.38 | 2.36 / 2.37 | **0.88 / 0.88** |
| Map remove | 0.88 / 0.87 | 0.87 / 0.87 | 1.69 / 1.69 | 2.06 / 2.26 | **0.98 / 0.99** |
| Ordered walk | 0.28 / 0.28 | 0.28 / 0.28 | 0.79 / 0.79 | 0.80 / 1.05 | **0.19 / 0.21** |

The Rust medians were:

| Workload | Rust median |
|---|---|
| AC scan | 45.8 ms |
| aHash | 2.62 ms |
| FxHash | 2.46 ms |
| Map insert | 22.7 ms |
| Map get | 16.9 ms |
| Map remove | 8.67 ms |

The two sessions agree within 0.05x on almost every cell.

### What "below 1.0x" means here

**It means a port beat our Rust reference code. It does not mean the language beat Rust.** The Rust side calls the crates the way an application would:

- it collects matches into a new vector on each scan;
- it hashes each key through the `Hasher` API;
- it uses `std::collections::BTreeMap`.

The ports differ:

- they reuse one output buffer;
- they hash a contiguous batch;
- they implement their own B+ trees.

A Rust version written the same way would close some of those gaps. Adding one is the next step.

**What "C tier" means.** Goose's default benchmark calls package-native C for the AC scan and both hashes, through `extern fn`. Osprey's hash also calls small C helpers for byte loads and the 128-bit multiply. The **pure** rows are the language on its own.

## macOS: the same benchmark on a busy laptop

**Setup.** Apple M3 Pro, macOS, Apple clang 21. This was a working developer machine with a load average between 11 and 39. **Strata only ships for macOS on Apple silicon**, so its numbers come from here.

| Language | AC scan | Hashing | Ordered map |
|---|---|---|---|
| Cleverlang | 1.3x to 1.5x | 0.9x to 2.0x | 0.7x to 1.15x |
| Goose, pure | 1.7x | 2.0x to 2.5x | 0.75x to 0.85x |
| V | 1.5x | 2.4x to 3.2x | 1.5x to 2.3x |
| Osprey | 4.8x to 5.4x | 7.6x to 11x | 1.8x to 2.5x |
| **Strata 0.5.8** | 1.7x to 1.8x | **69x to 89x** (10x to 13x for a narrowed variant) | insert 7.4x to 7.6x; get 2.5x |

**How to read the macOS numbers.** Ratios near 1.0 switched sides between sessions here, so read this table as bands, not ranks.

**Strata's outlier.** The port's author profiled the faithful hash. Most of its time goes to two runtime bookkeeping calls made on every function call: `strata_enter` and `strata_leave`. Writing each hash as a single function made it about 9x faster.

## What the October post measured

The October optimisation table said aHash ran at **0.64x Rust ("faster than Rust")**, FxHash at 0.95x and the AC scan at 1.2x. Those numbers are real, but they came from the C tier.

- **The October post did say so.** It credits "package-native C for `__uint128_t` folded multiply and whole hot loops".
- **The table didn't.** It did not mark which rows were C.

On today's Linux run:

| | C tier | Pure Goose |
|---|---|---|
| aHash | 0.78x to 0.83x | 1.84x to 1.89x |
| FxHash | 0.66x | about 1.8x |

The method needs one repair. Six languages, two of them written in an afternoon, were all checked against the same default outputs. A single seed was not enough: it missed the fault in our Goose B+ tree. Every port should pass a second seed before we call it bit-exact.

## Cleverlang's proof reports

Cleverlang is a Lean 4-based systems language, at 0.1 beta, under the Apache-2.0 licence with the LLVM exception. You write a `law` next to a function. The compiler then either proves it, by bit-blasting with a certificate checked by Lean or by a Lean proof, or hands back the input that breaks it:

```text
$ clever prove average.clvr
proven (clever kernel)  average_between  [sha256:9d9b5024fa54…; bv]
```

**The part I care most about is assumptions.** I gave it a host function with a false contract: `ensures result >= 0` on an absolute-value function, which fails for the minimum `I64`. I then proved a law that rests on it. Cleverlang does not print a bare "proven":

```text
proven (assuming extern.host_abs.ensures_0)  magnitude.ensures.0  [...; axioms: Model.extern.host_abs.ensures_0]
```

Two other commands carry the same information:

- **`clever trust`** lists the contract under `assumed`, alongside everything else the build relies on: run-time checks kept, compiler passes that are tested but not proven, clang with its SHA-256, and the runtime.
- **`clever gate`** flags the axiom.

For comparison, Strata 0.5.8 reported a function proven from the same kind of false C contract as plain `proven`.

**For our verification work, the lesson is to write the trust base on the verdict line itself, not only in a separate document.**

## What I did not check

- **Cleverlang's own published benchmarks** (post-quantum crypto, TLS) were not reproduced.
- **Aho-Corasick hit positions** were compared by count, not position by position.
- **Hash keys shorter than 8 bytes** are never exercised by this workload.
- **The Rust baseline uses application-style APIs, not hand-tuned code.**

The next round will close those gaps and add a like-for-like Rust row.

**On lang-bench.dev:** [the results tables](https://lang-bench.dev/results/substrate/) from the raw session files, [a page for each language](https://lang-bench.dev/languages/) and [the corrections](https://lang-bench.dev/corrections/).
