# Change a frontend feature

1. Locate the owner in the [module map](../architecture/frontend.md). Keep related modules and their tests together under `web/src/<feature>/`.
2. Reproduce the issue with a fictional example. For a wrong translated result, start in `results/views.test.js`. For a rating lost after sorting, start in `workspace/workspace.test.js`.
3. Keep English and Latvian labels paired in calls to `t`. Change common display and report wording in `resultText.js`. Keep CSV columns explicitly allowlisted in `pilot.js`.
4. Run the [focused checks](../testing/frontend.md) and build before review. Include the reproduction and expected result in the pull request.
