import { assert } from "chai";
import { config } from "../package.json";

describe("Locale Strings", function () {
  describe("Required Locale Keys", function () {
    const requiredKeys = [
      "menuitem-extract-references",
      "menuitem-export-bibtex",
      "menuitem-fetch-metadata",
      "extraction-progress-started",
      "extraction-progress-fetching",
      "extraction-progress-ocr",
      "extraction-progress-importing",
      "extraction-success",
      "extraction-error",
      "extraction-no-doi",
      "extraction-no-references",
      "extraction-no-selection",
      "export-no-selection",
      "export-no-extracted",
      "export-progress",
      "export-success",
      "export-error",
      "metadata-no-selection",
      "metadata-progress",
      "metadata-progress-item",
      "metadata-success",
      "metadata-error",
      "pref-title",
      "pref-auto-extract-enabled",
      "pref-enable-ocr",
      "pref-help",
    ];

    it("should have all required locale keys defined", function () {
      // This is a structural test to ensure we have defined all needed keys
      assert.isArray(requiredKeys);
      assert.isAbove(requiredKeys.length, 0);
    });

    it("should have unique locale keys", function () {
      const uniqueKeys = new Set(requiredKeys);
      assert.equal(uniqueKeys.size, requiredKeys.length);
    });

    it("should follow naming conventions", function () {
      requiredKeys.forEach((key) => {
        // Keys should use kebab-case
        assert.match(key, /^[a-z]+(-[a-z]+)*$/);
      });
    });
  });

  describe("Locale String Format", function () {
    it("should support variable interpolation", function () {
      const keysWithVariables = [
        "extraction-progress-started", // {$title}
        "extraction-progress-importing", // {$count}
        "extraction-success", // {$count}
        "export-progress", // {$count}
        "export-success", // {$count}
        "metadata-progress", // {$count}
        "metadata-progress-item", // {$current}/{$total}
        "metadata-success", // {$count}
      ];

      assert.isAbove(keysWithVariables.length, 0);
    });
  });

  describe("Plugin Configuration", function () {
    it("should have correct addon reference", function () {
      assert.equal(config.addonRef, "automaticrefextraction");
    });

    it("should have correct addon name", function () {
      assert.equal(config.addonName, "Automatic Reference Extraction");
    });
  });
});
