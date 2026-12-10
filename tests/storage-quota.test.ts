import assert from "node:assert/strict";
import { beforeEach, describe, it, mock } from "node:test";
import { DEFAULT_STORAGE_QUOTA_BYTES } from "../src/lib/format-size";

let currentQuota = BigInt(DEFAULT_STORAGE_QUOTA_BYTES);
let currentUsedBytes = 0;

const mockPrisma = {
  user: {
    findUnique: async () => ({ storageQuota: currentQuota }),
  },
  fileVersion: {
    aggregate: async () => ({ _sum: { size: currentUsedBytes } }),
  },
  $transaction: async <T>(fn: (tx: unknown) => Promise<T>) => {
    const tx = {
      user: {
        update: async () => ({ storageQuota: currentQuota }),
      },
      fileVersion: {
        aggregate: async () => ({ _sum: { size: currentUsedBytes } }),
      },
    };
    return fn(tx);
  },
};

mock.module("@/lib/prisma", {
  namedExports: { prisma: mockPrisma },
});

const {
  checkStorageQuota,
  getUserStorageInfo,
  QuotaExceededError,
  withStorageQuotaReservation,
} = await import("@/lib/storage-quota");

describe("storage-quota", () => {
  beforeEach(() => {
    currentQuota = BigInt(DEFAULT_STORAGE_QUOTA_BYTES);
    currentUsedBytes = 0;
  });

  it("retourne le quota par défaut de 1 Go et l'espace disponible", async () => {
    currentUsedBytes = 200 * 1024 * 1024;
    const info = await getUserStorageInfo("user-1");

    assert.equal(info.quotaBytes, DEFAULT_STORAGE_QUOTA_BYTES);
    assert.equal(info.usedBytes, 200 * 1024 * 1024);
    assert.equal(info.remainingBytes, DEFAULT_STORAGE_QUOTA_BYTES - 200 * 1024 * 1024);
  });

  it("autorise un upload qui tient exactement dans le quota restant", async () => {
    currentQuota = BigInt(1000);
    currentUsedBytes = 400;

    const ok = await checkStorageQuota("user-1", 600);
    assert.equal(ok.allowed, true);

    const overflow = await checkStorageQuota("user-1", 601);
    assert.equal(overflow.allowed, false);
  });

  it("exécute la callback de transaction si le quota est respecté", async () => {
    currentQuota = BigInt(1024);
    currentUsedBytes = 500;

    const result = await withStorageQuotaReservation("user-1", 524, async () => "created");
    assert.equal(result, "created");
  });

  it("lève QuotaExceededError dans la transaction si le quota est dépassé", async () => {
    currentQuota = BigInt(1024);
    currentUsedBytes = 900;

    await assert.rejects(
      () => withStorageQuotaReservation("user-1", 200, async () => "should-not-run"),
      (err: unknown) => {
        assert.ok(err instanceof QuotaExceededError);
        assert.equal(err.info.remainingBytes, 124);
        assert.equal(err.requestedBytes, 200);
        assert.match(err.message, /Quota de stockage dépassé/);
        return true;
      }
    );
  });
});
