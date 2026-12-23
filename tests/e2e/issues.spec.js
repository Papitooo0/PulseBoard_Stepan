import { test, expect } from "@playwright/test";
import { apiGetBoardStatus, apiGetWeeks, apiResetDemo, apiSetCellOverride } from "./helpers/api";
import { findIssuesByTitle, openDb } from "./helpers/db";

test.describe("PulseBoard E2E - Issues", () => {
  test.beforeEach(async ({ request }) => {
    await apiResetDemo(request);
  });

  // Opens the popover of the first empty cell and returns the cell id.
  async function selectAnyCell(page) {
    const emptyCell = page.locator("[data-cell-id] .cell-empty").first();
    await expect(emptyCell).toBeVisible({ timeout: 20_000 });
    await emptyCell.click();
    const popover = page.getByTestId("cell-popover");
    await expect(popover).toHaveAttribute("data-selected-cell-id", /.+/);
    return popover.getAttribute("data-selected-cell-id");
  }

  function platesIn(page, cellId, title) {
    return page.getByTestId(`board-cell-${cellId}`).getByTestId("issue-chip").filter({ hasText: title });
  }

  test("dodanie problemu: UI + brak duplikatów + zapis w SQLite", async ({ page }) => {
    const uniqueTitle = `E2E: problem ${Date.now()}`;
    const reportedBy = "E2E";
    const owner = "Jan Testowy";

    await page.goto("/");

    // We pick an existing seeded cell by locating its cell id via API.
    const cellId = await selectAnyCell(page);
    await page.getByTestId("cell-add-issue").click();

    await expect(page.getByTestId("issue-modal")).toBeVisible();

    // Required fields
    await page.getByLabel(/Zgłaszający/i).fill(reportedBy);
    await page.getByLabel(/Krótki tytuł/i).fill(uniqueTitle);
    await page.getByLabel(/Odpowiedzialny/i).fill(owner);

    const [createResponse] = await Promise.all([
      page.waitForResponse((resp) => resp.url().includes("/api/issues") && resp.request().method() === "POST"),
      page.getByRole("button", { name: /Zapisz problem/i }).click()
    ]);

    if (!createResponse.ok()) {
      const payload = await createResponse.text();
      throw new Error(`Create issue failed: ${createResponse.status()} ${payload}`);
    }

    await expect(platesIn(page, cellId, uniqueTitle)).toHaveCount(1, { timeout: 20_000 });
    await expect(page.getByTestId("issue-chip").filter({ hasText: uniqueTitle })).toHaveCount(1);

    // If the modal is still open (e.g. slow refresh), close it to keep UI clean.
    const closeButton = page.getByRole("button", { name: /Zamknij/i });
    if (await closeButton.isVisible().catch(() => false)) {
      await closeButton.click();
    }

    // Verify SQLite row exists exactly once
    const db = openDb();
    try {
      const rows = findIssuesByTitle(db, uniqueTitle);
      expect(rows.length).toBe(1);
      expect(rows[0].reported_by).toBe(reportedBy);
      expect(rows[0].owner).toBe(owner);
    } finally {
      db.close();
    }
  });

  test("edycja problemu: zmiana owner/checkboxów + brak duplikatów + update w SQLite", async ({ page }) => {
    const uniqueTitle = `E2E: edit ${Date.now()}`;
    const reportedBy = "E2E";
    const owner1 = "Owner A";
    const owner2 = "Owner B";

    await page.goto("/");
    const cellId = await selectAnyCell(page);
    await page.getByTestId("cell-add-issue").click();

    await page.getByLabel(/Zgłaszający/i).fill(reportedBy);
    await page.getByLabel(/Krótki tytuł/i).fill(uniqueTitle);
    await page.getByLabel(/Odpowiedzialny/i).fill(owner1);
    const [createResponse] = await Promise.all([
      page.waitForResponse((resp) => resp.url().includes("/api/issues") && resp.request().method() === "POST"),
      page.getByRole("button", { name: /Zapisz problem/i }).click()
    ]);
    if (!createResponse.ok()) {
      const payload = await createResponse.text();
      throw new Error(`Create issue failed: ${createResponse.status()} ${payload}`);
    }

    // Edit the newly created issue (click its plate on the board)
    const plate = platesIn(page, cellId, uniqueTitle);
    await expect(plate).toHaveCount(1, { timeout: 20_000 });
    await plate.click();

    const modal = page.getByTestId("issue-modal");
    await expect(modal).toBeVisible();
    await modal.getByLabel(/Odpowiedzialny/i).fill(owner2);
    // Mark as fully closed
    await modal.getByRole("checkbox", { name: /W trakcie/i }).check();
    await modal.getByRole("checkbox", { name: /Wykonane/i }).check();
    await modal.getByRole("checkbox", { name: /Weryfikacja/i }).check();
    await modal.getByRole("checkbox", { name: /Czy działa/i }).check();

    const [updateResponse] = await Promise.all([
      page.waitForResponse((resp) => resp.url().includes("/api/issues/") && resp.request().method() === "PUT"),
      page.getByRole("button", { name: /Zapisz problem/i }).click()
    ]);
    if (!updateResponse.ok()) {
      const payload = await updateResponse.text();
      throw new Error(`Update issue failed: ${updateResponse.status()} ${payload}`);
    }

    await expect(plate).toHaveCount(1, { timeout: 20_000 });
    await expect(plate).toHaveAttribute("data-state", "closed");

    const db = openDb();
    try {
      const rows = findIssuesByTitle(db, uniqueTitle);
      expect(rows.length).toBe(1);
      expect(rows[0].owner).toBe(owner2);
      expect(Boolean(rows[0].is_in_progress)).toBe(true);
      expect(Boolean(rows[0].is_done)).toBe(true);
      expect(Boolean(rows[0].is_verified)).toBe(true);
      expect(Boolean(rows[0].is_effective)).toBe(true);
    } finally {
      db.close();
    }
  });

  test("override statusu komórki: API zwraca manual_override_status i display_status", async ({ page, request }) => {
    await page.goto("/");

    // Select seeded cell.
    const selectedCellId = await selectAnyCell(page);
    expect(selectedCellId).toBeTruthy();

    // Set override red via API and verify board status reflects it.
    await apiSetCellOverride(request, selectedCellId, "red");

    const weeks = await apiGetWeeks(request);
    const weekId = weeks.currentWeekId;
    const findCell = (payload) => {
      for (const section of payload.sections) {
        for (const area of section.areas) {
          for (const cell of area.cells) {
            if (String(cell.id) === String(selectedCellId)) {
              return cell;
            }
          }
        }
      }
      return null;
    };

    await expect
      .poll(async () => {
        const payload = await apiGetBoardStatus(request, weekId);
        return findCell(payload)?.manual_override_status ?? null;
      }, { timeout: 20_000, intervals: [500, 1000, 2000] })
      .toBe("red");

    await expect
      .poll(async () => {
        const payload = await apiGetBoardStatus(request, weekId);
        return findCell(payload)?.display_status ?? null;
      }, { timeout: 20_000, intervals: [500, 1000, 2000] })
      .toBe("red");

    // Leave the cell on automatic colour.
    await apiSetCellOverride(request, selectedCellId, null);
  });
});

