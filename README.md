# Zotero Automatic Reference Extraction

[![zotero target version](https://img.shields.io/badge/Zotero-7-green?style=flat-square&logo=zotero&logoColor=CC2936)](https://www.zotero.org)
[![Using Zotero Plugin Template](https://img.shields.io/badge/Using-Zotero%20Plugin%20Template-blue?style=flat-square&logo=github)](https://github.com/windingwind/zotero-plugin-template)

A Zotero plugin that automatically extracts and imports references from articles added to your library.

## Features

- **Automatic Extraction**: When you add a new article to your Zotero library, the plugin automatically extracts all references cited by that article
- **Manual Extraction**: Extract references on-demand via right-click context menu
- **Smart Duplicate Detection**: Prevents importing references that already exist in your library
- **Progress Tracking**: Real-time notifications showing extraction progress
- **Configurable**: Enable or disable automatic extraction in preferences

## How It Works

1. When you add an article with a DOI to your Zotero library
2. The plugin queries multiple citation databases to fetch all references cited by that article:
   - [OpenCitations](https://opencitations.net/) (primary)
   - [Crossref API](https://www.crossref.org/) (fallback)
   - [Semantic Scholar API](https://www.semanticscholar.org/) (fallback)
3. Each reference is imported into your library using Zotero's built-in DOI translator
4. Extracted references are tagged with `auto-extracted-reference` for easy identification
5. The source article is tagged with `ref-extraction-completed` to avoid duplicate processing

## Installation

> **Note**: The first release is in progress. Once published, installation instructions will work as described below.

1. Download the latest `.xpi` file from the [Releases](../../releases) page
2. In Zotero, go to Tools → Add-ons
3. Click the gear icon → Install Add-on From File
4. Select the downloaded `.xpi` file
5. Restart Zotero

For maintainers: See [RELEASE.md](RELEASE.md) for instructions on creating releases.

## Usage

### Automatic Extraction

By default, the plugin automatically extracts references when you add new items. To configure this:

1. Go to Edit → Preferences → Automatic Reference Extraction
2. Check or uncheck "Automatically extract references when adding new items"

### Manual Extraction

To extract references from existing items:

1. Select one or more items in your library
2. Right-click and choose "Extract References"
3. The plugin will extract references from all selected items

## Requirements

- Articles must have a DOI for reference extraction to work
- Internet connection required to query citation databases

## Limitations

- Only works with articles that have DOIs
- Reference availability depends on database coverage (the plugin tries multiple sources)
- Some references may not have DOIs and cannot be imported automatically

## Development

This plugin is built using the [Zotero Plugin Template](https://github.com/windingwind/zotero-plugin-template).

### Build

```bash
npm install
npm run build
```

### Development Mode

```bash
npm start
```

This will start Zotero with the plugin loaded and watch for changes.

## Contributing

Contributions are welcome! Please feel free to submit a Pull Request.

## License

This project is licensed under the AGPL-3.0 License - see the [LICENSE](LICENSE) file for details.

## Acknowledgments

- Built with [Zotero Plugin Template](https://github.com/windingwind/zotero-plugin-template)
- Uses [OpenCitations API](https://opencitations.net/) for reference data
- Powered by [Zotero Plugin Toolkit](https://github.com/windingwind/zotero-plugin-toolkit)
