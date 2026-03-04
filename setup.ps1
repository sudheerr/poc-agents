# Setup script for Windows PowerShell

Write-Host "🚀 Setting up Multi-Agent Pipeline Project..." -ForegroundColor Green

# Install pipeline dependencies
Write-Host "📦 Installing pipeline dependencies..." -ForegroundColor Cyan
npm install

# Setup backend
Write-Host "⚙️  Setting up backend..." -ForegroundColor Cyan
Set-Location target-app\backend

# Download Maven wrapper if not present
if (-not (Test-Path "mvnw.cmd")) {
    Write-Host "Downloading Maven wrapper..." -ForegroundColor Yellow
    Invoke-WebRequest -Uri "https://raw.githubusercontent.com/takari/maven-wrapper/master/mvnw.cmd" -OutFile "mvnw.cmd"
    Invoke-WebRequest -Uri "https://raw.githubusercontent.com/takari/maven-wrapper/master/mvnw" -OutFile "mvnw"
}

# Build backend
Write-Host "Building backend..." -ForegroundColor Cyan
.\mvnw.cmd clean install -DskipTests

Set-Location ..\..

# Setup frontend
Write-Host "🎨 Setting up frontend..." -ForegroundColor Cyan
Set-Location target-app\frontend
npm install
Set-Location ..\..

Write-Host "✅ Setup complete!" -ForegroundColor Green
Write-Host ""
Write-Host "Next steps:" -ForegroundColor Yellow
Write-Host "1. Set your API key: `$env:ANTHROPIC_API_KEY='sk-ant-...'"
Write-Host "2. Run the pipeline: npm run pipeline `"Add a priority field to todos`""
Write-Host ""
Write-Host "Or run the apps manually:"
Write-Host "- Backend: cd target-app\backend; .\mvnw.cmd spring-boot:run"
Write-Host "- Frontend: cd target-app\frontend; npm run dev"
