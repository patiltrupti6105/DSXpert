const { GoogleGenerativeAI } = require('@google/generative-ai');
const { formatCode } = require('../utils/codeFormatter');

/**
 * AI Service Module - Handles all AI-related operations for code optimization
 */

// API Configuration
const API_KEY = "AIzaSyAGuubOIuDrApnAGiyyD339vekdCWn-mkE";
if (!API_KEY) {
    console.error("❌ API key not found!");
    throw new Error("API key not found.");
} else {
    console.log("✅ API key loaded successfully!");
}

// Initialize Google Generative AI model
const genAI = new GoogleGenerativeAI(API_KEY);
console.log("🚀 GoogleGenerativeAI Model Initialized");

// Supported programming languages for validation
const SUPPORTED_LANGUAGES = new Set([
    'python', 'java', 'cpp', 'javascript', 'typescript',
    'csharp', 'ruby', 'php', 'swift', 'go', 'rust', 'c', 'c++'
]);

/**
 * Detects the programming language of the given code snippet using Gemini AI.
 * @param {string} code - The code snippet to analyze
 * @returns {Promise<string>} The detected programming language or 'unknown' if unsupported
 */
async function detectLanguage(code) {
    try {
        const model = genAI.getGenerativeModel({ model: "gemini-1.5-flash-002" });
        const prompt = `Determine the programming language of the following code snippet. 
            Respond ONLY with the language name in lowercase, nothing else.
            
            Code:\n${code}`;

        const result = await model.generateContent(prompt);
        const text = result.response.text().trim().toLowerCase();

        // Sanitize and validate Gemini's response
        const detectedLang = text
            .replace(/[^a-z#+]/g, '') // Remove special characters
            .replace(/(sharp)/g, 'csharp') // Fix C# variations
            .replace(/(cpp|c\+\+)/g, 'cpp') // Fix C++ variations
            .replace(/(js|typescript)/g, m => 
                m === 'js' ? 'javascript' : 'typescript');

        console.log(`🔍 Gemini Detected Language: ${detectedLang}`);

        // Validate against supported languages
        if (SUPPORTED_LANGUAGES.has(detectedLang)) {
            return detectedLang;
        }

        console.warn(`⚠️ Unsupported language detected: ${detectedLang}`);
        return 'unknown';

    } catch (error) {
        console.error("❌ Language detection failed:", error);
        return 'unknown';
    }
}

/**
 * Generates an explanation for the optimizations made to the code.
 * @param {string} originalCode - The original code snippet
 * @param {string} optimizedCode - The optimized code snippet
 * @param {string} language - The programming language of the code
 * @returns {Promise<string>} A string explaining the optimizations
 */
async function generateOptimizationExplanation(originalCode, optimizedCode, language) {
    try {
        const model = genAI.getGenerativeModel({ model: "gemini-1.5-flash-002" });
        const prompt = `
        Explain how the following ${language} code was optimized by replacing inefficient data structures with the **best possible alternatives**. Follow these rules:
        1. Clearly describe the inefficient data structures in the original code.(in one sentence)
        2. List all considered replacement options and explain why they were rejected or selected.(in one sentence)
        3. Justify(in short) why the selected data structures are the most optimal in terms of:
           - Time complexity (e.g., O(1), O(log n), O(n), etc.)
           - Space complexity (e.g., O(1), O(n), etc.)
           - Problem context (e.g., "Use a Trie for prefix search").
        5. Use simple, human-readable language.
        6. Ensure the explanation is complete and not truncated.

        Original Code:
        ${originalCode}

        Optimized Code:
        ${optimizedCode}

        Explanation:`;

        const result = await model.generateContent(prompt);
        const explanation = result.response.text().trim();

        console.log("Generated Explanation (Raw):", explanation);

        // Remove Markdown formatting
        const cleanedExplanation = explanation.replace(/```[a-z]*\n/g, '').replace(/```/g, '').trim();
        console.log("Generated Explanation (Cleaned):", cleanedExplanation);

        return cleanedExplanation;
    } catch (error) {
        console.error("Failed to generate optimization explanation:", error);

        // Fallback explanation with more details
        return `The code was optimized by replacing inefficient data structures with the best possible alternatives. For example:
        - Arrays were replaced with hash maps for faster lookups.
        - Linked lists were replaced with arrays for better cache locality.
        - Trees were replaced with graphs for more flexible traversals.`;
    }
}

/**
 * Optimizes the given code snippet and provides an explanation.
 * @param {string} userCode - The code snippet to optimize
 * @returns {Promise<{code: string, explanation: string}>} An object containing the optimized code and its explanation
 */
async function getOptimizedCode(userCode) {
    try {
        // Notify the user that optimization has started
        const vscode = require('vscode');
        vscode.window.showInformationMessage("Optimization process started...");

        // Detect the language of the user code
        const language = await detectLanguage(userCode);
        vscode.window.showInformationMessage(`Detected Language: ${language}`);

        // Validate the syntax of the user code
        const validation = await validateSyntax(userCode, language);
        if (!validation.isValid) {
            const issues = validation.issues.map(i => `Line ${i.line}: ${i.message}`).join('\n');
            throw new Error(`Original code has syntax issues:\n${issues}`);
        }

        // Check if optimization is possible
        const model = genAI.getGenerativeModel({ model: "gemini-1.5-flash-002" });
        const optimizationCheckPrompt = `
        Analyze the logic and functionality of the following ${language} code and determine if it can be optimized by replacing inefficient data structures.
        If not, check if the code has a logic that can be optimised to better time complexity.
        If not , lastly check if code is using inbuilt functions that can be replaced by better time complexity functions in the  ${language}.
        Again go through the code, there HAS to be something that can be changed to make it more optimal (e.g. replace library functions with written code logic to reduce time complexity)
        Respond ONLY with "Yes" or "No".

        Code:
        ${userCode}

        Can it be optimized?:
        `;

        const optimizationCheckResult = await model.generateContent(optimizationCheckPrompt);
        const canOptimize = optimizationCheckResult.response.text().trim().toLowerCase() === "yes";

        if (!canOptimize) {
            // Notify the user that no optimizations were found
            vscode.window.showInformationMessage("No optimizations were found for the given code.");
            return {
                code: userCode, // Return the original code
                explanation: "No optimizations were found. The code is already optimal or cannot be further optimized by replacing data structures."
            };
        }

        // Generate optimized code using AI
        const optimizationPrompt = `
        Optimize the following ${language} code to achieve the best possible time and space complexity by replacing inefficient data structures. Follow these rules:
        1. Identify all inefficient data structures (e.g., arrays, lists, etc.) in the original code.
        2. Try to understand the logic and usage behind the code and then go ahead to figure out relevant replacements.
        3. Explore multiple replacement options (e.g., hash maps, priority queues, trees, etc.) and select the **best possible** data structure for each case.
        4.If optimising logic, strictly ensure the optimised logic (eg nested for loop -> single for loop), if has a different logic, still gives same required results.
        5.Ensure the selected data structure is the most optimal in terms of:
           - Time complexity (e.g., O(1), O(log n), O(n), etc.)
           - Space complexity (e.g., O(1), O(n), etc.)
           - Problem context (e.g., "Use a Trie for prefix search").
        6. Ensure the logic and correctness remain unchanged.
        7. Respond ONLY with the **correct and valid** optimized code.
        8. DONT include justification or anything else in code, only give raw code.
        Original Code:
        ${userCode}

        Optimized Code:`;

        const result = await model.generateContent(optimizationPrompt);
        let optimizedCode = result.response.text().trim();

        // Remove Markdown formatting (e.g., backticks)
        optimizedCode = optimizedCode.replace(/```[a-z]*\n/g, '').replace(/```/g, '').trim();

        // Refine the optimized code
        optimizedCode = refineOptimizedCode(optimizedCode, language);

        // Generate a detailed explanation
        const explanation = await generateOptimizationExplanation(userCode, optimizedCode, language);
        console.log("Generated Explanation:", explanation);

        // Notify the user that optimization is complete
        vscode.window.showInformationMessage("Optimization complete!");

        return { code: optimizedCode, explanation };
    } catch (error) {
        if (error instanceof Error) {
            throw new Error(`Failed to optimize code: ${error.message}`);
        } else {
            throw new Error("Failed to optimize code: Unknown error");
        }
    }
}

/**
 * Refines the optimized code based on language-specific rules.
 * @param {string} code - The optimized code snippet
 * @param {string} language - The programming language of the code
 * @returns {string} The refined code snippet
 */
function refineOptimizedCode(code, language) {
    switch (language) {
        case "cpp":
            if (!code.includes("#include <iostream>")) {
                code = `#include <iostream>\n${code}`;
            }
            if (!code.includes("#include <array>") && code.includes("std::array")) {
                code = `#include <array>\n${code}`;
            }
            if (!code.includes("#include <unordered_set>") && code.includes("std::unordered_set")) {
                code = `#include <unordered_set>\n${code}`;
            }
            code = code.replace(/std::cout << numbers\[i\] << \\n;/g, 'std::cout << item << "\\n";');
            break;

        case "python":
            if (!code.includes("import sys") && code.includes("sys.")) {
                code = `import sys\n${code}`;
            }
            if (!code.includes("import math") && code.includes("math.")) {
                code = `import math\n${code}`;
            }
            break;

        case "java":
            if (!code.includes("import java.util.*;") && (code.includes("List") || code.includes("Set"))) {
                code = `import java.util.*;\n${code}`;
            }
            if (!code.includes("import java.io.*;") && code.includes("BufferedReader")) {
                code = `import java.io.*;\n${code}`;
            }
            break;

        case "javascript":
        case "typescript":
            if (!code.includes("import") && code.includes("require(")) {
                code = code.replace(/require\(['"](.+)['"]\)/g, `import $1`);
            }
            break;

        case "csharp":
            if (!code.includes("using System;")) {
                code = `using System;\n${code}`;
            }
            if (!code.includes("using System.Collections.Generic;") && (code.includes("List<") || code.includes("Dictionary<"))) {
                code = `using System.Collections.Generic;\n${code}`;
            }
            break;

        case "ruby":
            if (!code.includes("require 'set'") && code.includes("Set.new")) {
                code = `require 'set'\n${code}`;
            }
            break;

        case "php":
            if (!code.includes("<?php")) {
                code = `<?php\n${code}`;
            }
            break;

        case "swift":
            if (!code.includes("import Foundation") && code.includes("DateFormatter")) {
                code = `import Foundation\n${code}`;
            }
            break;

        case "go":
            if (!code.includes("import (") && code.includes("fmt.")) {
                code = `import "fmt"\n${code}`;
            }
            break;

        case "rust":
            if (!code.includes("use std::collections::HashSet;") && code.includes("HashSet")) {
                code = `use std::collections::HashSet;\n${code}`;
            }
            break;

        case "c":
        case "c++":
            if (!code.includes("#include <stdio.h>") && code.includes("printf")) {
                code = `#include <stdio.h>\n${code}`;
            }
            break;

        default:
            throw new Error("Language not supported");
    }
    return code;
}

/**
 * Validates the syntax of the given code snippet.
 * @param {string} code - The code snippet to validate
 * @param {string} language - The programming language of the code
 * @returns {Promise<ValidationResult>} A ValidationResult object indicating whether the code is valid and any issues found
 */
async function validateSyntax(code, language) {
    try {
        const model = genAI.getGenerativeModel({ model: "gemini-1.5-flash-002" });
        const prompt = `Act as a ${language} compiler. Analyze this code strictly for syntax errors.
Rules:
1. Respond ONLY in JSON format
2. Use this structure: { "issues": { "line": number, "column": number, "message": string, "severity": "error"|"warning" }[] }
3. Line numbers start at 1
4. Column numbers start at 1
5. Be strict about language specifications
6. Mark semantic errors as warnings

Code:
${code}

JSON Response:`;

        const result = await model.generateContent(prompt);
        const responseText = result.response.text().trim();

        // Clean Gemini's response
        const jsonString = responseText.replace(/```json/g, '').replace(/```/g, '').trim();
        const validation = JSON.parse(jsonString);

        // Add fallback to traditional validation
        if (!validation.issues || validation.issues.length === 0) {
            return await traditionalSyntaxCheck(code, language);
        }

        return {
            isValid: validation.issues.every(i => i.severity !== 'error'),
            issues: validation.issues,
            rawResponse: responseText
        };
    } catch (error) {
        console.error("AI Syntax Check Failed:", error);
        return await traditionalSyntaxCheck(code, language);
    }
}

/**
 * Traditional syntax check as a fallback when AI validation fails.
 * @param {string} code - The code snippet to validate
 * @param {string} language - The programming language of the code
 * @returns {Promise<ValidationResult>} A ValidationResult object indicating whether the code is valid and any issues found
 */
async function traditionalSyntaxCheck(code, language) {
    try {
        // Format the code before checking syntax
        code = await formatCode(code, language);

        switch (language) {
            case "javascript":
            case "typescript":
                try {
                    new Function(code); // Basic syntax check
                    return { isValid: true, issues: [] };
                } catch (error) {
                    return formatError(error);
                }

            case "python":
                if (!code.includes("def ") && !code.includes("import ") && !code.includes("print(")) {
                    return formatSyntaxError("Invalid Python syntax");
                }
                break;

            case "java":
                if (!code.includes("class ") || !code.includes("public static void main")) {
                    return formatSyntaxError("Invalid Java syntax");
                }
                break;

            case "cpp":
            case "c":
            case "c++":
                if (!code.includes("#include") || !code.includes("main()")) {
                    return formatSyntaxError("Invalid C/C++ syntax");
                }
                break;

            case "csharp":
                if (!code.includes("using System;") || !code.includes("class ")) {
                    return formatSyntaxError("Invalid C# syntax");
                }
                break;

            case "ruby":
                if (!code.includes("def ") && !code.includes("puts ")) {
                    return formatSyntaxError("Invalid Ruby syntax");
                }
                break;

            case "php":
                if (!code.includes("<?php")) {
                    return formatSyntaxError("PHP code must start with <?php");
                }
                break;

            case "swift":
                if (!code.includes("import ") && !code.includes("print(")) {
                    return formatSyntaxError("Invalid Swift syntax");
                }
                break;

            case "go":
                if (!code.includes("package main") || !code.includes("func main()")) {
                    return formatSyntaxError("Invalid Go syntax");
                }
                break;

            case "rust":
                if (!code.includes("fn main()")) {
                    return formatSyntaxError("Invalid Rust syntax");
                }
                break;

            default:
                return formatSyntaxError("Unsupported language");
        }
        return { isValid: true, issues: [] };
    } catch (error) {
        return formatError(error);
    }
}

/**
 * Helper function to format error messages
 * @param {Error} error - The error to format
 * @returns {ValidationResult} Formatted validation result
 */
function formatError(error) {
    return {
        isValid: false,
        issues: [{ line: 1, column: 1, message: error instanceof Error ? error.message : "Unknown syntax error", severity: "error" }]
    };
}

/**
 * Helper function to format syntax errors
 * @param {string} message - The error message
 * @returns {ValidationResult} Formatted validation result
 */
function formatSyntaxError(message) {
    return {
        isValid: false,
        issues: [{ line: 1, column: 1, message, severity: "error" }]
    };
}

module.exports = {
    detectLanguage,
    getOptimizedCode,
    validateSyntax
};
