import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import test from "node:test";
import ts from "typescript";
import * as policy from "../src/lib/image-variant-policy.ts";
import { imageHash } from "../src/lib/create-image-variants.ts";

const key = "a83d4348-41b8-4a22-a6f0-3bec6e1fea81.png";
const original = Buffer.from("original");
const bytes = Buffer.from("display-webp");
const hash = imageHash(bytes);
const prefix = policy.imageVariantPrefix("project", key);
const variantKey = `${prefix}640-${hash}.webp`;
const manifest = {
  version: policy.IMAGE_VARIANT_VERSION,
  sourceHash: imageHash(original),
  variants: [{ width: 640, height: 400, bytes: bytes.length, hash, key: variantKey }],
};
function storage() {
  const objects = new Map();
  const calls = [];
  let failPut = false;
  class Get {
    constructor(input) {
      this.input = input;
    }
  }
  class Put {
    constructor(input) {
      this.input = input;
    }
  }
  class Delete {
    constructor(input) {
      this.input = input;
    }
  }
  class Client {
    async send(command) {
      const input = command.input;
      calls.push({ command: command.constructor.name, ...input });
      if (command instanceof Get) {
        if (!objects.has(input.Key)) throw Object.assign(new Error(), { name: "NoSuchKey" });
        return { Body: { transformToByteArray: async () => objects.get(input.Key) } };
      }
      if (command instanceof Put) {
        if (failPut) throw new Error("Unavailable");
        if (input.IfNoneMatch && objects.has(input.Key))
          throw Object.assign(new Error(), { name: "PreconditionFailed" });
        objects.set(input.Key, Buffer.from(input.Body));
      }
      if (command instanceof Delete) objects.delete(input.Key);
      return {};
    }
  }
  const sandbox = {
    exports: {},
    Buffer,
    process: { env: { PROJECTS_IMAGES_BUCKET: "test", PROJECTS_AWS_REGION: "test" } },
    require(name) {
      if (name === "server-only") return {};
      if (name === "@aws-sdk/client-s3")
        return {
          S3Client: Client,
          GetObjectCommand: Get,
          PutObjectCommand: Put,
          DeleteObjectCommand: Delete,
        };
      if (name === "@aws-sdk/s3-request-presigner")
        return {
          getSignedUrl: async (_client, command, options) => {
            calls.push({ signed: command.input, options });
            return "https://images.example.com/signed.webp";
          },
        };
      if (name === "./image-variant-policy") return policy;
      if (name === "./create-image-variants")
        return {
          imageHash,
          createImageVariants: async () => ({ manifest, files: [{ key: variantKey, bytes }] }),
        };
      throw new Error(name);
    },
  };
  runInNewContext(
    ts.transpileModule(
      readFileSync(new URL("../src/lib/image-variants-s3.ts", import.meta.url), "utf8"),
      { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } },
    ).outputText,
    sandbox,
  );
  return {
    api: sandbox.exports,
    calls,
    objects,
    setFailPut(value) {
      failPut = value;
    },
  };
}

test("only a fully prepared private image becomes ready; retries never overwrite an original", async () => {
  const store = storage();
  assert.equal(await store.api.projectImageVariantUrl(key, 960), null);
  store.setFailPut(true);
  await assert.rejects(store.api.prepareProjectImageVariants(original, key));
  assert.equal(store.objects.has(`${prefix}manifest.json`), false);
  store.setFailPut(false);
  await store.api.prepareProjectImageVariants(original, key);
  assert.ok(store.objects.has(variantKey));
  const writes = store.calls.filter((call) => call.command === "Put");
  assert.ok(writes.every((call) => call.Key.startsWith(prefix)));
  assert.equal(writes.at(-1).Key, `${prefix}manifest.json`);
  assert.equal(
    await store.api.projectImageVariantUrl(key, 2560),
    "https://images.example.com/signed.webp",
  );
  const signed = store.calls.find((call) => call.signed);
  assert.equal(signed.signed.Key, variantKey);
  assert.equal(signed.options.expiresIn, 60);
  assert.equal(signed.signed.ResponseContentType, "image/webp");
  const before = writes.length;
  await store.api.prepareProjectImageVariants(original, key);
  assert.equal(store.calls.filter((call) => call.command === "Put").length, before + 2);
  assert.deepEqual(store.objects.get(variantKey), bytes);
  await store.api.deleteProjectImageVariants(key);
  assert.equal(store.objects.size, 0);
});

test("a manifest cannot sign an unrelated object or an original", async () => {
  const store = storage();
  store.objects.set(
    `${prefix}manifest.json`,
    Buffer.from(
      JSON.stringify({
        ...manifest,
        variants: [{ ...manifest.variants[0], key: `projects/${key}` }],
      }),
    ),
  );
  await assert.rejects(store.api.projectImageVariantUrl(key, 960));
  assert.equal(
    store.calls.some((call) => call.signed),
    false,
  );
});
