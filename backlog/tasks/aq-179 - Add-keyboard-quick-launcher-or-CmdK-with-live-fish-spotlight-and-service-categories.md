---
id: AQ-179
title: >-
  Add keyboard quick-launcher (/ or Cmd+K) with live fish spotlight and service
  categories
status: Done
assignee:
  - '@Sol'
created_date: '2026-12-26 16:36'
updated_date: '2026-12-27 03:13'
labels:
  - ui
  - ux
  - accessibility
dependencies: []
documentation:
  - docs/requirements.md
  - docs/accessibility-audit.md
priority: medium
type: feature
ordinal: 20000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
As a daily homelab homepage grows beyond a handful of links, keyboard users benefit from jumping directly to a service without visually hunting for a moving fish or opening the modal by mouse. Adding a keyboard-first quick launcher inside the existing Services modal and optional lightweight categories accelerates daily navigation while keeping the main tank completely uncluttered.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 Pressing `/` or `Cmd+K`/`Ctrl+K` (outside dialogs and text inputs) opens the Services modal focused directly in the search field, with `ArrowUp`/`ArrowDown` selection and `Enter` opening the highlighted linked service or focusing an unlinked display fish.
- [x] #2 Highlighting a service row via keyboard or pointer gently emphasizes its corresponding fish label in the tank (when visible and not occluded) so users can visually connect services to their fish.
- [x] #3 Support an optional short `category` tag per service editable in Settings and preserved across shared config persistence and JSON import/export, with compact filter pills in the Services modal that hide when unused.
- [x] #4 Verify keyboard shortcuts, focus restoration, ARIA semantics, and responsive layout via automated tests and live checks at `1440x900` and `402x874`.
<!-- AC:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Implemented keyboard quick-launcher (/ and Cmd+K/Ctrl+K) opening the Services modal focused in search with combobox/listbox semantics, ArrowUp/ArrowDown selection, Enter launch/focus, Esc focus restoration, live tank fish label spotlight (data-spotlight), and optional persisted per-service category tags with compact filter pills that hide when unused. Verified with typecheck, full Vitest suite (134/134 test files, 1,443/1,443 tests), production build, and live Chrome WebGPU Max at 1440x900 and 402x874.
<!-- SECTION:FINAL_SUMMARY:END -->
