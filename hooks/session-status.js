#!/usr/bin/env node
// Stable entry point for the Claude Code hook in ~/.claude/settings.json.
// It loads the compiled hook from dist/. When the project is not built yet it does nothing,
// so Claude is never blocked.
import('../dist/bootstrap/hook.js').catch(() => process.exit(0));
