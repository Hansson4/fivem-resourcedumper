# FiveM Dumper

A powerful command-line tool for extracting resources and stream files from FiveM servers. Built with Node.js, featuring a beautiful CLI interface and comprehensive dumping capabilities.

## Features

- 🎮 **Resource Extraction** - Download all server resources (scripts, configs, manifests)
- 📦 **Stream File Dumping** - Extract models, textures, audio files, and more
- 🔗 **Multiple Input Formats** - Support for direct URLs, CFX.re join links, and connect strings
- 📊 **Progress Tracking** - Real-time progress bars and detailed statistics
- 📁 **Organized Output** - Clean folder structure with categorized files
- 📋 **Detailed Reports** - JSON reports with dump statistics and metadata
- 🎨 **Beautiful Interface** - Colorful CLI with ASCII art and intuitive prompts
- ⚡ **Fast & Efficient** - Multi-threaded downloads with proper error handling

## Installation

1. **Clone the repository:**
```bash
git clone <repository-url>
cd fivem-dumper
```

2. **Install dependencies:**
```bash
npm install
```

3. **Make the script executable (Linux/macOS):**
```bash
chmod +x bin/fivem-dumper
```

## Usage

### Basic Usage

```bash
npm start
```

The tool will guide you through an interactive setup process where you can:
- Enter the FiveM server URL or join link
- Select what to dump (resources, streams, or both)
- Choose output options and directory

### Supported Server Formats

- **Direct server URLs**: `http://server-ip:port` or `https://server-domain.com:port`
- **CFX.re join links**: `https://cfx.re/join/abc123`
- **FiveM connect URLs**: `fivem://connect/server-ip:port`
- **Connect strings**: `connect server-ip:port`

### Output Structure

```
dump/
├── resources/
│   ├── resource1/
│   │   ├── __resource.lua
│   │   ├── client/
│   │   ├── server/
│   │   └── shared/
│   └── resource2/
├── streams/
│   ├── models/
│   ├── textures/
│   └── audio/
└── dump-report.json
```

## Examples

### Dumping from CFX.re
```
Enter FiveM server URL or join link: https://cfx.re/join/abc123
```

### Dumping from direct URL
```
Enter FiveM server URL or join link: http://192.168.1.100:30120
```

### Custom output directory
```
Output directory: ./my-server-dump
```

## Advanced Features

### Resource Detection
The tool automatically detects and categorizes different types of resources:
- **Scripts**: Lua files, JavaScript files
- **Configs**: JSON, XML, YAML configuration files
- **Assets**: Images, sounds, models
- **Manifests**: `__resource.lua`, `fxmanifest.lua`

### Stream File Types
Supports extraction of various stream file formats:
- **Models**: `.ydr`, `.yft`, `.ytd`
- **Textures**: `.ytd`, `.dds`, `.png`, `.jpg`
- **Audio**: `.oac`, `.wav`, `.mp3`
- **Maps**: `.ymap`, `.ymf`
- **And many more...**

### Report Generation
Generates detailed JSON reports including:
```json
{
  "timestamp": "2023-12-07T10:30:00.000Z",
  "summary": {
    "totalResources": 45,
    "totalStreamFiles": 1234,
    "totalFilesDownloaded": 1279,
    "outputDirectory": "./dump"
  },
  "success": true
}
```

## Error Handling

The tool includes comprehensive error handling for:
- Network connectivity issues
- Invalid server URLs
- Server timeouts
- File system errors
- Anti-dumping measures
- Malformed server responses

## Requirements

- **Node.js**: Version 16 or higher
- **npm**: Version 7 or higher
- **Internet connection**: Required for server communication
- **Storage space**: Varies depending on server content (typically 100MB - 5GB)

## Troubleshooting

### Common Issues

**Server not responding:**
- Verify the server is online and accessible
- Check firewall settings
- Try a different network connection

**Permission denied:**
- Ensure write permissions to output directory
- Run with appropriate user privileges

**CFX.re server not found:**
- Verify the join code is correct
- Check if the server is still listed on CFX.re

**Large download times:**
- Some servers have extensive content
- Use a stable internet connection
- Consider dumping resources and streams separately

## Legal Notice

This tool is for educational and research purposes only. Always ensure you have proper authorization before dumping server content. Respect server owners' intellectual property and terms of service.

## Contributing

Contributions are welcome! Please feel free to submit issues, feature requests, or pull requests.

## License

This project is licensed under the MIT License - see the LICENSE file for details.

## Disclaimer

This tool is not affiliated with or endorsed by FiveM, Cfx.re, or Rockstar Games. Use at your own risk and responsibility.
```