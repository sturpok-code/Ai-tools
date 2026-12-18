# Adding providers

Provider calls currently live in handler.mjs. Extract a narrow adapter before adding another provider. Preserve screening, timeouts, output validation and fail-closed behaviour. Test with mocks; verify processor terms before real data.
