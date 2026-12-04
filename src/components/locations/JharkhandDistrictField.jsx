import React, { useEffect, useRef, useState } from "react";
import { fetchJharkhandDistricts } from "../../lib/locations";

const fieldClassName = "mt-2 w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm";

export default function JharkhandDistrictField({
  district,
  locationId,
  onChange,
  className = "",
}) {
  const [districts, setDistricts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const onChangeRef = useRef(onChange);
  const syncedLocationId = useRef("");

  useEffect(() => {
    onChangeRef.current = onChange;
  }, [onChange]);

  useEffect(() => {
    let active = true;
    fetchJharkhandDistricts()
      .then((rows) => {
        if (!active) return;
        if (rows.length === 0) {
          setLoadError("Jharkhand district data is not available yet.");
          return;
        }
        setDistricts(rows);
      })
      .catch((error) => {
        console.error("Could not load Jharkhand districts:", error);
        if (active) setLoadError("District list could not be loaded. Enter the district manually.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => { active = false; };
  }, []);

  useEffect(() => {
    if (!district) {
      syncedLocationId.current = "";
      return;
    }
    if (!locationId && districts.length) {
      const match = districts.find((item) => item.name.toLowerCase() === district.trim().toLowerCase());
      if (match && syncedLocationId.current !== match.id) {
        syncedLocationId.current = match.id;
        onChangeRef.current({ district: match.name, locationId: match.id });
      }
    }
  }, [district, districts, locationId]);

  const matchedLocation = districts.find((item) => item.id === locationId)
    || districts.find((item) => item.name.toLowerCase() === String(district || "").trim().toLowerCase());

  return (
    <label className={`block text-sm font-semibold text-slate-700 ${className}`}>
      District
      {loading ? (
        <select disabled className={`${fieldClassName} bg-slate-50 text-slate-500`}>
          <option>Loading Jharkhand districts...</option>
        </select>
      ) : districts.length > 0 ? (
        <select
          required
          value={matchedLocation?.id || ""}
          onChange={(event) => {
            const selected = districts.find((item) => item.id === event.target.value);
            syncedLocationId.current = selected?.id || "";
            onChange({ district: selected?.name || "", locationId: selected?.id || "" });
          }}
          className={fieldClassName}
        >
          <option value="">Select district</option>
          {districts.map((item) => (
            <option key={item.id} value={item.id}>{item.name}</option>
          ))}
        </select>
      ) : (
        <>
          <input
            required
            value={district || ""}
            onChange={(event) => onChange({ district: event.target.value, locationId: "" })}
            placeholder="Enter district"
            className={fieldClassName}
          />
          <span role="alert" className="mt-1 block text-xs font-normal text-amber-700">{loadError}</span>
        </>
      )}
    </label>
  );
}
