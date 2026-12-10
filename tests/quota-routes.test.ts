import assert from "node:assert/strict";
import { beforeEach, describe, it, mock } from "node:test";

let mockUser: { id: string; email: string } | null = {
  id: "user-1",
  email: "alice@example.com",
};

let userQuota = BigInt(1000);
let preCheckUsedBytes = 0;
let txUsedBytes = 0;
let savedPaths: string[] = [];
let deletedPaths: string[] = [];
let createdFiles: unknown[] = [];
let createdVersions: unknown[] = [];
let mockEditableFile: {
  id: string;
  name: string;
  ownerId: string;
  version: number;
} | null = null;

class MockPrismaClientKnownRequestError extends Error {
  code: string;
  constructor(message: string, code: string) {
    super(message);
    this.code = code;
  }
}

const mockPrisma = {
  user: {
    findUnique: async () => ({ storageQuota: userQuota }),
  },
  fileVersion: {
    aggregate: async () => ({ _sum: { size: preCheckUsedBytes } }),
  },
  folder: {
    findFirst: async () => null,
  },
  file: {
    create: async () => {
      throw new Error("Should run via transaction");
    },
    findMany: async () => [],
    findFirst: async () => null,
    delete: async () => ({}),
  },
  $transaction: async <T>(fn: (tx: unknown) => Promise<T>) => {
    const tx = {
      user: {
        update: async () => ({ storageQuota: userQuota }),
      },
      fileVersion: {
        aggregate: async () => ({ _sum: { size: txUsedBytes } }),
        create: async ({ data }: { data: unknown }) => {
          createdVersions.push(data);
          return data;
        },
      },
      file: {
        create: async ({ data }: { data: Record<string, unknown> }) => {
          const created = {
            id: "file-1",
            name: data.name,
            mimeType: data.mimeType,
            size: data.size,
            version: 1,
            createdAt: new Date("2026-12-10T10:00:00Z"),
            folderId: data.folderId ?? null,
          };
          createdFiles.push(created);
          return created;
        },
        update: async ({ data }: { data: Record<string, unknown> }) => ({
          id: mockEditableFile?.id ?? "file-1",
          name: data.name,
          mimeType: data.mimeType,
          size: data.size,
          version: data.version,
          createdAt: new Date("2026-12-10T10:00:00Z"),
          updatedAt: new Date("2026-12-10T10:05:00Z"),
        }),
      },
    };
    return fn(tx);
  },
};

mock.module("@/lib/current-user", {
  namedExports: {
    getCurrentUser: async () => mockUser,
  },
});

mock.module("@/lib/prisma", {
  namedExports: { prisma: mockPrisma },
});

mock.module("@/lib/storage", {
  namedExports: {
    saveFile: async () => {
      const path = `uuid-${savedPaths.length + 1}`;
      savedPaths.push(path);
      return path;
    },
    deleteStoredFile: async (storagePath: string) => {
      deletedPaths.push(storagePath);
    },
  },
});

mock.module("@/lib/file-access", {
  namedExports: {
    findEditableFile: async () => mockEditableFile,
    findAccessibleFile: async () => mockEditableFile,
  },
});

mock.module("@/generated/prisma/client", {
  namedExports: {
    Prisma: {
      PrismaClientKnownRequestError: MockPrismaClientKnownRequestError,
    },
  },
});

const { GET: getStorage } = await import("@/app/api/storage/route");
const { POST: uploadFile } = await import("@/app/api/files/route");
const { POST: uploadVersion } = await import("@/app/api/files/[id]/versions/route");

function makeUploadRequest(fileName: string, content: string, mimeType = "text/plain") {
  const formData = new FormData();
  formData.append("file", new File([content], fileName, { type: mimeType }));
  return new Request("http://localhost/api/files", {
    method: "POST",
    body: formData,
  });
}

