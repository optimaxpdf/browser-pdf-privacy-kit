# Benchmarks & Memory Sizing Guidance

Client-side PDF processing executes inside JavaScript heap memory. Exact throughput depends on CPU, browser engine, and whether a PDF contains high-resolution raster scans, so benchmark on target hardware before shipping to production.

## Practical Sizing Tiers

| Input PDF Size | Typical Behavior | Recommended Pattern |
| :--- | :--- | :--- |
| `< 5 MB` | Sub-second inspect, scrub, merge, or split on desktop and modern mobile | Direct call or Web Worker |
| `5 to 50 MB` | Noticeable main-thread pause if run synchronously in UI context | Run inside a dedicated Web Worker with transferable `ArrayBuffer` objects |
| `50+ MB` | Peak memory can reach 2.5x to 4x input size during rebuild or merge | Enforce device-appropriate limits and test low-RAM mobile browsers |

## Local Verification

After building (`npm run build`), run the Node smoke script:

```bash
npm run smoke
```
