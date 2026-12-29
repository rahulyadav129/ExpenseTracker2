# ADR-000: <decision as a short, checkable statement>

Status: Proposed
<!-- Only "Accepted" is enforced. Use: Proposed | Accepted | Superseded by ADR-0NN. -->

## Decision
<!-- One or two sentences, imperative and specific. "Money is decimal" beats "use proper types". -->

## Why
<!-- The failure this prevents. If you cannot name one, you do not need this ADR. -->

## Scope
<!-- Where it applies: paths/modules/layers. Name known exemptions here (for example a health-check route). -->

## A change deviates if
<!-- Concrete, observable conditions an engineer or reviewer can check in a diff. At least one. -->
-

## Mechanical check (optional)
<!-- Add this ONLY if the violation is detectable by a regex on added lines with few false positives.
     Delete the whole section for judgement-only decisions; the skill reviews those.
     Rules: one block per rule, separated by a blank line. forbid = JavaScript regex. paths/except = comma-separated globs.
     Exception on a line: "adr-allow: ADR-000 <reason>" (reason required), inline or on the line above. -->

```adr-check
forbid: \bSomethingForbidden\b
paths: src/**/*.ext
except: src/**/generated/*.ext
message: short fix instruction (ADR-000)
```
