#!/bin/bash

# Setup script for the multi-agent pipeline project

echo "🚀 Setting up Multi-Agent Pipeline Project..."

# Install pipeline dependencies
echo "📦 Installing pipeline dependencies..."
npm install

# Setup backend (Maven wrapper)
echo "⚙️  Setting up backend..."
cd target-app/backend

# Download Maven wrapper if not present
if [ ! -f "mvnw" ]; then
    echo "Downloading Maven wrapper..."
    curl -o mvnw https://raw.githubusercontent.com/takari/maven-wrapper/master/mvnw
    curl -o mvnw.cmd https://raw.githubusercontent.com/takari/maven-wrapper/master/mvnw.cmd
    chmod +x mvnw
fi

# Build backend
echo "Building backend..."
./mvnw clean install -DskipTests

cd ../..

# Setup frontend
echo "🎨 Setting up frontend..."
cd target-app/frontend
npm install
cd ../..

echo "✅ Setup complete!"
echo ""
echo "Next steps:"
echo "1. Set your API key: export ANTHROPIC_API_KEY=sk-ant-..."
echo "2. Run the pipeline: npm run pipeline \"Add a priority field to todos\""
echo ""
echo "Or run the apps manually:"
echo "- Backend: cd target-app/backend && ./mvnw spring-boot:run"
echo "- Frontend: cd target-app/frontend && npm run dev"
