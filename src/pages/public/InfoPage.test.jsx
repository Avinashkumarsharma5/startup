import React from "react";
import { HelmetProvider } from "react-helmet-async";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import InfoPage from "./InfoPage";

describe("public information pages", () => {
  it("renders FAQ content for the FAQ route", () => {
    render(
      <HelmetProvider>
        <MemoryRouter initialEntries={["/faq"]}>
          <Routes>
            <Route path="/faq" element={<InfoPage page="faq" />} />
          </Routes>
        </MemoryRouter>
      </HelmetProvider>,
    );
    expect(screen.getByRole("heading", { name: "Frequently Asked Questions" })).toBeTruthy();
  });
});
