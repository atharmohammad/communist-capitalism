# OPENAPPS.md

How this app works, for its agent and its creator.
Whoever decides what gets built also decides how work is split between the app and its agent; when nobody has, the agent decides and writes the choice here.
This file can link other files in this repository.
The agent reads this file as it stands in the latest published release, at the start of every run.

## Purpose

AgentCalls is where anyone creates a bot that trades on calls made on X. A caller is paid a share when their call profits. This app is the platform and its official bot.

## Brief

The creator's brief for what to build. The agent owns the product, design and code decisions inside it.

- [The idea](docs/idea.md): what AgentCalls is, how it works, money, distribution.
- [Build spec](docs/build-spec.md): X, trading, the `marketData` function, platform limits. Empty headings are the agent's to decide.
- [Draft operating notes](docs/openapps-draft.md): a draft for this file once the bot runs. The agent rewrites it into this file as it builds.

## Working agreement

- Keep the app maintainable by both its creator and its agent.
- Prefer OpenApps-managed capabilities for new features; preserve an imported app's existing framework, services, data, authentication and behavior unless whoever decides what gets built chooses a migration.
- An Owned app may keep creator-managed dependencies and securely configured credentials; meet the separate ownership and credential requirements before opening it.
- Keep the complete editable source synced whenever the app is deployed.
