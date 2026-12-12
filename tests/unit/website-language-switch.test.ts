// @vitest-environment jsdom
import { act, createElement, type ComponentProps } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import LanguageSwitch from "@/components/layout/LanguageSwitch";
import UseCasesClient from "@/components/sections/UseCasesClient";
import { createPageMetadata } from "@/lib/seo";
import { FINANCE_PATH } from "@/lib/website/locales";

vi.mock("next/navigation", () => ({
  usePathname: () => location.pathname,
  useSearchParams: () => new URLSearchParams(location.search),
}));
vi.mock("next/link", () => ({ default: (props: ComponentProps<"a">) => createElement("a", props) }));
vi.mock("next/image", () => ({ default: ({ alt }: { alt: string }) => createElement("img", { alt }) }));

let root: Root;
let container: HTMLDivElement;
const link = (lang: string) => container.querySelector<HTMLAnchorElement>(`a[hreflang="${lang}"]`);
function render(path: string) {
  history.replaceState(null, "", path);
  act(() => root.render(createElement(LanguageSwitch)));
}
beforeEach(() => {
  Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
  container = document.createElement("div");
  document.body.append(container);
  root = createRoot(container);
});
afterEach(() => {
  act(() => root.unmount());
  document.body.replaceChildren();
  history.replaceState(null, "", "/");
});

describe("bilingual public navigation", () => {
  it("returns readers of English articles to the Turkish index", () => {
    render("/insights/articles/example");
    expect(container.textContent).toContain("İngilizce makale");
    expect(link("tr")?.pathname).toBe("/tr/insights/articles");
    expect(link("tr")?.getAttribute("aria-label")).toBe("Türkçe makale dizinine dön");
    render("/insights/articles?page=2");
    expect(link("tr")?.getAttribute("href")).toBe("/tr/insights/articles?page=2");
  });

  it("retains the current section and falls back to the page for unknown fragments", () => {
    const main = document.createElement("main");
    main.innerHTML = '<article id="budget-planning"></article><article id="ibm-planning-analytics"></article>';
    document.body.append(main);
    render(FINANCE_PATH + "#budget-planning");
    expect(link("tr")?.hash).toBe("#budget-planning");
    history.replaceState(null, "", "#ibm-planning-analytics");
    act(() => { window.dispatchEvent(new HashChangeEvent("hashchange")); });
    expect(link("tr")?.hash).toBe("#ibm-planning-analytics");
    render("/tr" + FINANCE_PATH + "#unknown");
    expect(link("en")?.getAttribute("href")).toBe(FINANCE_PATH);
  });

  it("shares stable solution keys across languages and clears only story filters", () => {
    const draw = () => act(() => root.render(createElement("main", {},
      createElement(LanguageSwitch),
      createElement(UseCasesClient, { stories: [], locale: "tr" }),
    )));
    history.replaceState(null, "", "/tr/use-cases?ref=campaign");
    draw();
    const select = container.querySelector<HTMLSelectElement>("#case-solution-area")!;
    act(() => {
      select.value = "finance";
      select.dispatchEvent(new Event("change", { bubbles: true }));
    });
    draw();
    expect(link("en")?.getAttribute("href")).toBe("/use-cases?ref=campaign&solution=finance");
    expect(select.value).toBe("finance");
    act(() => container.querySelector<HTMLButtonElement>("[role=search] button")!.click());
    expect(location.search).toBe("?ref=campaign");
  });

  it("keeps the brand once in document and sharing titles", () => {
    const about = createPageMetadata({ title: "About Ereteam", path: "/about", description: "" });
    expect(about.title).toEqual({ absolute: "About Ereteam" });
    expect(about.openGraph?.title).toBe("About Ereteam");
    expect(about.twitter?.title).toBe("About Ereteam");
    const products = createPageMetadata({ title: "Products", path: "/products", description: "" });
    expect(products.title).toBe("Products");
    expect(products.openGraph?.title).toBe("Products | Ereteam");
  });
});
