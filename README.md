# legal-content-writer

Custom Claude Code plugin for drafting and reviewing website legal content.

## Included components

- Command: `commands/legal-content.md`
- Skill: `skills/legal-content-generator/SKILL.md`
- Agent: `agents/legal-reviewer.md`
- Hooks: `hooks/hooks.json`
- MCP config: `.mcp.json`
- Defaults: `settings.json`

## Local development

Run Claude Code with the plugin directory:

```bash
claude --plugin-dir .
```

Then test:

- `/legal-content` (command)
- `/legal-content-writer:legal-content-generator` (skill)
- `/agents` and select `legal-reviewer` (agent)

## Notes

- This plugin provides drafting support and quality review suggestions.
- Generated content should be reviewed by qualified legal counsel before publication.
