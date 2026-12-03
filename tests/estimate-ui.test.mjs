import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { runInNewContext } from "node:vm";
import test from "node:test";
import ts from "typescript";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import * as rules from "../src/lib/estimate-rules.ts";

const require = createRequire(import.meta.url);
function load(name) {
  const sandbox = {
    exports: {},
    require(dependency) {
      if (dependency === "next/link") return { default: "a" };
      if (dependency === "next/image")
        return { default: ({ src, alt }) => React.createElement("img", { src, alt }) };
      if (dependency.endsWith("estimate-rules")) return rules;
      if (dependency === "./EstimateField") return load("EstimateField");
      return require(dependency);
    },
  };
  const source = ts.transpileModule(
    readFileSync(new URL(`../src/components/estimate/${name}.tsx`, import.meta.url), "utf8"),
    {
      compilerOptions: {
        module: ts.ModuleKind.CommonJS,
        target: ts.ScriptTarget.ES2022,
        jsx: ts.JsxEmit.ReactJSX,
      },
    },
  ).outputText;
  runInNewContext(source, sandbox);
  return sandbox.exports;
}
const render = (name, props) =>
  renderToStaticMarkup(React.createElement(load(name).default, props));

test("shared fields preserve floating labels, mobile textarea and detailed field constraints", () => {
  const compact = render("EstimateField", {
    variant: "compact",
    name: "manager",
    label: "Manager",
    hint: "Name",
    required: true,
  });
  assert.match(compact, /name="manager"/);
  assert.match(compact, /required=""/);
  assert.match(compact, /aria-label="Manager"/);
  assert.match(compact, /placeholder=" "/);
  const mobile = render("EstimateField", {
    variant: "mobile",
    as: "textarea",
    name: "message",
    label: "Message",
    required: true,
    rows: 3,
    maxLength: rules.estimateLimits.message,
  });
  assert.match(mobile, /<textarea/);
  assert.match(mobile, /rows="3"/);
  assert.match(mobile, /maxLength="3000"/);
  const detailed = render("EstimateField", {
    variant: "detailed",
    name: "phone",
    type: "tel",
    label: "Phone",
    required: true,
    maxLength: rules.estimateLimits.phone,
  });
  assert.match(detailed, /maxLength="30"/);
  assert.match(detailed, /autoComplete="tel"/);
});

test("category layouts preserve the category payload for select and radio controls", () => {
  const mobile = render("EstimateCategorySelect", { variant: "mobile" });
  assert.match(mobile, /<select[^>]*name="category"/);
  assert.match(mobile, /value=""[^>]*selected/);
  const detailed = render("EstimateCategorySelect", {
    variant: "detailed",
    value: rules.estimateCategories[0],
    onChange() {},
    disabled: true,
  });
  assert.equal((detailed.match(/type="radio"/g) || []).length, rules.estimateCategories.length);
  assert.match(detailed, /<fieldset[^>]*disabled=""/);
  assert.match(detailed, /checked=""/);
});

test("every form variant retains required consent and a safe privacy link", () => {
  for (const variant of ["compact", "mobile", "detailed"]) {
    const html = render("EstimatePrivacyConsent", { variant });
    assert.match(html, /name="privacy"/);
    assert.match(html, /required=""/);
    assert.match(html, /href="\/privacy"/);
    assert.match(html, /target="_blank"/);
    assert.match(html, /rel="noopener noreferrer"/);
  }
  const honeypot = render("EstimateHoneypot", {});
  assert.match(honeypot, /name="website"/);
  assert.match(honeypot, /tabindex="-1"/);
  assert.match(honeypot, /autoComplete="off"/);
  assert.match(honeypot, /aria-hidden="true"/);
});

test("status announcement variants keep their live regions and never inject notice HTML", () => {
  assert.equal(
    render("EstimateSubmitStatus", { variant: "detailed", status: "idle", notice: "" }),
    "",
  );
  const html = render("EstimateSubmitStatus", {
    variant: "detailed",
    status: "error",
    notice: "<script>unsafe</script>",
  });
  assert.match(html, /role="alert"/);
  assert.match(html, /aria-live="assertive"/);
  assert.ok(!html.includes("<script>"));
  assert.match(
    render("EstimateSubmitStatus", { variant: "mobile", status: "success", notice: "Received" }),
    /role="status"/,
  );
});
