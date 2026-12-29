# ADR 0006: Served from GitHub Pages

Status: accepted, 2026-12-29: Matt asked for it. Goes live when the repository is public and Pages is turned on.

## Decision

The game is served from GitHub Pages at `https://matts52.github.io/bikearoundtheworld/`, from a branch, `gh-pages`, that holds only the built game. `npm run deploy` checks, builds, looks for missing files and replaces that branch. Someone runs it by hand, on a computer that has the city packs.

## Why

- It is free, it needs no other account, and the game is only files: it asks no server to do anything.
- The site is about 80 MB in 1,400 files. Pages allows 1 GB, and GitHub refuses single files over 100 MiB. Ours are far below.
- **Not built on GitHub.** The packs are not in git. Building them there would download about 2.8 GB from public sources each time.
- **One commit, replaced each time.** Otherwise the repository would grow by up to 80 MB with every release. The commit's message names the commit of `main` it was built from, which is how to go back: check that one out, rebuild the packs and deploy.

## What it costs

- Pages has a soft limit of 100 GB a month. A first ride downloads 26 to 34 MB before compression, so that is about 3,000 first rides.
- Pages has browsers keep files for ten minutes, and that cannot be changed. So a second visit later asks for every file again, and [CHORE-21](../chores/chore-21-choose-a-host.md)'s goal, a second visit that downloads nothing, **cannot be met by headers here**. It needs a service worker or another host.
- For up to ten minutes after a release a browser may hold old and new files together. Packs have no hash in their names, so a change of pack format can break a start until the page is loaded again.
- All project sites of one account share one origin, and so one browser storage. The game's saves stay under the key `bike-game`, its first name, so that nobody loses them.

## Measured, and not

Measured: a build served from a folder on this computer starts a ride in all four cities, with no file missing. Not measured: Pages itself, on a real network. Do that with the first release.

## Look again

When a month nears 100 GB, or when the second visit matters. Cloudflare Pages is the first to try: its headers can be set.
