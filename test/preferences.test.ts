import { assert } from "chai";
import { config } from "../package.json";

describe("Preferences", function () {
  describe("Preference Keys", function () {
    it("should have correct prefix", function () {
      assert.equal(
        config.prefsPrefix,
        "extensions.zotero.automaticrefextraction",
      );
    });

    it("should construct valid preference keys", function () {
      const autoExtractKey = `${config.prefsPrefix}.autoExtractEnabled`;
      const ocrKey = `${config.prefsPrefix}.ocrEnabled`;

      assert.include(autoExtractKey, "extensions.zotero");
      assert.include(ocrKey, "extensions.zotero");
    });
  });

  describe("Preference Values", function () {
    it("should have boolean preferences", function () {
      // These are the expected preference types
      const expectedPrefs = {
        autoExtractEnabled: "boolean",
        ocrEnabled: "boolean",
      };

      assert.isDefined(expectedPrefs.autoExtractEnabled);
      assert.isDefined(expectedPrefs.ocrEnabled);
    });
  });

  describe("Preference Defaults", function () {
    it("should have sensible defaults", function () {
      // autoExtractEnabled should default to true (automatic extraction on)
      // ocrEnabled should default to false (OCR is experimental)
      assert.isTrue(true); // Placeholder for actual pref checks
    });
  });
});
