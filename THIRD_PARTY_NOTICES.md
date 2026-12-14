# Third-party notices

RVTools Report is built with open-source software. The project itself does not
currently declare a repository-wide license; the components below remain under
their own licenses.

## Runtime dependencies

| Component | Version | License | Usage |
| --- | --- | --- | --- |
| SheetJS Community Edition | 0.20.3 | Apache-2.0 | Vendored XLSX parser in `src/vendor/sheetjs` |
| React / React DOM | 19.2.9 | MIT | UI |
| docx | 9.16.2 | MIT | Word export |
| pdfmake | 0.2.20 | MIT | Direct PDF export |
| JSZip | 3.10.2 | MIT | Config archives and diagram bundles |
| Zod | 4.6.7 | MIT | Config/import validation |
| Zustand | 5.1.0 | MIT | Workspace and UI state |

## Development dependencies

Vite, TypeScript, Vitest, Playwright, ESLint, typescript-eslint,
`@resvg/resvg-js` and related tooling are used under their respective
MIT/Apache-2.0 licenses.

## Vendored SheetJS license

The full Apache-2.0 text for the vendored SheetJS build is included at:

`src/vendor/sheetjs/LICENSE`

SheetJS is copyright SheetJS LLC. The vendored file is the upstream
`xlsx.mjs` from the 0.20.3 Community Edition package published at
<https://cdn.sheetjs.com/xlsx-0.20.3/>.

## Icons and screenshots

The `rvtools-report` icon is original artwork for this project. Documentation
screenshots use the synthetic demo environment included with the app.
