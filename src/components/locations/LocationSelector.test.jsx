import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import LocationSelector from "./LocationSelector";
import { fetchActiveStates, fetchLocationsByParent } from "../../modules/locations/locations.api";

vi.mock("../../modules/locations/locations.api", () => ({
  fetchActiveStates: vi.fn(),
  fetchLocationsByParent: vi.fn(),
}));

describe("LocationSelector", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    fetchActiveStates.mockResolvedValue([{ id: "state-1", name: "Jharkhand" }]);
    fetchLocationsByParent.mockImplementation(async (parentId, level) => {
      const locations = {
        "state-1:DISTRICT": [{ id: "district-1", name: "Ranchi" }],
        "district-1:BLOCK": [{ id: "block-1", name: "Kanke" }],
        "block-1:PANCHAYAT": [{ id: "panchayat-1", name: "Panchayat A" }],
        "panchayat-1:VILLAGE": [{ id: "village-1", name: "Village A" }],
      };
      return locations[`${parentId}:${level}`] || [];
    });
  });

  it("loads each administrative level and emits the selected hierarchy", async () => {
    const onChange = vi.fn();
    render(<LocationSelector includeLocality onChange={onChange} />);

    await waitFor(() => expect(screen.getByLabelText("State / UT").disabled).toBe(false));
    fireEvent.change(screen.getByLabelText("State / UT"), { target: { value: "state-1" } });
    await waitFor(() => expect(screen.getByLabelText("District").querySelector("option[value='district-1']")).toBeTruthy());
    fireEvent.change(screen.getByLabelText("District"), { target: { value: "district-1" } });
    await waitFor(() => expect(screen.getByLabelText("Block").querySelector("option[value='block-1']")).toBeTruthy());
    fireEvent.change(screen.getByLabelText("Block"), { target: { value: "block-1" } });
    await waitFor(() => expect(screen.getByLabelText("Panchayat").querySelector("option[value='panchayat-1']")).toBeTruthy());
    fireEvent.change(screen.getByLabelText("Panchayat"), { target: { value: "panchayat-1" } });
    await waitFor(() => expect(screen.getByLabelText("Village").querySelector("option[value='village-1']")).toBeTruthy());
    fireEvent.change(screen.getByLabelText("Village"), { target: { value: "village-1" } });

    await waitFor(() => expect(onChange).toHaveBeenLastCalledWith({
      state: "Jharkhand",
      district: "Ranchi",
      locationId: "district-1",
      block: "Kanke",
      panchayat: "Panchayat A",
      village: "Village A",
    }));
  });

  it("shows a manual location input when a state's district data is unavailable", async () => {
    fetchLocationsByParent.mockResolvedValue([]);
    render(<LocationSelector state="Jharkhand" includeLocality onChange={vi.fn()} />);

    await waitFor(() => expect(screen.getByPlaceholderText("Enter district")).toBeTruthy());
  });

  it("allows manual state entry when the locations table has no states", async () => {
    fetchActiveStates.mockResolvedValue([]);
    render(<LocationSelector required onChange={vi.fn()} />);

    await waitFor(() => expect(screen.getByPlaceholderText("Enter state or UT")).toBeTruthy());
  });

  it("explains when lower-level administrative data has not been imported", async () => {
    fetchLocationsByParent.mockImplementation(async (parentId, level) => (
      level === "DISTRICT" ? [{ id: "district-1", name: "Ranchi" }] : []
    ));
    render(<LocationSelector state="Jharkhand" includeLocality onChange={vi.fn()} />);

    await waitFor(() => expect(screen.getByLabelText("District").querySelector("option[value='district-1']")).toBeTruthy());
    fireEvent.change(screen.getByLabelText("District"), { target: { value: "district-1" } });
    await waitFor(() => expect(screen.getByText("No block data imported yet; enter it manually.")).toBeTruthy());
  });
});
