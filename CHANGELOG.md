# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [0.1.0] - 2026-04-27

Initial public release.

### Added
- Zero-dependency vanilla JS horizontal slider/carousel.
- Native browser scroll with optional enhanced scrollbar (drag support, `ResizeObserver`-driven).
- Auto-hide nav buttons when content does not overflow.
- Public API: `scroll()`, `add()`, `remove()`, `enable()`, `disable()`, `destroy()`, `handleError()`.
- Static API: `Kaysa.autoInit()`, `Kaysa.getInstance()`, `Kaysa.help()`.
- HTML `data-kaysa-*` attribute configuration with type coercion.
- Centralized `handleError()` with `onError` consumer callback.
- Configurable `scrollSpeed`, `gap`, `prevButtonContent`, `nextButtonContent`.
- Dark mode via `.dark-mode` class on `<body>`.
- ESM bundle with TypeScript definitions and standalone CSS/SCSS.
