"use client";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";

export default function Locate() {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [pending, start] = useTransition();

  function locate() {
    setError("");
    if (!navigator.geolocation) return setError("This browser cannot share a location. Search instead.");
    setBusy(true);
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        setBusy(false);
        start(() => router.push(`/dashboard?lat=${coords.latitude.toFixed(2)}&lon=${coords.longitude.toFixed(2)}`));
      },
      () => { setBusy(false); setError("Location was not shared. Allow it in the browser, or search by name."); },
      { timeout: 15000 },
    );
  }
  return (
    <>
      <button type="button" onClick={locate} disabled={busy || pending}>{busy || pending ? "Locating…" : "Use my location"}</button>
      {error && <span role="alert">{error}</span>}
    </>
  );
}
