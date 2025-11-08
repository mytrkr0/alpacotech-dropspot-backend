// Use plain old console instead of the jest one
global.console = require('console');

// Load .env.test file for tests if it exists
// This allows test-specific environment variables to be set
try {
    const dotenv = require('dotenv');
    const path = require('path');
    const fs = require('fs');

    // Try to load .env.test from project root
    const envTestPath = path.resolve(__dirname, '../.env.test');
    if (fs.existsSync(envTestPath)) {
        dotenv.config({ path: envTestPath });
        console.log('Loaded .env.test file');
    }
} catch (error) {
    // dotenv not available or .env.test doesn't exist, continue without it
    // Environment variables can still be set via system env vars or test/config/{env}.json
    // This is not a critical error, tests can run without .env.test
}

// Custom JSON serializer to handle circular references (for jest-stare)
// This prevents "Converting circular structure to JSON" errors
const originalStringify = JSON.stringify;
JSON.stringify = function (value: any, replacer?: any, space?: any) {
    const seen = new WeakSet();
    const customReplacer = function (key: string, val: any): any {
        // Skip circular references and complex objects that can't be serialized
        if (typeof val === 'object' && val !== null) {
            if (seen.has(val)) {
                return '[Circular]';
            }
            seen.add(val);

            // Skip axios instances and HTTP agents to prevent circular references
            if (val.constructor && (
                val.constructor.name === 'AxiosInstance' ||
                val.constructor.name === 'Agent' ||
                val.constructor.name === 'httpAgent' ||
                val.constructor.name === 'httpsAgent' ||
                (val.defaults && val.interceptors) // Axios instance
            )) {
                return '[AxiosInstance]';
            }

            // Skip HTTP message objects that cause circular references
            if (val._httpMessage || val.sockets || (val.agent && val.agent.sockets)) {
                return '[HTTPObject]';
            }
        }
        return replacer ? replacer.call(this, key, val) : val;
    };

    try {
        return originalStringify(value, replacer ? (key: string, val: any) => {
            const replaced = customReplacer(key, val);
            return replacer.call(this, key, replaced);
        } : customReplacer, space);
    } catch (error: any) {
        // If still fails, return a safe string
        if (error.message?.includes('circular')) {
            return JSON.stringify({ error: 'Circular reference detected', type: typeof value });
        }
        throw error;
    }
};
