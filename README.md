# DevOps Tools - Stream Deck Plugin

Smart Git and Docker operations with real-time status visualization for Stream Deck.

## Features

### Git Operations
- **Branch Status**: Live display of current branch with uncommitted file counts
- **Branch Switch**: Quick checkout to recent branches
- **Smart Commit**: Auto-stage modified files and commit with one button
- **Smart Push**: Safe push with force-with-lease protection
- **Pull**: Pull with auto-stash for uncommitted changes
- **Sync Status**: Visual ahead/behind commit indicators

### Docker Operations
- **Compose Status**: Real-time health monitoring for all services
- **Compose Up**: Start stack with build progress visualization
- **Compose Down**: Graceful stack shutdown
- **Compose Restart**: Restart individual services
- **Image Build**: Build with real-time progress bars
- **Image Prune**: Clean up unused images

## Requirements

- Stream Deck software 7.0+
- Windows 10+
- Git installed and in PATH
- Docker Desktop (for Docker features)
- Node.js 20 (bundled with Stream Deck)

## Installation

### From Stream Deck Store
1. Open Stream Deck software
2. Search for "DevOps Tools"
3. Click Install

### Manual Installation (Development)
```bash
cd devops-streamdeck
npm install
npm run build
npm run link
```

## Development

### Setup
```bash
npm install
npm run link
```

### Watch Mode
```bash
npm run watch
```
This will automatically rebuild and restart the plugin on file changes.

### Debugging
1. Run `npm run watch`
2. In VS Code, press F5 and select "Attach to Plugin"
3. Choose the `com.devops` process

## Architecture

See [Architecture Plan](.claude/plans/devops-plugin-architecture.md) for detailed technical documentation.

### Project Structure
```
devops-streamdeck/
├── src/
│   ├── plugin.ts              # Entry point
│   ├── services/              # Core business logic
│   ├── visualization/         # SVG generators
│   ├── actions/               # Stream Deck actions
│   └── utils/                 # Helpers
└── com.devops.sdPlugin/       # Built plugin
```

### Key Technologies
- **simple-git**: Git operations
- **dockerode**: Docker API client
- **chokidar**: File system watching
- **@elgato/streamdeck**: Stream Deck SDK

## Configuration

### Workspace Detection
The plugin automatically detects:
- Git repositories in your active workspace
- docker-compose.yml files
- Project framework (Node.js, Python, etc.)

### Manual Configuration
Use the Property Inspector to:
- Override workspace path
- Select specific docker-compose file
- Choose service for restart action

## License

MIT
