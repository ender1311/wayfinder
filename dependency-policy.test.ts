import { describe, expect, test } from "bun:test";
import { existsSync, readFileSync } from "node:fs";

type PackageJson = {
  dependencies: Record<string, string>;
  devDependencies: Record<string, string>;
  overrides: Record<string, string>;
};

const packageJson = JSON.parse(
  readFileSync(new URL("./package.json", import.meta.url), "utf8"),
) as PackageJson;

describe("security dependency policy", () => {
  test("uses the patched Next.js and React Server Components dependency line", () => {
    expect(packageJson.dependencies.next).toBe("16.2.6");
    expect(packageJson.devDependencies["eslint-config-next"]).toBe("16.2.6");
    expect(packageJson.dependencies.react).toBe("19.2.6");
    expect(packageJson.dependencies["react-dom"]).toBe("19.2.6");
  });

  test("forces patched XML builder dependencies used by firebase-admin transitive storage code", () => {
    expect(packageJson.overrides["fast-xml-parser"]).toBe("^5.8.0");
    expect(packageJson.overrides["fast-xml-builder"]).toBe("^1.2.0");
  });

  test("forces patched protobuf dependencies used by firebase-admin transitive Firestore code", () => {
    expect(packageJson.overrides.protobufjs).toBe("^7.6.4");
    expect(packageJson.overrides["@protobufjs/utf8"]).toBe("^1.1.1");
  });

  test("forces patched gRPC and form-data dependencies used by firebase-admin transitive code", () => {
    expect(packageJson.overrides["@grpc/grpc-js"]).toBe("^1.14.4");
    expect(packageJson.overrides["form-data"]).toBe("^2.5.6");
  });

  test("forces patched js-yaml and Babel dependencies used by the lint toolchain", () => {
    expect(packageJson.dependencies["js-yaml"]).toBe("^4.2.0");
    expect(packageJson.overrides["js-yaml"]).toBe("^4.2.0");
    expect(packageJson.overrides["@babel/core"]).toBe("^7.29.7");
  });

  test("does not expose the obsolete unauthenticated plan collections migration route", () => {
    expect(
      existsSync(
        new URL(
          "./src/app/api/admin/plan-collections/migrate/route.ts",
          import.meta.url,
        ),
      ),
    ).toBe(false);
  });
});
