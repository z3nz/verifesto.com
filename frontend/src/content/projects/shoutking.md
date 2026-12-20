---
slug: shoutking
order: 1
name: ShoutKing
pitch: An iPhone app that listens as you pray the Rosary aloud and follows you word by word.
description: ShoutKing listens as you pray the Rosary aloud, lights up each word as you say it and moves bead by bead on its own. Free, private and on-device. Built by Verifesto Studios.
status: On the App Store
platform: iPhone app
stack: [React Native, Expo, Swift, SQLite]
links:
  primary: { label: View on the App Store, url: "https://apps.apple.com/app/id6845706469" }
  site: { label: shoutking.com, url: "https://shoutking.com" }
cover: { src: /portfolio/shoutking/app-prayer.webp, alt: "ShoutKing during a Rosary decade: the Our Father, with the words already prayed shown in green", kind: phone }
screenshots:
  - { src: /portfolio/shoutking/app-prayer.webp, alt: "Words light up in green as you pray the Our Father, with the bead indicator above", kind: phone }
  - { src: /portfolio/shoutking/app-home.webp, alt: "Home screen with today's saint, the Joyful Mysteries and a Pray the Rosary button", kind: phone }
  - { src: /portfolio/shoutking/app-ways.webp, alt: "The three ways to pray: Read Along, Echo and Recite from Memory", kind: phone }
  - { src: /portfolio/shoutking/app-library.webp, alt: "The prayer library", kind: phone }
  - { src: /portfolio/shoutking/app-dark.webp, alt: "ShoutKing in dark mode", kind: phone }
  - { src: /portfolio/shoutking/desktop.webp, alt: "The shoutking.com website", kind: desktop }
highlights:
  - title: It follows every word you say
    text: >-
      Speech recognition runs on the iPhone and streams what it hears as you speak. A matching engine lines that up with the prayer text and lights each word green, keeping pace with how people really pray: fast or slow, even when the words run together.
  - title: Tuned for prayer, not dictation
    text: >-
      On first use the app trains a small language model on its own prayers, in every wording it offers, so the recognizer expects "now and at the hour of our death" rather than whatever a dictation app would guess.
  - title: Bead by bead, hands-free
    text: >-
      Today's mysteries are picked for you, and the app moves to the next bead when you finish each prayer, so your hands can stay on your beads.
  - title: Three ways to pray
    text: >-
      Read along as the words light up, echo each phrase after the app speaks it, or recite from memory and get a gentle grade with a word-by-word review.
  - title: Private by design
    text: >-
      Your voice never leaves the phone. No accounts, ads or analytics; prayer history is off unless you turn it on, and then it stays on the device.
shots:
  web: https://shoutking.com
  files:
    - { from: ~/Projects/shoutking/store/screenshots/iphone-6.9/02-prayer.png, to: app-prayer.webp }
    - { from: ~/Projects/shoutking/store/screenshots/iphone-6.9/01-home.png, to: app-home.webp }
    - { from: ~/Projects/shoutking/store/screenshots/iphone-6.9/03-ways-to-pray.png, to: app-ways.webp }
    - { from: ~/Projects/shoutking/store/screenshots/iphone-6.9/05-library.png, to: app-library.webp }
    - { from: ~/Projects/shoutking/store/screenshots/iphone-6.9/07-dark.png, to: app-dark.webp }
---

## Who it's for

Learning the Rosary means holding a lot of words in your head while your hands are busy with the beads. Most prayer apps either play audio at you or make you tap to move on. ShoutKing is for Catholics and Christians who want to pray out loud and have the app keep up with them.

## How it's built

ShoutKing is a React Native app for iPhone, with its own Swift module for on-device speech recognition and a matching engine tuned on real prayer sessions. Everything runs on the phone; there is no server.
