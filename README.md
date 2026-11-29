# Otto Framework

The Otto Framework is an agnostic development framework designed to help developers build, deploy, and maintain applications across multiple platforms and technologies.

## Features

- **Agnostic Development**: Works with any technology stack
- **Framework CLI**: Command-line interface for project management
- **MCP Integration**: Model Context Protocol support for context-aware development
- **Auto-detection**: Automatically detects your tech stack and hosting environment
- **Developer Tools**: Built-in tools for meetings, deployment, and project setup

## Core Commands

```bash
otto init [dir] [--yes]        # Set up a new (or existing) otto project
otto link <role> <path>        # Symlink pre-existing folders into role slots
otto dashboard [dir] [--port N]  # Launch the localhost system dashboard
otto detect [dir] [--write]     # Auto-detect tech stack and hosting (DevOps)
otto install [dir] [pattern]    # Install otto commands + MCP wiring into a repo
otto meeting start|stop|status|ingest <video>
                               # Record desktop and audio for meetings
otto git-push-preflight [dir] [--json]
                               # Report app repos + deploy branches
otto ottoline [dir]            # Launch the OttoLine unified agent console
otto open [dir] [--reuse]      # Open project in Cursor IDE window
```

## VS Code Extension

This repository includes a VS Code extension that provides:
- Context-aware command execution
- Slash command interface (`/docs`, `/processes`, `/integrations`)
- Integration with MCP for real-time context awareness
- Direct access to Otto Framework documentation and tools

### Installation

1. Install the VS Code extension from the marketplace
2. Open an Otto Framework project in VS Code
3. Use the extension commands or slash commands

## Getting Started

1. Install the CLI globally:
   ```bash
   npm install -g @otto-framework/cli
   ```

2. Initialize a new project:
   ```bash
   otto init my-project
   ```

3. Navigate to your project and start developing!

## Documentation

- [CLI Documentation](./cli/README.md)
- [MCP Integration Guide](./tools/mcp-integration.md)
- [VS Code Extension](./vscode-extension/IMPLEMENTATION.md)

## Contributing

Contributions are welcome! Please read our contribution guidelines before submitting pull requests.

## License

MIT License
