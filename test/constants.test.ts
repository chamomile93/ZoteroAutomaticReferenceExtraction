import { assert } from "chai";
import {
  USER_AGENT,
  API_RATE_LIMIT_DELAY_MS,
  PDF_INDEXING_MAX_ATTEMPTS,
  PDF_INDEXING_POLL_DELAY_MS,
  MIN_REFERENCE_LENGTH,
} from "../src/utils/constants";

describe("Constants", function () {
  describe("USER_AGENT", function () {
    it("should be defined", function () {
      assert.isDefined(USER_AGENT);
    });

    it("should include plugin name", function () {
      assert.include(USER_AGENT, "ZoteroAutomaticReferenceExtraction");
    });

    it("should include version number", function () {
      assert.match(USER_AGENT, /\/\d+\.\d+\.\d+/);
    });
  });

  describe("API_RATE_LIMIT_DELAY_MS", function () {
    it("should be a positive number", function () {
      assert.isNumber(API_RATE_LIMIT_DELAY_MS);
      assert.isAbove(API_RATE_LIMIT_DELAY_MS, 0);
    });
  });

  describe("PDF_INDEXING_MAX_ATTEMPTS", function () {
    it("should be a positive integer", function () {
      assert.isNumber(PDF_INDEXING_MAX_ATTEMPTS);
      assert.isAbove(PDF_INDEXING_MAX_ATTEMPTS, 0);
      assert.equal(PDF_INDEXING_MAX_ATTEMPTS % 1, 0);
    });
  });

  describe("PDF_INDEXING_POLL_DELAY_MS", function () {
    it("should be a positive number", function () {
      assert.isNumber(PDF_INDEXING_POLL_DELAY_MS);
      assert.isAbove(PDF_INDEXING_POLL_DELAY_MS, 0);
    });
  });

  describe("MIN_REFERENCE_LENGTH", function () {
    it("should be a positive integer", function () {
      assert.isNumber(MIN_REFERENCE_LENGTH);
      assert.isAbove(MIN_REFERENCE_LENGTH, 0);
      assert.equal(MIN_REFERENCE_LENGTH % 1, 0);
    });

    it("should be a reasonable minimum length", function () {
      // References shorter than 10 characters are likely too short
      assert.isAtLeast(MIN_REFERENCE_LENGTH, 10);
      // References requiring more than 50 characters might be too restrictive
      assert.isAtMost(MIN_REFERENCE_LENGTH, 50);
    });
  });
});
