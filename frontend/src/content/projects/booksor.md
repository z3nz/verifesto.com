---
slug: booksor
draft: true
order: 3
name: Booksor
pitch: A free, fast Bible website with full-text search, in 16 translations and 14 languages.
description: Booksor is a free Bible website that finds any verse from a few remembered words, reads aloud, works offline and has no ads, accounts or tracking. Built by Verifesto Studios.
status: Live
platform: Website
stack: [Astro, Svelte, TypeScript, Cloudflare]
links:
  primary: { label: Visit booksor.com, url: "https://booksor.com" }
cover: { src: /portfolio/booksor/phone-search.webp, alt: "Booksor on a phone: typing “love is patient” finds 1 Corinthians 13:4 as you type", kind: phone }
screenshots:
  - { src: /portfolio/booksor/phone-search.webp, alt: "Searching for “love is patient” shows 1 Corinthians 13:4 as you type", kind: phone }
  - { src: /portfolio/booksor/phone-chapter.webp, alt: "John 3 on a phone, in a clean serif reading layout", kind: phone }
  - { src: /portfolio/booksor/phone.webp, alt: "The Booksor home page on a phone, with search and the verse of the day", kind: phone }
  - { src: /portfolio/booksor/phone-help.webp, alt: "The “What are you going through?” page, listing situations to find verses for", kind: phone }
  - { src: /portfolio/booksor/phone-es.webp, alt: "The Spanish home page", kind: phone }
  - { src: /portfolio/booksor/desktop-chapter.webp, alt: "John 3 on a desktop browser", kind: desktop }
  - { src: /portfolio/booksor/desktop-search.webp, alt: "Search results as you type, on a desktop browser", kind: desktop }
  - { src: /portfolio/booksor/desktop.webp, alt: "The Booksor home page on a desktop browser", kind: desktop }
highlights:
  - title: Finds the verse you half remember
    text: >-
      Type a reference the way people really write it, like “jn 3:16” or “1 cor 13:4-7”, or just a few words you remember. Search runs right in the browser, so results appear as you type, and a quote in any translation's wording finds the verse.
  - title: Sixteen translations, fourteen languages
    text: >-
      From English and Spanish to Arabic, Chinese and Hindi, each with menus, book names and search that understand its language. Arabic reads right to left, and Chinese search works without spaces between words. Scripture is never machine-translated: every text is a real, published translation.
  - title: Help for what you're going through
    text: >-
      A “What are you going through?” search leads to chosen verses for 39 situations, from grief to anxiety, with crisis resources for the most sensitive ones.
  - title: Study without signing up
    text: >-
      Tap any verse for related passages from 343,000 cross-references, or turn on study mode to see them beside the text. Bookmarks, highlights and notes are saved on your device, with no account.
  - title: Listen, or read offline
    text: >-
      Read-aloud carries on into the next chapter, and for the Berean Standard Bible it plays a real narrator that keeps going with the phone locked. Install it like an app and download a whole translation, search included, to read with no signal.
shots:
  web:
    - { url: "https://booksor.com", name: "" }
    - { url: "https://booksor.com/bsb/john/3", name: chapter }
    - { url: "https://booksor.com/help", name: help }
    - { url: "https://booksor.com/es", name: es }
    - { url: "https://booksor.com/bsb/john/3", name: search, fill: { selector: "input[placeholder^='Search']", text: "love is patient" } }
---

## Who it's for

Many Bible websites are slow, full of ads or keep asking you to install an app. Booksor is for anyone who wants to read, search and share the Bible quickly, on any phone and in their own language, without signing up or being tracked.

## How it's built

Every chapter in every translation is its own static page, about 19,000 in all, built ahead of time with Astro from a SQLite database of the texts. The interactive pieces, such as search, the reader settings and the read-aloud player, are small Svelte components, all in TypeScript. Pages change without a full reload, so read-aloud keeps playing as you move between chapters.

Search runs in a Web Worker in the browser, so there is no search server and no cost per search. The site is hosted on Cloudflare's free tier. Its limit of 20,000 files per site is handled by giving each language its own small Worker, and the narration is served from Cloudflare R2. Tests check search quality, the reference parser and every language, and a failing test stops the deploy.
