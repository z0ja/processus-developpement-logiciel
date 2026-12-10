import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { MAX_FILE_SIZE_BYTES, validateUploadedFile } from "../src/lib/file-validation";

describe("validateUploadedFile", () => {
  it("accepte un fichier valide (extension et MIME autorisés)", () => {
    const result = validateUploadedFile({
      name: "rapport.pdf",
      size: 1024,
      type: "application/pdf",
    });
    assert.deepEqual(result, { valid: true });
  });

  it("accepte un type MIME générique application/octet-stream si l'extension est autorisée", () => {
    const result = validateUploadedFile({
      name: "notes.txt",
      size: 100,
      type: "application/octet-stream",
    });
    assert.deepEqual(result, { valid: true });
  });

  it("refuse un fichier vide", () => {
    const result = validateUploadedFile({
      name: "vide.txt",
      size: 0,
      type: "text/plain",
    });
    assert.equal(result.valid, false);
    if (!result.valid) {
      assert.equal(result.status, 400);
    }
  });

  it("refuse un fichier dépassant la taille maximale autorisée", () => {
    const result = validateUploadedFile({
      name: "gros.zip",
      size: MAX_FILE_SIZE_BYTES + 1,
      type: "application/zip",
    });
    assert.equal(result.valid, false);
    if (!result.valid) {
      assert.equal(result.status, 413);
    }
  });

  it("refuse une extension interdite ou absente", () => {
    const exeResult = validateUploadedFile({
      name: "virus.exe",
      size: 100,
      type: "application/octet-stream",
    });
    assert.equal(exeResult.valid, false);
    if (!exeResult.valid) {
      assert.equal(exeResult.status, 415);
    }

    const noExtResult = validateUploadedFile({
      name: "README",
      size: 100,
      type: "text/plain",
    });
    assert.equal(noExtResult.valid, false);
    if (!noExtResult.valid) {
      assert.equal(noExtResult.status, 415);
    }
  });

  it("refuse un type MIME non autorisé", () => {
    const result = validateUploadedFile({
      name: "script.txt",
      size: 100,
      type: "application/x-msdownload",
    });
    assert.equal(result.valid, false);
    if (!result.valid) {
      assert.equal(result.status, 415);
    }
  });
});
