import { afterEach, describe, expect, test } from "bun:test";
import { signOutUser } from "./AuthProvider";

describe("signOutUser", () => {
  const originalCreateElement = document.createElement;

  afterEach(() => {
    document.createElement = originalCreateElement;
    document.body.innerHTML = "";
  });

  test("issues a POST (not a GET navigation) to the signout route", () => {
    // Stub submit() on the actual form instance signOutUser creates (via the
    // shared global document.createElement) so we observe the real submission
    // and never depend on prototype identity or trigger a navigation.
    let createdForm: HTMLFormElement | null = null;
    document.createElement = function (
      this: Document,
      tagName: string,
      options?: ElementCreationOptions,
    ) {
      const element = originalCreateElement.call(this, tagName, options);
      if (String(tagName).toLowerCase() === "form") {
        (element as HTMLFormElement).submit = () => {};
        createdForm = element as HTMLFormElement;
      }
      return element;
    } as typeof document.createElement;

    signOutUser();

    expect(createdForm).not.toBeNull();
    expect(createdForm!.method.toLowerCase()).toBe("post");
    expect(createdForm!.getAttribute("action")).toContain("/api/auth/signout");
  });
});
