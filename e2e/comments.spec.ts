import { test, expect } from "@playwright/test";
import { createTestApi, loginAsDefault, waitForPageText } from "./helpers";
import type { TestApiClient } from "./fixtures";

test.describe("Comments", () => {
  let api: TestApiClient;
  let identifier: string;
  let issueTitle: string;
  let workspaceSlug: string;

  test.beforeEach(async ({ page }) => {
    api = await createTestApi();
    issueTitle = "E2E Comment Test " + Date.now();
    const issue = await api.createIssue(issueTitle);
    identifier = issue.identifier;
    workspaceSlug = await loginAsDefault(page);
  });

  test.afterEach(async () => {
    if (api) {
      await api.cleanup();
    }
  });

  test("can add a comment on an issue", async ({ page }) => {
    await page.goto(`/${workspaceSlug}/issues/${identifier}`, { waitUntil: "domcontentloaded" });
    await waitForPageText(page, issueTitle);

    // Wait for issue detail to load
    await expect(page.locator("text=Properties")).toBeVisible();

    // The composer renders as a static shell until clicked (readonly-first);
    // clicking it mounts and focuses the real ProseMirror editor.
    const shell = page.getByTestId("comment-composer-shell");
    await expect(shell).toBeVisible();
    await shell.click();

    // Type a comment
    const commentText = "E2E comment " + Date.now();
    const editor = page.locator('[data-mc="comment-composer"] .ProseMirror[contenteditable="true"]');
    await editor.fill(commentText);

    const sent = page.waitForResponse((res) =>
      res.request().method() === "POST" && res.url().endsWith("/comments"),
    );
    await editor.press("ControlOrMeta+Enter");
    expect((await sent).ok()).toBe(true);

    // Comment should appear in the activity section
    await expect(page.locator(`text=${commentText}`)).toBeVisible({
      timeout: 5000,
    });
  });

  test("comment submit button is disabled when empty", async ({ page }) => {
    await page.goto(`/${workspaceSlug}/issues/${identifier}`, { waitUntil: "domcontentloaded" });
    await waitForPageText(page, issueTitle);

    await expect(page.locator("text=Properties")).toBeVisible();

    // Submit button should be disabled when input is empty. The composer is a
    // static shell until clicked (readonly-first) — the disabled state must
    // hold in shell form too, no activation needed.
    const shell = page.getByTestId("comment-composer-shell");
    await expect(shell).toBeVisible();
    const composer = page.locator('[data-mc="comment-composer"]').filter({ has: shell });
    const submitBtn = composer.getByRole("button", { name: "Send", exact: true });
    await expect(submitBtn).toBeDisabled();
  });
});
