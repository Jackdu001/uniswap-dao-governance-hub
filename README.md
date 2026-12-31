<h3 align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="assets/logo-dark.svg">
    <img src="assets/logo-light.svg" alt="Uniswap DAO Governance Hub" width="420">
  </picture><br><br>
  Know what the Uniswap DAO is voting on, before you vote
</h3>

<p align="center">
  <a href="#status"><img src="https://img.shields.io/badge/Status-new%20look%20in%20progress-C08A16" alt="Status: new look in progress"></a>
  <a href="https://snapshot.box/#/s:uniswapgovernance.eth"><img src="https://img.shields.io/badge/Snapshot-test%20votes-C08A16" alt="Snapshot: test votes"></a>
  <a href="https://cactushq.xyz/gov/uniswap"><img src="https://img.shields.io/badge/Cactus-real%20votes-2F66B3" alt="Cactus: real votes"></a>
  <a href="https://gov.uniswap.org"><img src="https://img.shields.io/badge/Forum-gov.uniswap.org-D6156C" alt="Forum: gov.uniswap.org"></a>
  <a href="https://github.com/Uniswap/URCs"><img src="https://img.shields.io/badge/URCs-official%20copies-4D9440?logo=github&logoColor=white" alt="URCs: official copies on GitHub"></a>
</p>

People who hold **UNI**, Uniswap's token, vote on how Uniswap is run. The proposals are spread
over several sites and written for insiders. This hub brings them together in one app,
explains each one in plain words, and sends an alert when there is something to vote on.

It only reads and explains. It never asks for a wallet, and it never votes for you.

<p align="center">
  <img src="assets/app.jpg" width="100%" alt="Three screens of the app side by side on a phone: a proposal's explainer with a diagram of how fees turn into burned UNI, the Learn page on Unichain, and the Learn page on how a version 1 pool works.">
</p>

This is a personal project. It is not made by, approved by or connected to Uniswap Labs, the
Uniswap Foundation or the Uniswap DAO.

- [How it works](#how-it-works)
- [What it shows](#what-it-shows)
- [Who it is for](#who-it-is-for)
- [Where the information comes from](#where-the-information-comes-from)
- [Status](#status)

## How it works

A proposal moves through five steps, and the hub follows it from start to finish:

1. **Idea.** Someone posts it on the Uniswap forum, and people respond.
2. **Test vote.** A vote on Snapshot shows how much support it has. It changes nothing by
   itself, and some proposals skip it.
3. **Real vote.** The binding vote takes place on-chain, which means on the blockchain itself.
4. **Waiting period.** A proposal that passes is held for a set time, called a timelock, before
   anything changes.
5. **Carried out.** The change is executed and takes effect.

A proposal that fails the real vote stops there.

<p align="center">
  <picture>
    <source media="(max-width: 640px)" srcset="assets/pipeline-phone.svg">
    <img src="assets/pipeline.svg" width="100%" alt="The path of a proposal. One, an idea is posted on the forum. Two, a test vote on Snapshot, which some proposals skip. Three, the binding vote on-chain. Four, a waiting period. Five, the change is carried out. Alongside it, the hub reads forum posts quietly, explains each vote and sends alerts when it is posted, open, closing soon and decided, explains the wait, and sends an alert when the change is executed.">
  </picture>
</p>

## What it shows

| Screen | What is on it |
|---|---|
| **Home** | Open votes, what the DAO's treasury holds, how much UNI has been burned, and who has the most voting power |
| **Proposals** | The original text, a plain explainer, the votes, and the main arguments on each side |
| **Forum** | The newest posts and Uniswap Requests for Comment (URCs), with the background needed to follow them |
| **Learn Uniswap** | Liquidity pools, versions 1 to 4, hooks and Unichain, explained from zero |

## Who it is for

Anyone who wants to follow or vote on Uniswap proposals without already being an expert. Every
technical word opens its own short explanation when you tap it.

## Where the information comes from

- [Snapshot](https://snapshot.box/#/s:uniswapgovernance.eth): test votes
- [Cactus](https://cactushq.xyz/gov/uniswap): on-chain votes, treasury, delegates and UNI burns
- [Uniswap forum](https://gov.uniswap.org): ideas and discussion
- [Uniswap/URCs](https://github.com/Uniswap/URCs): the official text and status of each URC

## Status

The app runs, and its look is being redesigned. It checks Snapshot, Cactus and the forum twice a day, at 10:17 AM and
8:17 PM New York time.

The app itself is private, so there is no public link to it. This repository holds all of its code.
To look around with made-up numbers, run `node app/build.mjs`, start any local web server in this
folder and open `app/dev/index.html`. [PROGRESS.md](PROGRESS.md) lists what was built and tested.
