import * as vscode from 'vscode';
import { MCPClient } from './mcpClient';

export function activate(context: vscode.ExtensionContext) {
    console.log('Otto Framework extension is now active!');
    
    // Initialize MCP client
    const mcpClient = new MCPClient();
    
    // Register context command
    const executeCommand = vscode.commands.registerCommand(
        'otto-framework.executeContextCommand', 
        async () => {
            try {
                await handleContextCommand(mcpClient);
            } catch (error) {
                vscode.window.showErrorMessage(`Error executing context command: ${error}`);
            }
        }
    );
    
    // Register slash command equivalent
    const slashCommand = vscode.commands.registerCommand(
        'otto-framework.contextSlashCommand',
        async () => {
            await handleSlashCommand(mcpClient);
        }
    );
    
    context.subscriptions.push(executeCommand, slashCommand);
}

async function handleContextCommand(mcpClient: MCPClient) {
    // Get current document context
    const editor = vscode.window.activeTextEditor;
    if (!editor) {
        return;
    }
    
    const document = editor.document;
    const selection = editor.selection;
    
    // Get context from MCP
    const context = await mcpClient.getContext({
        file: document.fileName,
        range: selection,
        projectRoot: vscode.workspace.rootPath || ''
    });
    
    // Show context in quick pick
    const items = Object.entries(context).map(([key, value]) => ({
        label: key,
        description: JSON.stringify(value)
    }));
    
    const selectedItem = await vscode.window.showQuickPick(items);
    if (selectedItem) {
        // Execute command based on selection
        await executeSelectedCommand(selectedItem.label, context);
    }
}

async function handleSlashCommand(mcpClient: MCPClient) {
    // Simulate slash command input
    const input = await vscode.window.showInputBox({
        prompt: 'Enter context command (e.g., /docs, /processes)',
        placeHolder: '/docs'
    });
    
    if (input && input.startsWith('/')) {
        // Process slash command
        const command = input.substring(1);
        await executeSlashCommand(command, mcpClient);
    }
}

async function executeSelectedCommand(label: string, context: any) {
    // Execute based on selected context item
    vscode.window.showInformationMessage(`Executing command: ${label}`);
    
    // This would integrate with your Otto Framework commands
    // For example, show documentation, process information, etc.
}

async function executeSlashCommand(command: string, mcpClient: MCPClient) {
    // Route slash commands to appropriate handlers
    switch (command) {
        case 'docs':
            await showDocumentation(mcpClient);
            break;
        case 'processes':
            await showProcesses(mcpClient);
            break;
        case 'integrations':
            await showIntegrations(mcpClient);
            break;
        default:
            vscode.window.showWarningMessage(`Unknown command: ${command}`);
    }
}

async function showDocumentation(mcpClient: MCPClient) {
    const docs = await mcpClient.getDocumentation();
    const panel = vscode.window.createWebviewPanel(
        'ottoDocumentation',
        'Otto Framework Documentation',
        vscode.ViewColumn.One,
        {}
    );
    
    panel.webview.html = `
        <html>
            <body>
                <h1>Documentation</h1>
                <pre>${JSON.stringify(docs, null, 2)}</pre>
            </body>
        </html>
    `;
}

async function showProcesses(mcpClient: MCPClient) {
    const processes = await mcpClient.getProcesses();
    const panel = vscode.window.createWebviewPanel(
        'ottoProcesses',
        'Otto Framework Processes',
        vscode.ViewColumn.One,
        {}
    );
    
    panel.webview.html = `
        <html>
            <body>
                <h1>Processes</h1>
                <pre>${JSON.stringify(processes, null, 2)}</pre>
            </body>
        </html>
    `;
}

async function showIntegrations(mcpClient: MCPClient) {
    const integrations = await mcpClient.getIntegrations();
    const panel = vscode.window.createWebviewPanel(
        'ottoIntegrations',
        'Otto Framework Integrations',
        vscode.ViewColumn.One,
        {}
    );
    
    panel.webview.html = `
        <html>
            <body>
                <h1>Integrations</h1>
                <pre>${JSON.stringify(integrations, null, 2)}</pre>
            </body>
        </html>
    `;
}

export function deactivate() {
    console.log('Otto Framework extension is now deactivated!');
}
