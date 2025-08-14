const assert = require('assert');
const vscode = require('vscode');

/**
 * Extension Test Suite - Tests for DSXpert extension functionality
 */

suite('Extension Test Suite', () => {
    vscode.window.showInformationMessage('Start all tests.');

    test('Sample test', () => {
        assert.strictEqual(-1, [1, 2, 3].indexOf(5));
        assert.strictEqual(-1, [1, 2, 3].indexOf(0));
    });

    test('Extension activation test', () => {
        // Test that the extension can be activated
        const extension = vscode.extensions.getExtension('devsimplify.dsxpert');
        assert.ok(extension);
    });

    test('Commands registration test', () => {
        // Test that commands are properly registered
        const commands = vscode.commands.getCommands();
        assert.ok(commands.includes('dsxpert.optimizeCode'));
        assert.ok(commands.includes('dsxpert.validateSyntax'));
    });
});