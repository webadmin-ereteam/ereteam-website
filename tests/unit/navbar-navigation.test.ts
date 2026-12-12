// @vitest-environment jsdom
import { act, createElement, type ComponentProps } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import Navbar from "@/components/layout/Navbar";

const route = vi.hoisted(() => ({ pathname: "/about/company" }));
vi.mock("next/navigation", () => ({ usePathname: () => route.pathname }));
vi.mock("next/image", () => ({ default: ({ src, alt }: { src: string; alt: string }) => createElement("img", { src, alt }) }));
vi.mock("next/link", () => ({ default: ({ children, ...props }: ComponentProps<"a">) => createElement("a", {
  ...props,
  onClick: (event: React.MouseEvent<HTMLAnchorElement>) => { props.onClick?.(event); event.preventDefault(); },
}, children) }));
vi.mock("@/components/layout/LanguageSwitch", () => ({ default: () => createElement("button", null, "Language") }));

let container: HTMLDivElement;
let root: Root;
const render = () => act(() => root.render(createElement(Navbar)));
const trigger = (group: string) => container.querySelector<HTMLAnchorElement>(`a[aria-controls="desktop-group-${group}"]`)!;
const panel = (group: string) => container.querySelector<HTMLElement>(`#desktop-group-${group}`)!;
const expanded = () => container.querySelectorAll('a[aria-expanded="true"]');
function pointer(element: Element, type: "pointerover" | "pointerout", relatedTarget: EventTarget | null = null) {
  const event = new MouseEvent(type, { bubbles: true, relatedTarget });
  Object.defineProperty(event, "pointerType", { value: "mouse" });
  act(() => element.dispatchEvent(event));
}

beforeEach(() => {
  Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
  container = document.createElement("div");
  document.body.append(container);
  root = createRoot(container);
});
afterEach(() => { act(() => root.unmount()); container.remove(); });

describe.each(["", "/tr"])("public navigation %s", (prefix) => {
  beforeEach(() => { route.pathname = `${prefix}/about/company`; render(); });

  it("closes a same-page link with focus retained, then opens only the next group", () => {
    const company = trigger("company");
    const about = panel("company").querySelector<HTMLAnchorElement>(`a[href="${prefix}/about/company"]`)!;
    act(() => about.focus());
    expect(company.getAttribute("aria-expanded")).toBe("true");
    act(() => about.click());
    expect(document.activeElement).toBe(about);
    expect(expanded()).toHaveLength(0);
    expect(panel("company").classList.contains("invisible")).toBe(true);

    pointer(trigger("discover"), "pointerover");
    expect(expanded()).toHaveLength(1);
    expect(trigger("discover").getAttribute("aria-expanded")).toBe("true");
    expect(company.getAttribute("aria-expanded")).toBe("false");
    act(() => panel("discover").querySelector<HTMLAnchorElement>("a")!.click());
    expect(expanded()).toHaveLength(0);
  });

  it("supports keyboard focus and Escape, and resets after a route change", () => {
    act(() => trigger("services").focus());
    act(() => panel("services").querySelector<HTMLAnchorElement>("a")!.focus());
    expect(expanded()).toHaveLength(1);
    act(() => document.activeElement!.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true })));
    expect(document.activeElement).toBe(trigger("services"));
    expect(expanded()).toHaveLength(0);

    act(() => trigger("discover").focus());
    expect(expanded()).toHaveLength(1);
    route.pathname = `${prefix}/insights/guides`;
    render();
    expect(expanded()).toHaveLength(0);
  });

  it("closes on pointer exit and when keyboard focus leaves the navigation group", () => {
    pointer(trigger("company"), "pointerover");
    expect(expanded()).toHaveLength(1);
    pointer(trigger("company"), "pointerout", document.body);
    expect(expanded()).toHaveLength(0);
    act(() => trigger("company").focus());
    expect(expanded()).toHaveLength(1);
    act(() => container.querySelector<HTMLAnchorElement>('a[href="' + prefix + '/contact"]')!.focus());
    expect(expanded()).toHaveLength(0);
  });

  it("closes the mobile menu and clears its accordion after navigation", () => {
    const button = container.querySelector<HTMLButtonElement>('button[aria-controls="public-mobile-menu"]')!;
    act(() => button.click());
    const accordion = container.querySelector<HTMLButtonElement>('button[aria-controls="mobile-group-company"]')!;
    act(() => accordion.click());
    expect(accordion.getAttribute("aria-expanded")).toBe("true");
    act(() => container.querySelector<HTMLAnchorElement>(`#mobile-group-company a[href="${prefix}/about/careers"]`)!.click());
    expect(button.getAttribute("aria-expanded")).toBe("false");
    route.pathname = `${prefix}/about/careers`;
    render();
    act(() => button.click());
    expect(container.querySelector('button[aria-controls="mobile-group-company"]')!.getAttribute("aria-expanded")).toBe("false");
  });
});
