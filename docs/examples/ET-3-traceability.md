# ET-3 traceability: acceptance criteria to tests

Ticket: [ET-3](https://rahul-ai-demo.atlassian.net/browse/ET-3), "Prevent future-dated expenses". "Today" is the UTC date; the error is reported on the `date` field via `Results.ValidationProblem`.

| Criterion | Tests | Result |
|---|---|---|
| AC1 POST and PUT return 400 when `date` is later than today (UTC) | `Create_DatedTomorrow_ReturnsValidationProblemOnDate`, `Update_DatedTomorrow_ReturnsBadRequestAndKeepsOriginalDate` (`AC=ET-3-1`); Angular `[ET-3-AC1]` rejects a future date without calling the API | 2 backend + 1 Angular passed |
| AC2 Today is accepted | `Create_DatedTodayOrEarlier_IsAccepted(0)`, `Update_DatedTodayOrEarlier_IsAccepted(0)` (`AC=ET-3-2`); Angular `[ET-3-AC2]` | 2 backend + 1 Angular passed |
| AC3 Angular date input has `max` of today | Angular `[ET-3-AC3]` asserts the input's `max` equals today | 1 passed |
| AC4 Integration tests cover yesterday, today, tomorrow | The four theory/fact groups above, each for POST and PUT (`AC=ET-3-4`) | 6 cases passed |

Run one criterion: `dotnet test --filter "AC=ET-3-1"`.

Not automated: the midnight UTC boundary (tests compute "today" from the clock at run time, so a run straddling midnight UTC could flake). The Angular side uses the browser's UTC date, matching the API.