describe("API quota de stockage", () => {
  beforeEach(() => {
    mockUser = { id: "user-1", email: "alice@example.com" };
    userQuota = BigInt(1000);
    preCheckUsedBytes = 0;
    txUsedBytes = 0;
    savedPaths = [];
    deletedPaths = [];
    createdFiles = [];
    createdVersions = [];
    mockEditableFile = {
      id: "file-1",
      name: "notes.txt",
      ownerId: "user-1",
      version: 1,
    };
  });

  it("GET /api/storage retourne 401 si non authentifié", async () => {
    mockUser = null;
    const res = await getStorage();
    assert.equal(res.status, 401);
  });

  it("GET /api/storage retourne l'espace utilisé et disponible", async () => {
    userQuota = BigInt(1000);
    preCheckUsedBytes = 250;

    const res = await getStorage();
    assert.equal(res.status, 200);
    const body = await res.json();
    assert.deepEqual(body, {
      usedBytes: 250,
      quotaBytes: 1000,
      remainingBytes: 750,
      percentage: 25,
    });
  });

  it("POST /api/files refuse l'upload avant écriture disque si le quota est dépassé", async () => {
    userQuota = BigInt(100);
    preCheckUsedBytes = 90;
    txUsedBytes = 90;

    const res = await uploadFile(makeUploadRequest("doc.txt", "12345678901")); // 11 octets
    assert.equal(res.status, 413);
    const body = await res.json();
    assert.equal(body.code, "QUOTA_EXCEEDED");
    assert.equal(savedPaths.length, 0);
    assert.equal(createdFiles.length, 0);
  });

  it("POST /api/files nettoie le fichier disque si un envoi concurrent dépasse le quota en transaction", async () => {
    userQuota = BigInt(100);
    preCheckUsedBytes = 50; // pré-vérification OK
    txUsedBytes = 95; // un autre upload est passé entre-temps

    const res = await uploadFile(makeUploadRequest("doc.txt", "1234567890")); // 10 octets
    assert.equal(res.status, 413);
    const body = await res.json();
    assert.equal(body.code, "QUOTA_EXCEEDED");
    assert.deepEqual(savedPaths, ["uuid-1"]);
    assert.deepEqual(deletedPaths, ["uuid-1"]);
    assert.equal(createdFiles.length, 0);
  });

  it("POST /api/files crée le fichier si le quota est suffisant", async () => {
    userQuota = BigInt(100);
    preCheckUsedBytes = 80;
    txUsedBytes = 80;

    const res = await uploadFile(makeUploadRequest("doc.txt", "1234567890")); // 10 octets
    assert.equal(res.status, 201);
    assert.equal(savedPaths.length, 1);
    assert.equal(deletedPaths.length, 0);
    assert.equal(createdFiles.length, 1);
  });

  it("POST /api/files/[id]/versions refuse une nouvelle version si le quota du propriétaire est dépassé", async () => {
    userQuota = BigInt(100);
    preCheckUsedBytes = 95;
    txUsedBytes = 95;

    const res = await uploadVersion(makeUploadRequest("notes.txt", "123456"), {
      params: Promise.resolve({ id: "file-1" }),
    });
    assert.equal(res.status, 413);
    const body = await res.json();
    assert.equal(body.code, "QUOTA_EXCEEDED");
    assert.equal(savedPaths.length, 0);
    assert.equal(createdVersions.length, 0);
  });

  it("POST /api/files/[id]/versions nettoie le disque si la transaction détecte un dépassement concurrent", async () => {
    userQuota = BigInt(100);
    preCheckUsedBytes = 50;
    txUsedBytes = 98;

    const res = await uploadVersion(makeUploadRequest("notes.txt", "123456"), {
      params: Promise.resolve({ id: "file-1" }),
    });
    assert.equal(res.status, 413);
    assert.deepEqual(savedPaths, ["uuid-1"]);
    assert.deepEqual(deletedPaths, ["uuid-1"]);
    assert.equal(createdVersions.length, 0);
  });

  it("POST /api/files/[id]/versions publie la nouvelle version quand le quota est respecté", async () => {
    userQuota = BigInt(100);
    preCheckUsedBytes = 50;
    txUsedBytes = 50;

    const res = await uploadVersion(makeUploadRequest("notes.txt", "bonjour"), {
      params: Promise.resolve({ id: "file-1" }),
    });
    assert.equal(res.status, 201);
    const body = await res.json();
    assert.equal(body.version, 2);
    assert.equal(createdVersions.length, 1);
    assert.equal(deletedPaths.length, 0);
  });
});
