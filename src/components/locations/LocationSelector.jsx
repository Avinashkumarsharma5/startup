import { useEffect, useRef, useState } from "react";
import { fetchActiveStates, fetchLocationsByParent } from "../../modules/locations/locations.api";

const fieldClassName = "mt-2 w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm";

function findByName(rows, name) {
  const normalizedName = String(name || "").trim().toLowerCase();
  return normalizedName ? rows.find((row) => row.name.toLowerCase() === normalizedName) : null;
}

export default function LocationSelector({
  state = "",
  district = "",
  locationId = "",
  block = "",
  panchayat = "",
  village = "",
  onChange,
  includeLocality = false,
  required = false,
  className = "",
}) {
  const [states, setStates] = useState([]);
  const [districts, setDistricts] = useState([]);
  const [blocks, setBlocks] = useState([]);
  const [panchayats, setPanchayats] = useState([]);
  const [villages, setVillages] = useState([]);
  const [selectedStateId, setSelectedStateId] = useState("");
  const [selectedDistrictId, setSelectedDistrictId] = useState("");
  const [selectedBlockId, setSelectedBlockId] = useState("");
  const [selectedPanchayatId, setSelectedPanchayatId] = useState("");
  const [selectedVillageId, setSelectedVillageId] = useState("");
  const [loading, setLoading] = useState({ states: true });
  const [loadErrors, setLoadErrors] = useState({});
  const userTouched = useRef(false);
  const onChangeRef = useRef(onChange);
  const valuesRef = useRef({});
  onChangeRef.current = onChange;
  valuesRef.current = { state, district, locationId, block, panchayat, village };

  const emitChange = (changes) => {
    const selectedState = states.find((row) => row.id === selectedStateId);
    const selectedDistrict = districts.find((row) => row.id === selectedDistrictId);
    const selectedBlock = blocks.find((row) => row.id === selectedBlockId);
    const selectedPanchayat = panchayats.find((row) => row.id === selectedPanchayatId);
    const selectedVillage = villages.find((row) => row.id === selectedVillageId);
    onChangeRef.current?.({
      ...valuesRef.current,
      state: selectedState?.name || valuesRef.current.state,
      district: selectedDistrict?.name || valuesRef.current.district,
      locationId: selectedDistrict?.id || valuesRef.current.locationId,
      block: selectedBlock?.name || valuesRef.current.block,
      panchayat: selectedPanchayat?.name || valuesRef.current.panchayat,
      village: selectedVillage?.name || valuesRef.current.village,
      ...changes,
    });
  };
  const emitChangeRef = useRef(emitChange);
  emitChangeRef.current = emitChange;

  useEffect(() => {
    let active = true;
    fetchActiveStates()
      .then((rows) => {
        if (!active) return;
        setStates(rows);
        setLoading((current) => ({ ...current, states: false }));
      })
      .catch((error) => {
        console.error("Could not load active states:", error);
        if (active) {
          setLoadErrors((current) => ({ ...current, states: "States could not be loaded. Enter a state manually." }));
          setLoading((current) => ({ ...current, states: false }));
        }
      });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    if (loading.states || userTouched.current) return;
    const match = findByName(states, state);
    if (match && selectedStateId !== match.id) setSelectedStateId(match.id);
  }, [loading.states, selectedStateId, state, states]);

  useEffect(() => {
    let active = true;
    if (!selectedStateId) {
      setDistricts([]);
      setSelectedDistrictId("");
      return undefined;
    }

    setLoading((current) => ({ ...current, districts: true }));
    setLoadErrors((current) => ({ ...current, districts: "" }));
    fetchLocationsByParent(selectedStateId, "DISTRICT")
      .then((rows) => {
        if (!active) return;
        setDistricts(rows);
        setLoading((current) => ({ ...current, districts: false }));
        if (!userTouched.current && valuesRef.current.state) {
          const match = rows.find((row) => row.id === valuesRef.current.locationId)
            || findByName(rows, valuesRef.current.district);
          if (match) {
            setSelectedDistrictId(match.id);
            emitChangeRef.current({ district: match.name, locationId: match.id });
          }
        }
      })
      .catch((error) => {
        console.error("Could not load districts:", error);
        if (active) {
          setDistricts([]);
          setLoading((current) => ({ ...current, districts: false }));
          setLoadErrors((current) => ({ ...current, districts: "Districts could not be loaded. Enter the district manually." }));
        }
      });
    return () => { active = false; };
  }, [selectedStateId]);

  useEffect(() => {
    let active = true;
    if (!includeLocality || !selectedDistrictId) {
      setBlocks([]);
      setSelectedBlockId("");
      return undefined;
    }
    setLoading((current) => ({ ...current, blocks: true }));
    setLoadErrors((current) => ({ ...current, blocks: "" }));
    fetchLocationsByParent(selectedDistrictId, "BLOCK")
      .then((rows) => {
        if (!active) return;
        setBlocks(rows);
        setLoading((current) => ({ ...current, blocks: false }));
        if (!userTouched.current) {
          const match = findByName(rows, valuesRef.current.block);
          if (match) setSelectedBlockId(match.id);
        }
      })
      .catch((error) => {
        console.error("Could not load blocks:", error);
        if (active) {
          setBlocks([]);
          setLoading((current) => ({ ...current, blocks: false }));
          setLoadErrors((current) => ({ ...current, blocks: "Blocks could not be loaded; enter the block manually." }));
        }
      });
    return () => { active = false; };
  }, [includeLocality, selectedDistrictId]);

  useEffect(() => {
    let active = true;
    if (!includeLocality || !selectedBlockId) {
      setPanchayats([]);
      setSelectedPanchayatId("");
      return undefined;
    }
    setLoading((current) => ({ ...current, panchayats: true }));
    setLoadErrors((current) => ({ ...current, panchayats: "" }));
    fetchLocationsByParent(selectedBlockId, "PANCHAYAT")
      .then((rows) => {
        if (!active) return;
        setPanchayats(rows);
        setLoading((current) => ({ ...current, panchayats: false }));
        if (!userTouched.current) {
          const match = findByName(rows, valuesRef.current.panchayat);
          if (match) setSelectedPanchayatId(match.id);
        }
      })
      .catch((error) => {
        console.error("Could not load panchayats:", error);
        if (active) {
          setPanchayats([]);
          setLoading((current) => ({ ...current, panchayats: false }));
          setLoadErrors((current) => ({ ...current, panchayats: "Panchayats could not be loaded; enter the panchayat manually." }));
        }
      });
    return () => { active = false; };
  }, [includeLocality, selectedBlockId]);

  useEffect(() => {
    let active = true;
    if (!includeLocality || !selectedPanchayatId) {
      setVillages([]);
      setSelectedVillageId("");
      return undefined;
    }
    setLoading((current) => ({ ...current, villages: true }));
    setLoadErrors((current) => ({ ...current, villages: "" }));
    fetchLocationsByParent(selectedPanchayatId, "VILLAGE")
      .then((rows) => {
        if (!active) return;
        setVillages(rows);
        setLoading((current) => ({ ...current, villages: false }));
        if (!userTouched.current) {
          const match = findByName(rows, valuesRef.current.village);
          if (match) setSelectedVillageId(match.id);
        }
      })
      .catch((error) => {
        console.error("Could not load villages:", error);
        if (active) {
          setVillages([]);
          setLoading((current) => ({ ...current, villages: false }));
          setLoadErrors((current) => ({ ...current, villages: "Villages could not be loaded; enter the village manually." }));
        }
      });
    return () => { active = false; };
  }, [includeLocality, selectedPanchayatId]);

  const selectState = (id) => {
    userTouched.current = true;
    const selected = states.find((row) => row.id === id);
    setSelectedStateId(id);
    setSelectedDistrictId("");
    setSelectedBlockId("");
    setSelectedPanchayatId("");
    setSelectedVillageId("");
    emitChange({ state: selected?.name || "", district: "", locationId: "", block: "", panchayat: "", village: "" });
  };

  const selectDistrict = (id) => {
    userTouched.current = true;
    const selected = districts.find((row) => row.id === id);
    setSelectedDistrictId(id);
    setSelectedBlockId("");
    setSelectedPanchayatId("");
    setSelectedVillageId("");
    emitChange({ district: selected?.name || "", locationId: selected?.id || "", block: "", panchayat: "", village: "" });
  };

  const updateTextLocation = (key, value) => {
    userTouched.current = true;
    if (key === "district") {
      setSelectedDistrictId("");
      setSelectedBlockId("");
      setSelectedPanchayatId("");
      setSelectedVillageId("");
      emitChange({ district: value, locationId: "", block: "", panchayat: "", village: "" });
      return;
    }
    if (key === "block") {
      setSelectedBlockId("");
      setSelectedPanchayatId("");
      setSelectedVillageId("");
      emitChange({ block: value, panchayat: "", village: "" });
      return;
    }
    if (key === "panchayat") {
      setSelectedPanchayatId("");
      setSelectedVillageId("");
      emitChange({ panchayat: value, village: "" });
      return;
    }
    emitChange({ [key]: value });
  };

  const renderLocationField = ({ key, label, rows, selectedId, parentSelected, level }) => {
    if (!includeLocality) return null;
    const isSelect = parentSelected && rows.length > 0;
    const isLoading = parentSelected && loading[level];
    return (
      <label className="block text-sm font-semibold text-slate-700" key={key}>
        {label}
        {isSelect ? (
          <select
            value={selectedId}
            onChange={(event) => {
              userTouched.current = true;
              const selected = rows.find((row) => row.id === event.target.value);
              if (key === "block") {
                setSelectedBlockId(selected?.id || "");
                setSelectedPanchayatId("");
                emitChange({ block: selected?.name || "", panchayat: "", village: "" });
              } else if (key === "panchayat") {
                setSelectedPanchayatId(selected?.id || "");
                emitChange({ panchayat: selected?.name || "", village: "" });
              } else {
                setSelectedVillageId(selected?.id || "");
                emitChange({ village: selected?.name || "" });
              }
            }}
            className={fieldClassName}
          >
            <option value="">Select {label.toLowerCase()}</option>
            {rows.map((row) => <option key={row.id} value={row.id}>{row.name}</option>)}
          </select>
        ) : isLoading ? (
          <select disabled className={`${fieldClassName} bg-slate-50 text-slate-500`}>
            <option>Loading {label.toLowerCase()}s...</option>
          </select>
        ) : (
          <>
            <input
              value={valuesRef.current[key] || ""}
              onChange={(event) => updateTextLocation(key, event.target.value)}
              placeholder={`Enter ${label.toLowerCase()}`}
              className={fieldClassName}
            />
            {loadErrors[level] ? (
              <span role="alert" className="mt-1 block text-xs font-normal text-amber-700">{loadErrors[level]}</span>
            ) : parentSelected ? (
              <span className="mt-1 block text-xs font-normal text-slate-500">No {label.toLowerCase()} data imported yet; enter it manually.</span>
            ) : null}
          </>
        )}
      </label>
    );
  };

  const stateField = loadErrors.states || (!loading.states && states.length === 0) ? (
    <label className="block text-sm font-semibold text-slate-700">
      State / UT
      <input required={required} value={state} onChange={(event) => emitChange({ state: event.target.value })} placeholder="Enter state or UT" className={fieldClassName} />
      {loadErrors.states ? (
        <span role="alert" className="mt-1 block text-xs font-normal text-amber-700">{loadErrors.states}</span>
      ) : (
        <span className="mt-1 block text-xs font-normal text-slate-500">No state data is available yet; enter it manually.</span>
      )}
    </label>
  ) : (
    <label className="block text-sm font-semibold text-slate-700">
      State / UT
      <select
        required={required}
        disabled={loading.states}
        value={selectedStateId}
        onChange={(event) => selectState(event.target.value)}
        className={`${fieldClassName} disabled:bg-slate-50 disabled:text-slate-500`}
      >
        <option value="">{loading.states ? "Loading states..." : "Select state / UT"}</option>
        {states.map((row) => <option key={row.id} value={row.id}>{row.name}</option>)}
      </select>
    </label>
  );

  const districtField = loadErrors.districts ? (
    <label className="block text-sm font-semibold text-slate-700">
      District
      <input required={required} value={district} onChange={(event) => updateTextLocation("district", event.target.value)} placeholder="Enter district" className={fieldClassName} />
      <span role="alert" className="mt-1 block text-xs font-normal text-amber-700">{loadErrors.districts}</span>
    </label>
  ) : districts.length > 0 && selectedStateId ? (
    <label className="block text-sm font-semibold text-slate-700">
      District
      <select
        required={required}
        disabled={loading.districts}
        value={selectedDistrictId}
        onChange={(event) => selectDistrict(event.target.value)}
        className={`${fieldClassName} disabled:bg-slate-50 disabled:text-slate-500`}
      >
        <option value="">{loading.districts ? "Loading districts..." : "Select district"}</option>
        {districts.map((row) => <option key={row.id} value={row.id}>{row.name}</option>)}
      </select>
    </label>
  ) : (
    <label className="block text-sm font-semibold text-slate-700">
      District
      <input required={required} value={district} onChange={(event) => updateTextLocation("district", event.target.value)} placeholder="Enter district" className={fieldClassName} />
      {selectedStateId && !loading.districts && <span className="mt-1 block text-xs font-normal text-slate-500">No district data for this state yet; enter it manually.</span>}
    </label>
  );

  return (
    <div className={`grid gap-3 sm:grid-cols-2 ${includeLocality ? "lg:grid-cols-3" : ""} ${className}`}>
      {stateField}
      {districtField}
      {renderLocationField({ key: "block", label: "Block", rows: blocks, selectedId: selectedBlockId, parentSelected: Boolean(selectedDistrictId), level: "blocks" })}
      {renderLocationField({ key: "panchayat", label: "Panchayat", rows: panchayats, selectedId: selectedPanchayatId, parentSelected: Boolean(selectedBlockId), level: "panchayats" })}
      {renderLocationField({ key: "village", label: "Village", rows: villages, selectedId: selectedVillageId, parentSelected: Boolean(selectedPanchayatId), level: "villages" })}
    </div>
  );
}
