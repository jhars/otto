# MCP Integration in Otto Framework

## Overview

The Otto Framework supports Model Context Protocol (MCP) integration to provide context-aware development experiences. This integration allows the framework to understand the current development context and provide relevant information and commands.

## What is MCP?

Model Context Protocol (MCP) is a protocol that enables communication between AI models and development tools. It allows for:
- Real-time context awareness
- Intelligent command suggestions
- Automated code assistance
- Integration with development environments

## Otto Framework MCP Implementation

The Otto Framework's MCP integration works by:

1. **Context Detection**: Analyzing the current file, project, and development environment
2. **Information Retrieval**: Gathering relevant information about the project
3. **Command Routing**: Providing appropriate commands based on context
4. **Documentation Access**: Making framework documentation available in context

## Integration Points

### 1. CLI Commands
The `otto install` command sets up MCP wiring in projects:
```bash
otto install [dir] [pattern]
```

### 2. VS Code Extension
The VS Code extension connects to the MCP server to provide:
- Context-aware commands
- Real-time documentation access
- Process monitoring

### 3. Project Integration
Projects can be configured to work with MCP through:
- `mcp.json` configuration files
- Environment variables
- Command-line flags

## Usage Examples

### Basic Installation
```bash
otto install .
```

### With Specific Pattern
```bash
otto install . --pattern="mcp-*"
```

### Dashboard Access
```bash
otto dashboard
```

## Configuration

MCP integration can be configured through:
- Environment variables
- Project configuration files
- CLI flags

## Extension Integration

The VS Code extension leverages MCP to provide:
- Context-sensitive command suggestions
- Real-time project information
- Seamless integration with development workflows
