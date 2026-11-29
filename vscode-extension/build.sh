#!/bin/bash

# Simple build script for the Otto Framework VS Code extension

echo "Building Otto Framework VS Code extension..."

# Check if TypeScript is installed
if ! command -v tsc &> /dev/null; then
    echo "TypeScript compiler not found. Installing..."
    npm install -g typescript
fi

# Compile TypeScript files
echo "Compiling TypeScript files..."
tsc -p .

echo "Build complete!"
echo "Extension files are ready in the ./out directory"
