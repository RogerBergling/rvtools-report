# RVTools Report

**Turn an RVTools export into a customer-ready vSphere report — entirely in the browser.**

RVTools Report is a local-first reporting studio for VMware environments. Import an
RVTools `.xlsx` export, select what belongs in the report, add cluster/host notes,
screenshots and Veeam jobs, then export a polished Word document, PDF or print view
plus editable draw.io diagrams.

[![CI](https://github.com/RogerBergling/rvtools-report/actions/workflows/ci.yml/badge.svg)](https://github.com/RogerBergling/rvtools-report/actions/workflows/ci.yml)
[![CodeQL](https://github.com/RogerBergling/rvtools-report/actions/workflows/codeql.yml/badge.svg)](https://github.com/RogerBergling/rvtools-report/actions/workflows/codeql.yml)
[![GHCR](https://img.shields.io/badge/ghcr.io-rvtools--report-2496ed?logo=docker&logoColor=white)](https://github.com/RogerBergling/rvtools-report/pkgs/container/rvtools-report)
[![Local first](https://img.shields.io/badge/local--first-no%20telemetry-2dd4bf)](https://github.com/RogerBergling/rvtools-report)

<img src="docs/rvtools-report-icon.svg" alt="RVTools Report icon" width="96" height="96">

## Screenshots

Synthetic demo environment; no customer data is shown.

| Report setup | Veeam jobs and coverage |
| --- | --- |
| ![Report setup with cover details, document control and local-first notice](docs/screenshots/setup.png) | ![Veeam coverage, job documentation and generated replication topology](docs/screenshots/veeam.png) |

| Preview and export | Editable topology diagrams |
| --- | --- |
| ![Customer report preview with export actions and readiness checks](docs/screenshots/preview.png) | ![Environment, storage, network and Veeam diagrams rendered in the report](docs/screenshots/diagrams.png) |

## What it does

- **Imports RVTools 4.x exports locally.** No workbook, note or screenshot is uploaded.
  SheetJS is vendored and pinned; the workbook is parsed in the tab with size and row
  limits.
- **Builds a sectioned customer report.** Cover, document control, executive summary,
  environment, datacenters, clusters, hosts, storage, networking, VM inventory, snapshots,
  VMware Tools, health findings, Veeam, runbooks/scripts, licensing, diagrams and appendix.
  Every section can be switched off.
- **Lets you choose the data.** Filter by datacenter, cluster, power state, replica or
  template, exclude VM-name patterns, select VM table columns, hide IPs or serial numbers,
  and choose whether host detail pages are written.
- **Customer-safe report content.** Reports omit tooling/methodology/generated-by text,
  license keys and internal import notes. Switching the report language to Swedish also
  translates the shipped default title, subtitle, classification and document-control
  values while preserving any custom customer text.
- **Adds human context at every level.** Rich notes, recommendations, custom
  configuration fields and screenshots for every datacenter, cluster and host, plus
  section-level observations. The dedicated **Datacenters** report section rolls up
  clusters, hosts, VMs, vCPU, utilisation and storage capacity per site and embeds the
  datacenter notes and screenshots. Everything flows into the matching report section.
- **Runbooks and scripts.** A dedicated **Runbooks** step provides large code editors for
  long PowerShell, Bash, HAProxy, YAML, JSON, INI/CFG or plain-text blocks. Titles,
  descriptions and ordering are editable, blocks can be excluded, and the report renders
  them as full-width code blocks with preserved formatting and clean line wrapping in
  HTML, print/PDF and Word. The same block format can hold an HAProxy configuration until
  a dedicated HAProxy parser module is added.
- **Documents Veeam manually.** RVTools does not export Veeam configuration, so the app
  provides a first-class job editor for **replication** and **backup copy** jobs. Multiple
  jobs can be documented with source/destination sites, folders, clusters, datastores or
  repositories, schedule, retention, RPO, last result and restore verification. A visual
  **folder/tag replication map** lets you drag source folders or VM tags onto destination
  folders to create jobs, or select a source and click “Map here”. Source folders can be
  added manually when a folder exists in vCenter but is missing from RVTools (for example
  a replicated-VM folder), and VM tags can be added manually when the export does not
  include them. Coverage is calculated against
  the filtered VM inventory; replica target VMs (`*_replica`) and templates are excluded
  from the coverage denominator.
- **Accepts screenshots with notes.** Attach PNG, JPEG or WebP evidence to a section,
  cluster, host or Veeam job, then add a caption and a note that appears under the image
  in the report. Images are resized, re-encoded (removing EXIF metadata) and stored in the
  browser. They are embedded in Word and PDF and included in config archives.
- **Produces four deliverables.**
  - **Print / Save as PDF** from a dedicated print stylesheet with A4 pagination, page
    numbers and repeated table headers.
  - **Direct PDF** generated in the browser with searchable text, a table of contents and
    embedded diagrams/screenshots.
  - **Word `.docx`** with cover, heading-based table of contents, page numbers, tables and
    images.
  - **draw.io diagrams** as editable `.drawio` files plus SVG previews in a ZIP.
- **Builds diagrams from RVTools data.** Environment topology, storage map, network map
  and Veeam replication topology. The `.drawio` XML is uncompressed and editable in
  diagrams.net or the draw.io desktop app.
- **Resumes where you left off.** The workspace auto-saves to IndexedDB. Export a
  `.rvtconfig` archive to move to another browser/device; import it to restore the parsed
  inventory, settings, notes, screenshots and Veeam jobs.
- **Ships in English and Swedish.** The report language is selectable and translates
  the interface, generated headings, tables, summaries, diagrams, Word/PDF export labels
  and archive readme files. The Swedish default report title is **vSphere Documentation**.
  A dark "control room" UI and a light theme are both available; the report itself is
  always clean and print-friendly.

## Quick start

Requirements: **Node.js 24+** and npm.

```bash
npm ci --ignore-scripts
npm run dev
```

Open <http://127.0.0.1:5173>, choose **Load synthetic demo** to explore every screen, or
import an RVTools `.xlsx` export.

Production build:

```bash
npm run build
npm run preview
```

The build is a static SPA in `dist/`; no server or database is required.

## Docker and GHCR

The container is a static nginx image, published to
`ghcr.io/rogerbergling/rvtools-report` by the GitHub Actions workflow.

```bash
cp .env.example .env
docker compose pull
docker compose up -d
```

Open <http://127.0.0.1:8080>. To build the image from the checked-out source instead:

```bash
docker compose up -d --build
```

Or with Docker directly:

```bash
docker build -t rvtools-report .
docker run --rm -p 127.0.0.1:8080:8080 \
  --read-only \
  --tmpfs /tmp:rw,size=16m,mode=1777 \
  --tmpfs /var/cache/nginx:rw,size=32m,mode=1777 \
  --tmpfs /var/run:rw,size=1m,mode=1777 \
  --cap-drop ALL \
  --security-opt no-new-privileges \
  rvtools-report
```

The image listens on **8080** as the unprivileged nginx user, serves a restrictive CSP
and security headers, and supports a read-only root filesystem. The compose file binds to
loopback by default; publish it through a TLS reverse proxy such as Caddy, Traefik or nginx
rather than exposing the container directly. HSTS is set for HTTPS deployments.

### Environment variables

The app itself has no runtime secrets. These values only control the compose deployment.

| Variable | Default | Purpose |
| --- | --- | --- |
| `RVT_REPORT_IMAGE` | `ghcr.io/rogerbergling/rvtools-report:latest` | Container image to run |
| `APP_BIND_ADDRESS` | `127.0.0.1` | Host interface to bind |
| `APP_PORT` | `8080` | Host port |

Copy `.env.example` to `.env`; `.env` is ignored by Git. Do not commit customer exports,
generated reports or config archives.

## Report workflow

1. **Import** the RVTools `.xlsx` export.
2. **Report setup** — cover details, language, sections, scope filters, VM columns,
   narrative, logo, accent colour and diagrams.
3. **Infrastructure** — add technical notes, configuration details and screenshots to
   datacenters, clusters and hosts; add section-level observations.
4. **Runbooks** — paste long commands, scripts and configuration blocks (PowerShell,
   Bash, HAProxy, YAML, JSON, INI/CFG). They render as full-width code in the report.
5. **Veeam** — document replication and backup copy jobs, their schedules, RPO, retention,
   last result and restore verification.
6. **Preview & export** — review the rendered report and export PDF, Word, print or
   diagrams. Export a config archive before switching devices.

### RVTools data used

| Sheet | Used for |
| --- | --- |
| `vInfo` | VM inventory, power state, guest OS, vCPU, memory, capacity, IP, annotations, tags if present |
| `vHost` | Host hardware, ESXi, utilisation, DNS/NTP, certificate expiry |
| `vCluster` | HA, DRS, admission control and cluster capacity |
| `vDatastore` | Capacity, provisioning, free space and host mapping |
| `vNetwork` | VM adapters, networks and IP addresses |
| `vSnapshot` | Snapshot chains, size and age per VM |
| `vTools` | VMware Tools state and upgrade status |
| `vHealth` | Findings, classified into critical/warning/informational |
| `vLicense` | Entitlement names, usage and expiry — **keys are discarded** |
| `vHBA`, `vNIC`, `vSwitch`, `vPort`, `vSC_VMK`, `vRP` | Networking and connectivity appendix |

Missing optional sheets degrade gracefully with import warnings. The parser is validated
against RVTools 4.7.1.4 exports; other 4.x versions are supported but may omit columns.

## Config archives

**Export config** downloads a `.rvtconfig` ZIP containing:

- normalised RVTools inventory (no license keys),
- report settings, narrative and section toggles,
- cluster/host notes and custom fields,
- Veeam jobs and coverage inputs,
- screenshots as WebP/PNG images,
- a manifest and a `README.txt` warning.

The archive is **not encrypted**. It can contain internal hostnames, IP addresses,
topology and screenshots. Store and transfer it accordingly. The app never sends it
anywhere.

## Security and privacy

- **100% browser-side.** There is no backend, no analytics, no telemetry and no `fetch`
  to a remote service. Parsing, image processing and document generation run in the tab.
  The app also works on plain HTTP origins where `crypto.randomUUID()` is unavailable;
  IDs fall back to a `crypto.getRandomValues()` implementation.
- **Local storage.** Workspace state and images live in IndexedDB. The selected theme is
  stored in `localStorage`. Clearing browser storage or using a private window can remove
  the workspace; export a config archive for durable backups.
- **Sensitive data handling.** RVTools license keys and host assigned-license values are
  discarded at import. License keys are never written to reports or exports. Host serials
  and IP addresses can be hidden. VM annotations are excluded unless explicitly enabled.
- **Untrusted input hardening.** XLSX and config archives have uncompressed-size, entry and
  row limits. Image types are limited to PNG/JPEG/WebP and re-encoded. React renders all
  imported strings as text; there is no `innerHTML`. draw.io XML and SVG labels are
  escaped.
- **Deployment hardening.** The container runs as uid 101 with a read-only root filesystem,
  no added capabilities, `no-new-privileges`, a health check and a restrictive Content
  Security Policy. Security headers include CSP, `nosniff`, `DENY` framing,
  `no-referrer`, Permissions Policy, COOP/CORP and HSTS.
- **Supply chain.** GitHub Actions are pinned to commit SHAs. CI runs
  `npm audit --omit=dev`, type checks, lint, unit tests, a production build and a read-only
  container smoke test. CodeQL runs on pushes, pull requests and a weekly schedule.
  The published image includes SBOM and provenance attestations.
- **Dependency note.** SheetJS 0.20.3 is vendored under `src/vendor/sheetjs` (Apache-2.0)
  instead of using the vulnerable `xlsx` npm release. See
  [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).

## Validation

```bash
npm run check       # typecheck + lint + unit tests + production build
npm run test:e2e    # Playwright smoke test of the demo → preview → PDF flow
npm run icons       # copy the SVG icon to docs and re-render PNG sizes
npm run screenshots # capture the README screenshots (dev server must be running)
```

`npm run check` has been run with 0 production dependency vulnerabilities. The container
smoke test runs in GitHub Actions because Docker is not required for local development.

## Project structure

```text
src/
  components/        UI primitives, header, screenshot/media uploads
  demo/              synthetic demo environment
  diagrams/          diagram models, SVG renderer and draw.io XML writer
  domain/            types, defaults, scope filters and metrics
  export/            PDF, Word and draw.io bundle exporters
  hooks/             local image object-URL loading
  import/            RVTools XLSX normaliser
  lib/               formatting, i18n, IndexedDB, validation, config archives
  pages/             Import, Report setup, Infrastructure, Runbooks, Veeam, Preview
  report/            report document builder, preview and print styling
  store/             Zustand workspace and UI stores, autosave
  vendor/sheetjs/    vendored SheetJS Community Edition 0.20.3 + license
deploy/              nginx configuration
public/              icon, manifest, theme bootstrap
tests/               parser, report, config, draw.io and E2E tests
docs/                screenshots and SVG/PNG icon
```

## Limitations

- RVTools is a point-in-time inventory export, not a live monitoring system. The report
  does not replace vRealize Operations, Veeam ONE or VMware Skyline.
- Veeam configuration is intentionally manual because RVTools does not export it.
- Folder-based Veeam matching depends on VM folder values in the export. Where RVTools
  leaves those blank, the app falls back to `vPartition` folders; otherwise select VMs
  explicitly, use name patterns, or create tags in the Veeam page.
- VM tags are read from RVTools when present. This export format does not include tags, so
  tags can be added manually and are saved in the workspace/config archive.
- Coverage excludes replica target VMs (names containing `_replica`) and templates.
- Direct PDF generation and Word TOC fields depend on the browser/Word updating fields;
  the print view uses Chromium's paged-media support.
- The config archive is not encrypted. Export it only to trusted storage.
- No project-wide license has been declared yet; third-party components keep their own
  licenses.

## Third-party notices

React, docx, pdfmake, JSZip, Zod, Zustand, Vite, Vitest and Playwright are used under their
respective MIT licenses. SheetJS Community Edition 0.20.3 is vendored under Apache-2.0; its
license text is included at `src/vendor/sheetjs/LICENSE`. See
[THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).
