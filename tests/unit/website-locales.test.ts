import { describe, expect, it } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { corporatePaths, languageAlternates, localizedPath } from "../../lib/website/locales";
import { localizeTree } from "../../lib/website/localize";
import { localizedDocument } from "../../lib/sanity/localize";
import { schemas } from "../../lib/sanity/schemas";

describe("corporate language routing", () => {
  it("round trips every corporate route without duplicating the prefix", () => {
    for (const path of corporatePaths) {
      const tr = localizedPath(path, "tr");
      expect(localizedPath(tr, "tr")).toBe(tr);
      expect(localizedPath(tr, "en")).toBe(path);
      expect(languageAlternates(path)?.["tr-TR"]).toBe(tr);
    }
  });
  it("preserves queries, fragments, publications and external links", () => {
    expect(localizedPath("/services/budget-planning#budget-planning", "tr")).toBe("/tr/services/financial-performance-intelligence#budget-planning");
    expect(localizedPath("/tr/cozumler/ibm-planning-analytics", "en")).toBe("/services/financial-performance-intelligence");
    expect(localizedPath("/insights/articles?page=2", "tr")).toBe("/tr/insights/articles?page=2");
    expect(localizedPath("/insights/articles/an-original-publication", "tr")).toBe("/insights/articles/an-original-publication");
    expect(localizedPath("https://example.com/path", "tr")).toBe("https://example.com/path");
    expect(localizedPath("/docs/privacy.pdf", "tr")).toBe("/docs/privacy.pdf");
  });
  it("renders translated copy and routes while preserving source language and language controls", () => {
    const tree = createElement("div", {}, createElement("h1", {}, "Services"), createElement("a", { href: "/contact" }, "Contact"), createElement("article", { lang: "en" }, "Services"), createElement("a", { href: "/contact", "data-no-localize": true }, "ENG"));
    const markup = renderToStaticMarkup(localizeTree(tree, "tr"));
    expect(markup).toContain('href="/tr/contact"');
    expect(markup).toContain('<article lang="en">Services</article>');
    expect(markup).toContain('href="/contact" data-no-localize="true">ENG');
    expect(markup).not.toContain("<h1>Services</h1>");
  });
});

describe("client component references", () => {
  it("does not inspect or stringify client component types during server rendering", () => {
    function ClientReference(props: { children?: string }) { return props.children || null; }
    ClientReference.toString = () => { throw new Error("Client reference must remain opaque"); };
    const node = createElement(ClientReference, {}, "Services");
    expect(() => localizeTree(node, "tr")).not.toThrow();
  });
});

describe("Sanity bilingual content", () => {
  it("uses editable TR values and retains English and shared data", () => {
    const record = { title: "English title", description: "English description", image: "shared-image", tr: { title: "Türkçe başlık", description: "" } };
    expect(localizedDocument(record, ["title", "description"], "en")).toBe(record);
    expect(localizedDocument(record, ["title", "description"], "tr")).toMatchObject({ title: "Türkçe başlık", description: "English description", image: "shared-image" });
  });
  it("exposes both languages without renaming existing CMS fields", () => {
    for (const name of ["successStory", "teamMember", "partner", "jobPosting"]) {
      const schema = schemas.find((schema) => schema.name === name)!;
      expect(schema.groups?.map((group) => group.name)).toEqual(["en", "tr", "shared"]);
      expect(schema.fields.find((field) => field.name === "tr")?.type).toBe("object");
    }
  });
});
