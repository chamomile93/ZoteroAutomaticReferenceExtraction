# Release Guide

This document explains how to create releases for the Zotero Automatic Reference Extraction plugin.

## Prerequisites

- Ensure all changes are committed and pushed
- Run tests: `npm test`
- Run linting: `npm run lint:check`
- Build the plugin: `npm run build`
- Verify the build succeeds without errors

## Creating a Release

The release process is automated via GitHub Actions. To create a release:

1. **Update the version** in `package.json` (if needed):

   ```json
   "version": "0.1.0"
   ```

2. **Create and push a version tag**:

   ```bash
   git tag v0.1.0
   git push origin v0.1.0
   ```

3. **Automated workflow**:
   - The `.github/workflows/release.yml` workflow will trigger automatically
   - It will build the plugin
   - Create a GitHub release with the XPI file attached
   - Generate update manifests (update.json and update-beta.json)

## Release Workflow Details

The release workflow (`.github/workflows/release.yml`):

- Triggers on tags matching `v**` pattern
- Uses the reusable workflow from `zotero-plugin-dev/workflows`
- Runs `npm run build` to build the plugin
- Runs `npm run release` to prepare release artifacts
- Creates a GitHub release with the built XPI file

## Release Artifacts

Each release includes:

- **XPI file**: `automatic-reference-extraction.xpi` - The installable plugin file
- **update.json**: Update manifest for stable releases
- **update-beta.json**: Update manifest for beta releases

## First Release (v0.1.0)

To create the first release for this repository:

```bash
# Ensure you're on the main branch with all changes merged
git checkout main
git pull origin main

# Create and push the v0.1.0 tag
git tag -a v0.1.0 -m "Release version 0.1.0 - Initial release"
git push origin v0.1.0
```

The GitHub Actions workflow will automatically:

1. Build the plugin
2. Create a GitHub release
3. Upload the XPI file and update manifests
4. Make the release available on the Releases page

## Version Numbering

This project follows semantic versioning (SEMVER):

- **Major** (x.0.0): Breaking changes
- **Minor** (0.x.0): New features, backwards compatible
- **Patch** (0.0.x): Bug fixes, backwards compatible

Beta versions use the format: `0.1.0-beta.1`

## Troubleshooting

If the release workflow fails:

1. Check the Actions tab in GitHub for error logs
2. Ensure the build passes locally: `npm run build`
3. Verify all required permissions are set in the workflow
4. Check that the `GITHUB_TOKEN` has write permissions for contents, issues, and pull requests
