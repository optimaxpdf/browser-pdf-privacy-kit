# Contributing

Contributions focused on deterministic, privacy-respecting client-side PDF primitives are welcome.

## Development Workflow

1. Fork the repository and branch from `main`.
2. Install dependencies with `npm install`.
3. Run `npm run check` before opening a pull request. This executes TypeScript strict typechecking, library compilation to `dist/`, Node unit tests, and `examples/node-smoke.mjs`.

## Guidelines

* Keep dependencies minimal and browser or offline compatible with no telemetry or network calls in `src/`.
* Add unit tests in `test/privacy-kit.test.ts` for every new inspection check, option, or bug fix.
* Document limitations honestly rather than overstating privacy guarantees.
* Disclose any commercial affiliation clearly in pull request descriptions.
