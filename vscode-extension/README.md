# Otto Framework VS Code Extension

This extension provides integration between the Otto Framework and Visual Studio Code, enabling context-aware development with MCP (Model Context Protocol) support.

## Features

- Slash command equivalents for Otto Framework commands
- Context-aware command execution
- Integration with MCP for real-time context awareness
- Documentation access within VS Code
- Process information and integration status

## Commands

- `Otto: Execute Context Command` - Execute context-aware commands
- `Otto: Context Slash Command` - Access slash-style commands like `/docs`, `/processes`, `/integrations`

## Configuration

The extension can be configured in VS Code settings:
- `otto.mcp.enabled`: Enable/disable MCP integration
- `otto.context.commands`: List of context commands to register

## Usage

1. Open a project in VS Code
2. Use the slash command interface (`/docs`, `/processes`, `/integrations`) 
3. Context-aware commands will automatically detect your current file and project context
4. Access documentation, processes, and integration status directly from VS Code

## Requirements

- VS Code 1.74+
- Otto Framework installed
- MCP server running (optional but recommended)
