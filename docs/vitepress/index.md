---
# https://vitepress.dev/reference/default-theme-home-page
layout: home

hero:
  name: "touchgrass"
  text: "A lightweight desktop app that helps you notice when it is time to stop working."
  tagline: Your workday has an end.
  actions:
    - theme: brand
      text: Get Started
      link: /getting-started
    - theme: alt
      text: Architecture
      link: /architecture

features:
  - title: Small desktop timer
    details: Shows a compact countdown during the workday and switches to overtime after the planned end time.
  - title: Config-driven behavior
    details: Runtime behavior such as duration, timer appearance, and end-of-day signals comes from touchgrass.toml.
  - title: Clear architecture
    details: Workday logic stays separate from views and platform-specific Tauri integration.
---
