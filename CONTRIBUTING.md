# Development

After changing the code, log out and back in to load it.

```sh
gjs -m tests/report.test.js   # unit tests
gjs -m tests/process.test.js  # runs, stops and times out real commands
gjs -m tests/live-report.js   # checks real ccusage output
gjs -m tests/live-quota.js    # checks real Tokscale output, needs all three providers signed in
```
