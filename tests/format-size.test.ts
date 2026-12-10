import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  buildStorageQuotaInfo,
  DEFAULT_STORAGE_QUOTA_BYTES,
  formatStorageSize,
} from "../src/lib/format-size";

describe("format-size", () => {
  it("définit le quota par défaut à 1 Go (1024^3 octets)", () => {
    assert.equal(DEFAULT_STORAGE_QUOTA_BYTES, 1024 * 1024 * 1024);
    assert.equal(DEFAULT_STORAGE_QUOTA_BYTES, 1_073_741_824);
  });

  it("formate correctement les tailles en o, Ko, Mo et Go", () => {
    assert.equal(formatStorageSize(0), "0 o");
    assert.equal(formatStorageSize(512), "512 o");
    assert.equal(formatStorageSize(1023), "1023 o");
    assert.equal(formatStorageSize(1024), "1.0 Ko");
    assert.equal(formatStorageSize(1536), "1.5 Ko");
    assert.equal(formatStorageSize(1024 * 1024), "1.0 Mo");
    assert.equal(formatStorageSize(5 * 1024 * 1024), "5.0 Mo");
    assert.equal(formatStorageSize(DEFAULT_STORAGE_QUOTA_BYTES), "1.0 Go");
    assert.equal(formatStorageSize(2.5 * 1024 * 1024 * 1024), "2.5 Go");
  });

  it("calcule les statistiques de quota de stockage", () => {
    const info = buildStorageQuotaInfo(256 * 1024 * 1024, DEFAULT_STORAGE_QUOTA_BYTES);
    assert.equal(info.usedBytes, 256 * 1024 * 1024);
    assert.equal(info.quotaBytes, DEFAULT_STORAGE_QUOTA_BYTES);
    assert.equal(info.remainingBytes, 768 * 1024 * 1024);
    assert.equal(info.percentage, 25);
  });

  it("borne les valeurs négatives à 0 et le pourcentage à 100 %", () => {
    const overQuota = buildStorageQuotaInfo(2 * 1024 * 1024, 1024 * 1024);
    assert.equal(overQuota.remainingBytes, 0);
    assert.equal(overQuota.percentage, 100);

    const negative = buildStorageQuotaInfo(-100, -50);
    assert.equal(negative.usedBytes, 0);
    assert.equal(negative.quotaBytes, 0);
    assert.equal(negative.remainingBytes, 0);
    assert.equal(negative.percentage, 100);
  });

  it("arrondit le pourcentage à une décimale", () => {
    const info = buildStorageQuotaInfo(1, 3);
    assert.equal(info.percentage, 33.3);
  });
});
