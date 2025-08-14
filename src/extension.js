"use strict";
const vscode = require('vscode');
const { getWebviewContent } = require('./webview.js');
const { detectLanguage, getOptimizedCode, validateSyntax } = require('./services/aiService');

/**
 * DSXpert Extension - AI-powered data structure optimization for VS Code
 * 
 * This extension provides intelligent code optimization by analyzing and replacing
 * inefficient data structures with more optimal alternatives using AI.
 */

/**
 * Activates the VSCode extension.
 * @param {vscode.ExtensionContext} context - The VSCode extension context
 */
function activate(context) {
    console.log('🚀 DSXpert Extension Activated!');

    // Register the optimize code command
    context.subscriptions.push(
        vscode.commands.registerCommand('dsxpert.optimizeCode', async () => {
            const editor = vscode.window.activeTextEditor;
            if (!editor) {
                vscode.window.showErrorMessage("No active editor found.");
                return;
            }

            const userCode = editor.document.getText();
            try {
                // Show a progress notification
                await vscode.window.withProgress({
                    location: vscode.ProgressLocation.Notification,
                    title: "Optimizing Code...",
                    cancellable: false
                }, async () => {
                    const { code, explanation } = await getOptimizedCode(userCode);
                    console.log("Explanation Passed to Webview:", explanation);

                    // Show the optimized code and explanation in a webview
                    const panel = vscode.window.createWebviewPanel(
                        'optimizationResult',
                        'Optimization Result',
                        vscode.ViewColumn.Beside,
                        {
                            enableScripts: true
                        }
                    );

                    // Set the HTML content for the webview
                    const stylesUri = panel.webview.asWebviewUri(
                        vscode.Uri.joinPath(context.extensionUri, 'media', 'styles.css')
                    );
                    const scriptUri = panel.webview.asWebviewUri(
                        vscode.Uri.joinPath(context.extensionUri, 'media', 'script.js')
                    );
                    panel.webview.html = getWebviewContent(userCode, code, explanation, stylesUri, scriptUri);

                    // Handle messages from the webview
                    panel.webview.onDidReceiveMessage(async (message) => {
                        switch (message.command) {
                            case 'accept': {
                                // Replace the editor's content with the optimized code
                                const edit = new vscode.WorkspaceEdit();
                                const document = editor.document;
                                const fullRange = new vscode.Range(
                                    document.positionAt(0),
                                    document.positionAt(userCode.length)
                                );
                                edit.replace(document.uri, fullRange, code);
                                await vscode.workspace.applyEdit(edit);
                                vscode.window.showInformationMessage("Optimized code accepted!");
                                panel.dispose();
                                break;
                            }

                            case 'reject': {
                                vscode.window.showInformationMessage("Optimized code rejected.");
                                panel.dispose();
                                break;
                            }
                        }
                    });
                });
            } catch (error) {
                const errorMessage = error.message;
                vscode.window.showErrorMessage(`Failed to optimize code: ${errorMessage}`);
            }
        })
    );

    // Register the validate syntax command
    context.subscriptions.push(
        vscode.commands.registerCommand('dsxpert.validateSyntax', async () => {
            const editor = vscode.window.activeTextEditor;
            if (!editor) {
                vscode.window.showErrorMessage("No active editor found.");
                return;
            }

            const userCode = editor.document.getText();
            try {
                const language = await detectLanguage(userCode);
                const validation = await validateSyntax(userCode, language);
                
                if (validation.isValid) {
                    vscode.window.showInformationMessage("✅ Code syntax is valid!");
                } else {
                    const issues = validation.issues.map(i => `Line ${i.line}: ${i.message}`).join('\n');
                    vscode.window.showErrorMessage(`❌ Syntax issues found:\n${issues}`);
                }
            } catch (error) {
                vscode.window.showErrorMessage(`Failed to validate syntax: ${error.message}`);
            }
        })
    );
}

/**
 * Deactivates the VSCode extension.
 */
function deactivate() {
    console.log("🛑 Extension Deactivated: DSXpert");
}

module.exports = {
    activate,
    deactivate
};