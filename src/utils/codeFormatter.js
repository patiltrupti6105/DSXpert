const { exec } = require('child_process');

/**
 * Code Formatter Utility - Handles code formatting for different programming languages
 */

/**
 * Formats the given code snippet based on the programming language.
 * @param {string} code - The code snippet to format
 * @param {string} language - The programming language of the code
 * @returns {Promise<string>} The formatted code snippet
 */
async function formatCode(code, language) {
    return new Promise((resolve) => {
        let command = "";

        switch (language) {
            case "javascript":
            case "typescript":
                command = `npx prettier --parser ${language} --stdin-filepath temp.${language}`;
                break;
            case "python":
                command = "black -q -";
                break;
            case "java":
                command = "google-java-format -";
                break;
            case "cpp":
            case "c":
            case "c++":
                command = "clang-format";
                break;
            case "csharp":
                command = "dotnet format --folder";
                break;
            case "ruby":
                command = "ruby -c";
                break;
            case "php":
                command = "php -l";
                break;
            case "swift":
                command = "swift-format format --stdin";
                break;
            case "go":
                command = "gofmt";
                break;
            case "rust":
                command = "rustfmt";
                break;
            default:
                resolve(code); // Return unformatted code if no formatter is available
                return;
        }

        const child = exec(command, (error, stdout) => {
            if (error) {
                resolve(code);
            } else {
                if (child.stdin) {
                    child.stdin.write(code);
                    child.stdin.end();
                }
                resolve(stdout.trim());
            }
        });

        if (child.stdin) {
            child.stdin.write(code);
            child.stdin.end();
        }
    });
}

module.exports = {
    formatCode
};
