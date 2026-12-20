---
slug: screencrabme
order: 2
name: Screencrab.me
pitch: A Chrome extension and web app that turns “it’s broken” into a bug report developers can act on.
description: Screencrab.me captures a screenshot or recording with the console errors and network requests behind it, then files an issue for every bug in the tracker your team already uses. Built by Verifesto Studios.
status: Live
platform: Chrome extension and web app
stack: [Vue 3, Django, Chrome extension, Cloudflare R2]
links:
  primary: { label: Visit screencrab.me, url: "https://screencrab.me" }
  site: { label: Chrome Web Store, url: "https://chromewebstore.google.com/detail/screencrabme/anlhbmdgajpkmiegbifmklkdamapgjcn" }
cover: { src: /portfolio/screencrabme/desktop.webp, alt: "The screencrab.me home page: Bug reports that explain themselves", kind: desktop }
screenshots:
  - { src: /portfolio/screencrabme/app-annotate.webp, alt: "Marking up a screenshot with an arrow and a numbered box, next to the form for the finding", kind: desktop }
  - { src: /portfolio/screencrabme/app-report.webp, alt: "A draft report in the web app, ready to publish to the project", kind: desktop }
  - { src: /portfolio/screencrabme/app-logs.webp, alt: "The console and network logs captured with a recording", kind: desktop }
  - { src: /portfolio/screencrabme/app-published.webp, alt: "A published report, with an issue filed for each finding", kind: desktop }
  - { src: /portfolio/screencrabme/app-toolbar.webp, alt: "The capture toolbar on the page being tested", kind: desktop }
  - { src: /portfolio/screencrabme/desktop.webp, alt: "The screencrab.me website", kind: desktop }
  - { src: /portfolio/screencrabme/phone.webp, alt: "The screencrab.me website on a phone", kind: phone }
highlights:
  - title: Bug reports that explain themselves
    text: >-
      Take a screenshot or record the tab, a window, the whole screen or just one area, with your voice if it helps. The console errors and network requests behind the bug come along on their own, so nobody has to ask “what did the console say?”
  - title: Mark it up in place
    text: >-
      Arrows, boxes and numbered steps point at the problem, and a blur tool hides anything private before it is shared. Each bug gets its severity, steps to reproduce and what should have happened.
  - title: Lands where developers already work
    text: >-
      When a report is published, every finding becomes an issue in one of eleven trackers, including GitHub, GitLab, Jira and Linear. The pull request being tested gets a comment listing them, and Slack or Microsoft Teams hears about it.
  - title: Private by default
    text: >-
      There are no public links: everyone who views a report signs in, and members see only the projects they've been added to. Screenshots and recordings stay in private storage and are handed out through short-lived links after a permission check.
  - title: Recordings that survive a crash
    text: >-
      A recording is saved in the browser piece by piece while it runs and uploaded once you stop, so a crashed tab or a dropped connection loses nothing.
shots:
  web: https://screencrab.me
  files:
    - { from: ~/Projects/screencrab.me/apps/extension/store/screenshots/2-annotate.png, to: app-annotate.webp, width: 1280 }
    - { from: ~/Projects/screencrab.me/apps/extension/store/screenshots/3-report.png, to: app-report.webp, width: 1280 }
    - { from: ~/Projects/screencrab.me/apps/extension/store/screenshots/5-logs.png, to: app-logs.webp, width: 1280 }
    - { from: ~/Projects/screencrab.me/apps/extension/store/screenshots/4-published.png, to: app-published.webp, width: 1280 }
    - { from: ~/Projects/screencrab.me/apps/extension/store/screenshots/1-toolbar.png, to: app-toolbar.webp, width: 1280 }
---

## Who it's for

When a tester or a client finds a bug, the report that reaches the developer is often a sentence and a blurry screenshot, and the useful part, what the browser was doing at the time, is gone. Screencrab.me is for QA testers, agencies and product teams who want every bug report to arrive with the evidence attached, in the tracker the developers already use.

## How it's built

Screencrab.me is three apps in one repository. The Chrome extension is built with WXT and Vue 3, the web app with Vue 3, Pinia and Vue Router, and the public site with Astro. They share one library of Vue components, so the annotation editor and the report viewer are the same everywhere. Everything is plain JavaScript, type-checked in the editor with JSDoc.

The backend is Django with Django REST framework, Postgres and Celery for background work, such as sending email and processing recordings with ffmpeg. Screenshots and recordings live in Cloudflare R2, which charges nothing to download video. The whole thing runs on one small server with Docker Compose, with Playwright tests that drive both the web app and the extension. Subscriptions are handled by Paddle.
