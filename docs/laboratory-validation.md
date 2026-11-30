# Decision Laboratory evidence register

`src/data/lab-validation.mjs` contains the criteria, source metadata, typed numeric inputs and expected results for each public case. Add a stable unique ID and a tool ID, evidence level, calculation kind, factual source URL and precise locator, declared units and valuation basis, inputs, and independent expectation/absolute tolerance. Explain what the comparison does not test. Repeated arithmetic against the same input data is not predictive validation.

`src/lib/lab-validation.mjs` evaluates each case; the static page and JSON download expose those same checked results. Run `npm test`, `npm run check` and `npm run build`; the fixture tests fail on mismatch. Use the existing production calculation function where compatible, or explicitly declare narrower common-primitive reproduction/context. Do not force discounted totals, signed residuals or irregular historical flows into synthetic slider assumptions. Preserve source facts separately from assumptions and transcribe reported precision faithfully.

- Arithmetic: synthetic/official methodological example using predeclared numeric answers.
- Historical: reproduction using factual published inputs (which can themselves be estimates, not realized observations). It does not certify the whole calculator.
- Predictive: time-aligned historical inputs and independent subsequent outcomes, transparent predeclared inclusion/exclusion rules, frozen chronology/holdout, baseline performance and uncertainty. Context-only samples without dates do not elevate tool status.

No public or private user input is uploaded; no employer workbook data, automatic publication of forecast records, or real infrastructure network model is included. The fixed fictional exhibition is the only schedule example. All source cases are aggregate economic, staffing, service or employment accounting or benign residential duration facts. Source report retrieval limits and rounding tolerance are disclosed per case. The public research site’s existing dated ledger and its forecasting rules remain separate.
