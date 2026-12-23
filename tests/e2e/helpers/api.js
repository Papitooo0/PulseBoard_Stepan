const API_BASE_URL = process.env.E2E_API_BASE_URL || "http://127.0.0.1:3001";

export async function apiResetDemo(request) {
  const response = await request.post(`${API_BASE_URL}/api/demo/reset`);
  if (!response.ok()) {
    const text = await response.text();
    throw new Error(`Reset demo failed: ${response.status()} ${text}`);
  }
}

export async function apiGetBoardStatus(request, weekId) {
  const response = await request.get(`${API_BASE_URL}/api/board/${weekId}/status`);
  if (!response.ok()) {
    const text = await response.text();
    throw new Error(`Board status failed: ${response.status()} ${text}`);
  }
  return await response.json();
}

export async function apiGetWeeks(request) {
  const response = await request.get(`${API_BASE_URL}/api/weeks`);
  if (!response.ok()) {
    const text = await response.text();
    throw new Error(`Weeks failed: ${response.status()} ${text}`);
  }
  return await response.json();
}

export async function apiSetCellOverride(request, cellId, manualOverrideStatus) {
  const response = await request.patch(`${API_BASE_URL}/api/board/cells/${cellId}/override`, {
    data: { manual_override_status: manualOverrideStatus }
  });
  if (!response.ok()) {
    const text = await response.text();
    throw new Error(`Set override failed: ${response.status()} ${text}`);
  }
  return await response.json();
}

