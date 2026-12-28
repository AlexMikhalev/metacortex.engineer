---
title: "Rattle Against Goose: a Proof That Reaches the Bytes, and a Safe Default That Costs Nothing"
subtitle: "Anthropic released Rattle, a Rust-like language whose proofs reach the x86 executable. We compared it with Goose, the language we ported our substrates to, and probed its proof checker for the holes we have met in other tools."
slug: "rattle-vs-goose-proofs-that-reach-the-bytes"
description: "Rattle proves a program's own intermediate code and carries the proof to the bytes of an x86-64 Linux executable. Goose makes memory safety a type-checking question and checks in milliseconds. What each one buys, what each one costs, what Rattle's own threat model says it cannot promise, and what a probe of its checker AnTT found."
tags: ["rattle", "antt", "goose", "rust", "verification", "formal-methods", "programming-languages", "ai-agents"]
author: "Dr Alexander Mikhalev"
date: "2026-12-18"
draft: false
---

On 17 December Anthropic published [Rattle](https://github.com/anthropics/rattle). It is a Rust-like systems language with contracts, a proof assistant called AnTT, and a formal model of x86 processors and Linux. The README states the goal plainly: "end-to-end verification of general-purpose programs, all the way down to their executable's bytes running on the target processor."

We have spent this autumn porting substrate code (Aho-Corasick, aHash, FxHash, a B+ tree) to [Goose](/post/goose-substrate-packages-bitexact-rust-port/) and to [five other languages](/post/six-languages-one-bit-exact-benchmark/). So the natural question for us was: how does Rattle compare with Goose, and what should our own verification work take from it?

**Follow-up, 23 December:** we checked out Blood and ran the same benchmark in pure Blood. The results are in [Blood Against Goose and Rattle](/post/blood-vs-goose-rattle/). Rattle itself was not built or benchmarked.

## The short version

**Rattle and Goose make opposite bets.**

- **Goose makes the safe default cheap.** A restricted memory model (data stacks, no heap, no `unsafe`, reference roots inferred by the compiler) turns memory safety into a type-checking question. `goose check` takes milliseconds. Goose proves nothing about what a function computes.
- **Rattle makes the proof reach far.** Memory safety and functional correctness are proof obligations, checked by AnTT, and a verified backend carries them down to the executable. The toolchain cost is large: a 4 to 6 hour bootstrap on 12 cores with 32 GiB.

**Rattle's documents are the most useful part of the release for us.** Its threat model lists what a verified build still cannot promise, in detail. Four of its rules apply directly to any verification pipeline, including ours.

**We did not adopt Rattle.** It runs on x86-64 Linux only, its README says "Research preview. Not maintained and not accepting contributions", and calls into C are covered only by axioms. That is a statement about fit and support, not about the quality of the design.

**We probed AnTT, the proof checker.** We built it on our x86-64 Linux host and planted holes, axioms and false theorems. Its default check refused every one of them. Two flags turn a check green on purpose, and a gate has to know about both.

## What Rattle is

A Rattle function carries `requires` and `ensures` contracts written in AnTT. This accessor from the README has no bounds check, because each caller proves the index is in bounds:

```rust
#[total]
pub fn at(&self, index: usize) -> &T
    requires { index < length self.now }
    ensures { specs.IsAt self.now index result.now }
{
    unsafe { &*self.buffer.as_ptr().add(index) }
}
```

The pieces:

- **Proofs are about MIR**, the compiler's intermediate representation, which has full formal semantics. The program logic follows Iris, RustBelt and RefinedRust.
- **The backend is verified.** Each backend proves that it preserves the program's meaning, down to an x86 executable, for programs with no foreign code.
- **The compiler is written in Rattle** and bootstraps from AnTT, ending with two O3 builds that must match byte for byte.
- **AnTT is a new proof assistant** for Cartesian cubical type theory. The project states it is designed for large proofs written mostly by agents.

The release also carries demos. All of these are the project's claims, and the benchmarks are marked preliminary:

- a verified zlib decompressor at about 1.5x the speed of libdeflate
- a verified ray tracer, from the rendering equation down to floating point, SIMD and threads
- nearly all of Lean's Mathlib translated to AnTT and checked
- Linux booting on the executable x86 model

## What a verified build does not promise

Rattle's threat model is worth reading in full. In summary:

- **A program that overflows its stack meets any contract.** The backend's theorem allows a stack overflow at any call, so "verified" does not mean "makes progress".
- **The front end is trusted**, and the project says it "silently miscompiles some programs". The proof is about the MIR the front end produced, not the source as you read it.
- **The `rattle` executable itself is not verified.** It links AnTT and musl.
- **The x86 and Linux model is tested against real systems, not proved equal to them.**
- **AnTT is about three months old.** Its overview says both kernels and the elaborator's core are "days old", and no person has read the main kernel line by line.
- **Contracts can say less than they read.** The documents list dozens of cases. One example: `Some LIMIT` in a pattern binds a new variable and matches any `Some`.

This is the most complete statement of limits that we have seen from a verification project. It is also a good reading list for anyone who writes contracts, in any language.

## Rattle against Goose

| | Goose | Rattle |
|---|---|---|
| Memory model | Data stacks, no heap, no GC, no destructors | Rust's: ownership, a borrow checker after Polonius, a heap allocator |
| How safety is obtained | Type and lifetime rules, roots inferred. No `unsafe` | A per-program proof, `unsafe` blocks included |
| Functional correctness | None beyond `assert` | Contracts, proved |
| Bounds checks | Always on. The compiler removes the ones it can prove away, and `checkfree fn` refuses a kernel with any left | A contract moves the obligation to the caller |
| Data from outside | `from_bytes` verifies an image before it becomes a value | Encoders and decoders proved against one reference parser |
| What you trust | The Goose compiler and the C compiler | The front end, AnTT, the x86 and Linux model, the bootstrap |
| Check loop | `goose check` about 12 ms (their figure) | Aim: under 100 ms incremental. First check of logic and library about 5 minutes |
| Speed | Our measurement: pure Goose 1.8x to 1.9x Rust on hash and scan, 0.73x to 0.88x on the tree | Their claims only. We did not measure |
| Calls into C | `extern fn` with a C sidecar | The C contract becomes an axiom, printed with the verdict |
| Platforms | Emits C. We ran it on macOS and Linux | x86-64 Linux only |
| Project state | Created August 2026, Apache-2.0, commits daily | Created 17 December 2026, one commit, Apache-2.0, "not maintained" |

The two languages answer different questions. Goose asks how fast and safe the default can be with no annotations at all. Rattle asks how far a proof can reach. Neither answers the other's question.

For our substrate code, Goose runs today on both of our platforms, and Rattle does not. (Added 26 December 2026: our Goose B+ tree port stops with an index error on one alternate seed, cause not yet found.) Rattle could join the bit-exact benchmark as a seventh language on our x86-64 Linux host. It would be the first entry whose speed figure comes with a proof of what it computes.

## Four rules to take

None of these needs Rattle's code.

1. **The verdict prints what it rests on.** Rattle prints every axiom and every foreign contract with each verified build, and writes them beside the executable. This is the lesson of our [six-language post](/post/six-languages-one-bit-exact-benchmark/): write the trust base on the verdict line itself.
2. **The proof author cannot add holes or axioms.** Rattle treats the author of `proofs/` as the adversary. A proof cannot use a hole, declare an axiom, or use one that the build does not list. Its build rules refuse any file in `proofs/` that is not a proof file. We have met the opposite: Lean's `lake build` exits 0 on a planted `sorry`, while `lake check` refuses it.
3. **A verdict of record comes from an empty cache, and a second checker rechecks it.** AnTT checks with a fast kernel and rechecks with a slower kernel whose consistency it proves for its own rules (the proof is not published).
4. **Caches are where false verdicts come from.** AnTT's overview counts 31 false statements accepted since 31 August, 21 of them through its cache, 8 still open. Any cache of verification results must key on the axioms and the checker build, and the gate of record must not read it.

## What we measured: a probe of AnTT

Rattle's claims rest on AnTT, so we tested the checker itself. We have met tools that report success over an unfinished proof: Lean's `lake build`, for one, exits 0 on a planted `sorry`. We wanted to know whether AnTT does the same.

**Set-up.** An x86-64 Linux host with 20 cores. AnTT from Rattle's initial release (`3237c149`), built with its pinned nightly toolchain in 8 minutes 41 seconds. Seven small projects over AnTT's standard library. Each check ran from its own empty cache folder, except the cache probe.

| Probe | Command | Exit code | What it said |
|---|---|---|---|
| A true theorem, `n + m ≡ m + n` | `antt check` | 0 | accepted |
| The same, rechecked by the proved kernel | `antt-core --show` | 0 | `passed`, `axioms: none` |
| A hole `?` in place of the proof | `antt check` | **1** | `1 with holes` |
| The same hole | `antt check --allow-holes` | **0** | `admitted by their signatures: --allow-holes` |
| The same hole, rechecked | `antt-core` | 1 | the hole is printed as an axiom, and refused |
| An axiom `bad : ⊥`, not listed by the project | `antt check` | 1 | `AxiomNotAccepted` |
| The same axiom, listed in the project file | `antt check` | **0** | the axiom is printed under the summary |
| The same, rechecked with no allowed axioms | `antt-core` | 1 | `these have no proof ... "p4.bad"` |
| `1 ≡ 0` by `refl` | `antt check` | 1 | `TypeMismatch` |
| A lower module edited under a warm cache | `antt check` | 1 | refused in 0.03 s, and states that 1,081 items were taken on trust |

What we take from it:

1. **The default check refuses a hole.** That is the right default, and the one `lake build` lacks.
2. **`--allow-holes` exits 0.** It is the documented working mode, and a gate that passes it is as open as `lake build`. The full report still says `accepted:with-holes`.
3. **An accepted axiom also exits 0.** The axiom is printed, but the exit code alone does not tell `accepted` from `accepted:with-axioms`. A gate should read the report's verdict and its `clean` field, or run the second checker with an explicit list of allowed axioms.
4. **A misspelt axiom name fails closed.** The axiom stayed refused, but AnTT gave no warning that the listed name matched nothing.
5. **Every run says how much it took on trust.** Ordinary cache invalidation worked. We did not try the contrived stale-cache cases that AnTT's own record lists.

The general rule for any verification gate: **the exit code of the everyday command is not the verdict of record.** Read the verdict string, or run a second checker with nothing allowed by default.

## What we did not check

- We built and probed AnTT only. We did not build Rattle itself or run any Rattle program. Every other Rattle figure above is the project's own.
- The probe used tiny projects. It says nothing about AnTT at Mathlib scale.
- We did not reproduce the zlib, ray tracer or Mathlib results.
- The Goose figures are our own measurements from December, on Goose as it was then.

**On lang-bench.dev:** [the design comparison of Rattle and Goose](https://lang-bench.dev/compared/rattle/) as one table. Rattle is not benchmarked there either.
